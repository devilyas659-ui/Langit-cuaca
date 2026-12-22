import { useEffect, useMemo, useState } from 'react';
import {
  Crosshair,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { CityLocation, RadarManifest } from '../types/weather';
import { fetchRadarManifest } from '../services/weatherApi';
import { formatCityTime } from '../utils/weatherCodes';

interface RadarViewProps {
  city: CityLocation;
  timeZone: string;
  use24Hour: boolean;
}

function latLonToTileFloat(lat: number, lon: number, zoom: number) {
  const n = 2 ** zoom;
  const x = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

export function RadarView({ city, timeZone, use24Hour }: RadarViewProps) {
  const [manifest, setManifest] = useState<RadarManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(7);

  const loadRadar = async () => {
    setLoading(true);
    setError(null);
    try {
      const m = await fetchRadarManifest();
      setManifest(m);
      const total = m.past.length + m.nowcast.length;
      if (total > 0) {
        setFrameIdx(Math.max(0, m.past.length - 1));
      }
    } catch {
      setError('Data radar presipitasi belum dapat dimuat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRadar();
  }, []);

  const frames = useMemo(() => {
    if (!manifest) return [];
    return [
      ...manifest.past.map((f) => ({ ...f, kind: 'past' as const })),
      ...manifest.nowcast.map((f) => ({ ...f, kind: 'nowcast' as const })),
    ];
  }, [manifest]);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const id = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, 650);
    return () => window.clearInterval(id);
  }, [playing, frames.length]);

  const activeFrame = frames[frameIdx] ?? null;

  // Build 3x3 tile grid centered around city
  const centerFloat = latLonToTileFloat(city.latitude, city.longitude, zoom);
  const centerTileX = Math.floor(centerFloat.x);
  const centerTileY = Math.floor(centerFloat.y);
  const offsetX = (centerFloat.x - centerTileX) * 256;
  const offsetY = (centerFloat.y - centerTileY) * 256;

  const tiles = useMemo(() => {
    const n = 2 ** zoom;
    const list: { gx: number; gy: number; tx: number; ty: number }[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = (((centerTileX + dx) % n) + n) % n;
        const ty = centerTileY + dy;
        if (ty >= 0 && ty < n) {
          list.push({ gx: dx, gy: dy, tx, ty });
        }
      }
    }
    return list;
  }, [centerTileX, centerTileY, zoom]);

  return (
    <div className="space-y-5">
      <section className="ios-glass overflow-hidden rounded-3xl">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 px-5 py-4 sm:px-6">
          <div>
            <h1 className="font-display text-lg font-semibold text-white">
              Radar Presipitasi Langsung · {city.name}
            </h1>
            <p className="text-xs text-white/65">
              Pantau pergerakan awan hujan secara real-time dan prakiraan terdekat
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadRadar}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/12 px-3.5 text-xs font-medium text-white transition hover:bg-white/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Muat ulang</span>
            </button>
          </div>
        </div>

        {/* Tile Radar Stage */}
        <div className="relative h-[420px] w-full overflow-hidden bg-slate-950 sm:h-[500px]">
          {loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-white/75">
              <Loader2 className="h-7 w-7 animate-spin" />
              <span className="text-sm">Memuat citra radar...</span>
            </div>
          ) : error ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-sm text-white/80">{error}</p>
              <button
                type="button"
                onClick={loadRadar}
                className="min-h-[40px] rounded-xl bg-white/15 px-4 text-xs font-medium text-white transition hover:bg-white/25"
              >
                Coba Lagi
              </button>
            </div>
          ) : (
            <>
              {/* Centered tile layer */}
              <div
                className="pointer-events-none absolute left-1/2 top-1/2"
                style={{
                  transform: `translate(${-offsetX}px, ${-offsetY}px)`,
                }}
              >
                {tiles.map((tile) => (
                  <div
                    key={`${tile.gx}-${tile.gy}-${zoom}`}
                    className="absolute h-[256px] w-[256px]"
                    style={{
                      left: tile.gx * 256,
                      top: tile.gy * 256,
                    }}
                  >
                    <img
                      src={`https://basemaps.cartocdn.com/dark_all/${zoom}/${tile.tx}/${tile.ty}.png`}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-full w-full select-none object-cover opacity-90"
                    />
                    {manifest && activeFrame && (
                      <img
                        src={`${manifest.host}${activeFrame.path}/256/${zoom}/${tile.tx}/${tile.ty}/4/1_1.png`}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 h-full w-full select-none object-cover opacity-75 transition-opacity duration-300"
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Subtle city marker at exact viewport center */}
              <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                <div className="relative flex items-center justify-center">
                  <span className="h-8 w-8 rounded-full border border-white/50 bg-sky-300/20" />
                  <span className="absolute h-2.5 w-2.5 rounded-full border-2 border-slate-900 bg-white shadow" />
                </div>
                <span className="mt-1 block rounded-md bg-slate-950/75 px-2 py-0.5 text-center text-[11px] font-medium text-white backdrop-blur">
                  {city.name}
                </span>
              </div>

              {/* Zoom controls */}
              <div className="absolute right-4 top-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(10, z + 1))}
                  className="ios-glass-strong flex h-11 w-11 items-center justify-center rounded-xl text-white transition hover:bg-white/20"
                  aria-label="Perbesar radar"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(4, z - 1))}
                  className="ios-glass-strong flex h-11 w-11 items-center justify-center rounded-xl text-white transition hover:bg-white/20"
                  aria-label="Perkecil radar"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(7)}
                  className="ios-glass-strong flex h-11 w-11 items-center justify-center rounded-xl text-white transition hover:bg-white/20"
                  aria-label="Atur ulang zoom"
                >
                  <Crosshair className="h-4 w-4" />
                </button>
              </div>

              {/* Frame time readout */}
              {activeFrame && (
                <div className="ios-glass-strong absolute left-4 top-4 rounded-xl px-3.5 py-2 text-xs text-white">
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCityTime(activeFrame.time * 1000, timeZone, use24Hour)}
                  </span>
                  <span className="mx-1.5 text-white/45">·</span>
                  <span className="text-white/80">
                    {activeFrame.kind === 'nowcast' ? 'Prakiraan' : 'Terekam'}
                  </span>
                </div>
              )}

              {/* Intensity legend */}
              <div className="ios-glass-strong absolute bottom-4 left-4 flex items-center gap-3 rounded-xl px-3.5 py-2 text-[11px] text-white/85">
                <span>Gerimis</span>
                <div className="h-2 w-24 rounded-full bg-gradient-to-r from-sky-300 via-blue-500 via-60% via-amber-400 to-rose-500" />
                <span>Lebat</span>
              </div>
            </>
          )}
        </div>

        {/* Playback Controls & Scrubber */}
        <div className="flex flex-wrap items-center gap-4 border-t border-white/12 px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            disabled={frames.length <= 1}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 transition hover:bg-white/90 disabled:opacity-40"
            aria-label={playing ? 'Jeda animasi radar' : 'Putar animasi radar'}
          >
            {playing ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-[1px]" />
            )}
          </button>

          <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
            <input
              type="range"
              min={0}
              max={Math.max(0, frames.length - 1)}
              value={frameIdx}
              onChange={(e) => {
                setPlaying(false);
                setFrameIdx(Number(e.target.value));
              }}
              aria-label="Geser waktu radar"
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/20 accent-white"
            />
            <div className="flex items-center justify-between text-[11px] text-white/60 tabular-nums">
              <span>
                {frames[0]
                  ? formatCityTime(frames[0].time * 1000, timeZone, use24Hour)
                  : '--:--'}
              </span>
              <span>
                {frames.length > 0
                  ? `${frameIdx + 1} / ${frames.length} frame`
                  : 'Memuat...'}
              </span>
              <span>
                {frames[frames.length - 1]
                  ? formatCityTime(
                      frames[frames.length - 1].time * 1000,
                      timeZone,
                      use24Hour
                    )
                  : '--:--'}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
