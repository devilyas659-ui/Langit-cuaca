import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  CloudRain,
  Compass,
  Crosshair,
  Eye,
  Gauge,
  Loader2,
  LocateFixed,
  Minus,
  Navigation,
  Pause,
  Play,
  Plus,
  RefreshCw,
  SunMedium,
  Wind,
} from 'lucide-react';
import type {
  CityLocation,
  RadarFrame,
  RadarManifest,
  WeatherDataset,
} from '../types/weather';
import { fetchRadarManifest } from '../services/weatherApi';
import { formatCityTime, getWindDirectionLabel } from '../utils/weatherCodes';
import { buildNowcast0to2h } from '../utils/nowcasting';
import { WeatherGlyph } from './WeatherGlyph';

interface RadarViewProps {
  city: CityLocation;
  data: WeatherDataset;
  nowEpochMs: number;
  timeZone: string;
  use24Hour: boolean;
}

type LayerMode = 'radar' | 'satellite' | 'combo';
type PlaybackSpeed = 0.5 | 1 | 2;

interface DisplayFrame extends RadarFrame {
  kind: 'past' | 'nowcast' | 'satellite';
}

function latLonToTileFloat(lat: number, lon: number, zoom: number) {
  const n = 2 ** zoom;
  const x = ((lon + 180) / 360) * n;
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

function metersPerPixel(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
}

function findClosestFrame(list: RadarFrame[], targetTime: number): RadarFrame | null {
  if (!list.length) return null;
  let best = list[0];
  let bestDiff = Math.abs(list[0].time - targetTime);
  for (let i = 1; i < list.length; i++) {
    const diff = Math.abs(list[i].time - targetTime);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = list[i];
    }
  }
  return best;
}

function OverlayTileImage({
  src,
  opacity,
}: {
  src: string;
  opacity: number;
}) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
  }, [src]);

  if (hidden) return null;

  return (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setHidden(true)}
      className="absolute inset-0 h-full w-full select-none object-cover transition-opacity duration-200"
      style={{ opacity }}
    />
  );
}

const SPEED_INTERVAL_MS: Record<PlaybackSpeed, number> = {
  0.5: 1100,
  1: 650,
  2: 340,
};

export function RadarView({
  city,
  data,
  nowEpochMs,
  timeZone,
  use24Hour,
}: RadarViewProps) {
  const [manifest, setManifest] = useState<RadarManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [layerMode, setLayerMode] = useState<LayerMode>('radar');
  const [radarOpacity, setRadarOpacity] = useState(0.75);
  const [showOverlay, setShowOverlay] = useState(true);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [zoom, setZoom] = useState(7);

  // Panning state in viewport pixels relative to city center
  const [panPx, setPanPx] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Selected 15-minute nowcast slot index
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);

  const nowcast = useMemo(
    () => buildNowcast0to2h(data, nowEpochMs, use24Hour),
    [data, nowEpochMs, use24Hour]
  );

  // Keep selected slot in bounds when data changes
  useEffect(() => {
    if (selectedSlotIdx >= nowcast.slots.length) {
      setSelectedSlotIdx(0);
    }
  }, [nowcast.slots.length, selectedSlotIdx]);

  // Reset pan when city switches
  useEffect(() => {
    setPanPx({ x: 0, y: 0 });
    setSelectedSlotIdx(0);
  }, [city.id]);

  const loadRadar = useCallback(async (isSilentRefresh = false) => {
    if (isSilentRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const m = await fetchRadarManifest();
      setManifest(m);
      setLastUpdatedMs(Date.now());
      if (!isSilentRefresh) {
        const defaultIdx = Math.max(0, m.past.length - 1);
        setFrameIdx(defaultIdx);
      }
    } catch {
      if (!isSilentRefresh) {
        setError('Data radar presipitasi belum dapat dimuat.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadRadar(false);
  }, [loadRadar]);

  // Auto-refresh every 5 minutes when enabled
  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      loadRadar(true);
    }, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [autoRefresh, loadRadar]);

  const frames = useMemo<DisplayFrame[]>(() => {
    if (!manifest) return [];
    if (layerMode === 'satellite') {
      return (manifest.satellite ?? []).map((f) => ({
        ...f,
        kind: 'satellite' as const,
      }));
    }
    return [
      ...manifest.past.map((f) => ({ ...f, kind: 'past' as const })),
      ...manifest.nowcast.map((f) => ({ ...f, kind: 'nowcast' as const })),
    ];
  }, [manifest, layerMode]);

  const pastCount = useMemo(() => {
    if (!manifest || layerMode === 'satellite') return 0;
    return manifest.past.length;
  }, [manifest, layerMode]);

  const liveFrameIdx = useMemo(() => {
    if (frames.length === 0) return 0;
    if (layerMode === 'satellite') return frames.length - 1;
    return Math.max(0, pastCount - 1);
  }, [frames.length, layerMode, pastCount]);

  // Reset frame pointer safely when switching layers
  useEffect(() => {
    if (frames.length === 0) return;
    setFrameIdx(liveFrameIdx);
  }, [layerMode, frames.length, liveFrameIdx]);

  // Playback timer
  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const id = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, SPEED_INTERVAL_MS[speed]);
    return () => window.clearInterval(id);
  }, [playing, frames.length, speed]);

  const activeFrame = frames[frameIdx] ?? null;

  // Satellite frame synchronized to active radar frame when in combo mode
  const comboSatelliteFrame = useMemo(() => {
    if (!manifest || layerMode !== 'combo' || !activeFrame) return null;
    return findClosestFrame(manifest.satellite ?? [], activeFrame.time);
  }, [manifest, layerMode, activeFrame]);

  // Tile coordinate math shifted by panPx
  const cityTileFloat = latLonToTileFloat(city.latitude, city.longitude, zoom);
  const viewCenterTileXFloat = cityTileFloat.x - panPx.x / 256;
  const viewCenterTileYFloat = cityTileFloat.y - panPx.y / 256;
  const centerTileX = Math.floor(viewCenterTileXFloat);
  const centerTileY = Math.floor(viewCenterTileYFloat);
  const offsetX = (viewCenterTileXFloat - centerTileX) * 256;
  const offsetY = (viewCenterTileYFloat - centerTileY) * 256;

  // Position of city pin relative to viewport center
  const cityOffsetPxX = panPx.x;
  const cityOffsetPxY = panPx.y;
  const isPanned = Math.hypot(panPx.x, panPx.y) > 8;

  const tiles = useMemo(() => {
    const n = 2 ** zoom;
    const list: { gx: number; gy: number; tx: number; ty: number }[] = [];
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const tx = (((centerTileX + dx) % n) + n) % n;
        const ty = centerTileY + dy;
        if (ty >= 0 && ty < n) {
          list.push({ gx: dx, gy: dy, tx, ty });
        }
      }
    }
    return list;
  }, [centerTileX, centerTileY, zoom]);

  // Accurate concentric distance rings around city (25 / 50 / 100 km)
  const mpp = metersPerPixel(city.latitude, zoom);
  const rings = useMemo(() => {
    const candidates = [25, 50, 100, 200];
    return candidates
      .map((km) => ({ km, radiusPx: (km * 1000) / mpp }))
      .filter((r) => r.radiusPx >= 28 && r.radiusPx <= 320);
  }, [mpp]);

  // Pointer drag handlers for smooth map panning
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: panPx.x,
      originY: panPx.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPanPx({
      x: Math.max(-768, Math.min(768, dragRef.current.originX + dx)),
      y: Math.max(-512, Math.min(512, dragRef.current.originY + dy)),
    });
  };

  const handlePointerEnd = () => {
    dragRef.current.active = false;
    setIsDragging(false);
  };

  const handleZoomChange = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(4, Math.min(10, prev + delta));
      if (next !== prev) {
        const factor = 2 ** (next - prev);
        setPanPx((p) => ({
          x: Math.max(-768, Math.min(768, p.x * factor)),
          y: Math.max(-512, Math.min(512, p.y * factor)),
        }));
      }
      return next;
    });
  };

  const handleResetView = () => {
    setPanPx({ x: 0, y: 0 });
    setZoom(7);
  };

  const handleStepFrame = (delta: number) => {
    if (frames.length === 0) return;
    setPlaying(false);
    setFrameIdx((prev) => (prev + delta + frames.length) % frames.length);
  };

  const satelliteAvailable = (manifest?.satellite?.length ?? 0) > 0;
  const nowcastBoundaryPct =
    frames.length > 1 && layerMode !== 'satellite' && pastCount > 0 && pastCount < frames.length
      ? ((pastCount - 1) / (frames.length - 1)) * 100
      : null;

  const selectedSlot = nowcast.slots[selectedSlotIdx] ?? nowcast.slots[0] ?? null;
  const maxBarMm = Math.max(1.5, ...nowcast.slots.map((s) => s.mmPerHr));

  const frameKindLabel =
    activeFrame?.kind === 'nowcast'
      ? 'Nowcast Radar'
      : activeFrame?.kind === 'satellite'
      ? 'Satelit IR'
      : 'Terekam';

  return (
    <div className="space-y-5">
      {/* Main Interactive Radar & Satellite Stage */}
      <section className="ios-glass overflow-hidden rounded-3xl">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h1 className="font-display text-lg font-semibold text-white">
              Radar Cuaca Real-Time · {city.name}
            </h1>
            <p className="mt-0.5 text-xs text-white/65 tabular-nums">
              {lastUpdatedMs
                ? `Diperbarui ${formatCityTime(lastUpdatedMs, timeZone, use24Hour)}`
                : 'Memuat data radar langsung'}
              <span aria-hidden="true"> · </span>
              <span>Geser peta untuk memantau wilayah sekitar</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Layer Switcher */}
            <div
              className="flex items-center gap-1 rounded-xl bg-white/8 p-1"
              role="group"
              aria-label="Pilih lapisan peta cuaca"
            >
              {(
                [
                  { id: 'radar', label: 'Radar Hujan' },
                  { id: 'satellite', label: 'Satelit' },
                  { id: 'combo', label: 'Gabungan' },
                ] as { id: LayerMode; label: string }[]
              ).map((item) => {
                const disabled = item.id === 'satellite' && !satelliteAvailable;
                const active = layerMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setLayerMode(item.id)}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition whitespace-nowrap shrink-0 disabled:opacity-40 ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`min-h-[40px] rounded-xl px-3 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                autoRefresh
                  ? 'bg-sky-400/20 text-sky-100 hover:bg-sky-400/30'
                  : 'bg-white/10 text-white/70 hover:bg-white/15'
              }`}
              aria-pressed={autoRefresh}
              title="Perbarui citra radar otomatis setiap 5 menit"
            >
              {autoRefresh ? 'Auto 5 mnt' : 'Auto mati'}
            </button>

            <button
              type="button"
              onClick={() => loadRadar(Boolean(manifest))}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/12 px-3.5 text-xs font-medium text-white transition hover:bg-white/20 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Muat ulang</span>
            </button>
          </div>
        </div>

        {/* Interactive Pannable Radar Canvas */}
        <div
          className={`relative h-[430px] w-full overflow-hidden bg-slate-950 sm:h-[520px] touch-none select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onDoubleClick={handleResetView}
          role="region"
          aria-label={`Peta radar cuaca interaktif untuk ${city.name}`}
        >
          {loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-white/75">
              <Loader2 className="h-7 w-7 animate-spin" />
              <span className="text-sm">Memuat citra radar & satelit...</span>
            </div>
          ) : error ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-sm text-white/80">{error}</p>
              <button
                type="button"
                onClick={() => loadRadar(false)}
                className="min-h-[44px] rounded-xl bg-white/15 px-5 text-xs font-medium text-white transition hover:bg-white/25"
              >
                Coba Lagi
              </button>
            </div>
          ) : (
            <>
              {/* Tile Grid Layer */}
              <div
                className="pointer-events-none absolute left-1/2 top-1/2"
                style={{
                  transform: `translate(${-offsetX}px, ${-offsetY}px)`,
                }}
              >
                {tiles.map((tile) => {
                  const radarSrc =
                    manifest &&
                    activeFrame &&
                    (layerMode === 'radar' || layerMode === 'combo')
                      ? `${manifest.host}${activeFrame.path}/256/${zoom}/${tile.tx}/${tile.ty}/4/1_1.png`
                      : null;

                  const satFrame =
                    layerMode === 'satellite'
                      ? activeFrame
                      : layerMode === 'combo'
                      ? comboSatelliteFrame
                      : null;

                  const satSrc =
                    manifest && satFrame
                      ? `${manifest.host}${satFrame.path}/256/${zoom}/${tile.tx}/${tile.ty}/0/0_0.png`
                      : null;

                  return (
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
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="h-full w-full select-none object-cover opacity-90"
                      />
                      {satSrc && (
                        <OverlayTileImage
                          src={satSrc}
                          opacity={
                            layerMode === 'satellite'
                              ? radarOpacity
                              : Math.min(0.42, radarOpacity * 0.55)
                          }
                        />
                      )}
                      {radarSrc && (
                        <OverlayTileImage src={radarSrc} opacity={radarOpacity} />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* City-centered Distance Rings, Cloud Drift Vector & City Pin */}
              <div
                className="pointer-events-none absolute left-1/2 top-1/2"
                style={{
                  transform: `translate(${cityOffsetPxX}px, ${cityOffsetPxY}px)`,
                }}
              >
                {showOverlay && (
                  <svg
                    width="680"
                    height="680"
                    viewBox="-340 -340 680 680"
                    className="absolute -left-[340px] -top-[340px] overflow-visible"
                    aria-hidden="true"
                  >
                    {rings.map((ring) => (
                      <g key={ring.km}>
                        <circle
                          cx="0"
                          cy="0"
                          r={ring.radiusPx}
                          fill="none"
                          stroke="rgba(186,230,253,0.28)"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                        />
                        <text
                          x="0"
                          y={-ring.radiusPx - 4}
                          textAnchor="middle"
                          fill="rgba(224,242,254,0.72)"
                          fontSize="10"
                          fontFamily="monospace"
                        >
                          {ring.km} km
                        </text>
                      </g>
                    ))}

                    {/* Cloud Drift Direction Arrow (from live wind vector) */}
                    {nowcast.cloudDrift.speedKmh > 2 && (
                      <g transform={`rotate(${nowcast.cloudDrift.towardDeg})`}>
                        <line
                          x1="0"
                          y1="-14"
                          x2="0"
                          y2="-58"
                          stroke="#7dd3fc"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                        <polygon points="0,-66 -5,-55 5,-55" fill="#7dd3fc" />
                      </g>
                    )}
                  </svg>
                )}

                {/* Exact city center marker */}
                <div className="relative -translate-x-1/2 -translate-y-1/2">
                  <div className="relative flex items-center justify-center">
                    <span className="h-7 w-7 rounded-full border border-white/60 bg-sky-300/20" />
                    <span className="absolute h-2.5 w-2.5 rounded-full border-2 border-slate-900 bg-white shadow" />
                  </div>
                  <span className="mt-1 block whitespace-nowrap rounded-md bg-slate-950/80 px-2 py-0.5 text-center text-[11px] font-medium text-white backdrop-blur">
                    {city.name}
                  </span>
                </div>
              </div>

              {/* Top-left Frame Readout */}
              {activeFrame && (
                <div className="ios-glass-strong pointer-events-none absolute left-4 top-4 rounded-2xl px-3.5 py-2 text-xs text-white">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold tabular-nums">
                      {formatCityTime(activeFrame.time * 1000, timeZone, use24Hour)}
                    </span>
                    <span className="text-white/40" aria-hidden="true">·</span>
                    <span
                      className={
                        activeFrame.kind === 'nowcast'
                          ? 'font-medium text-sky-200'
                          : 'text-white/85'
                      }
                    >
                      {frameKindLabel}
                    </span>
                  </div>
                  {showOverlay && (
                    <p className="mt-0.5 text-[11px] text-white/65 tabular-nums">
                      Arah awan → {nowcast.cloudDrift.towardLabel} · {nowcast.cloudDrift.speedKmh} km/j
                    </p>
                  )}
                </div>
              )}

              {/* Top-right Map Controls */}
              <div
                className="absolute right-4 top-4 flex flex-col gap-2"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => handleZoomChange(1)}
                  className="ios-glass-strong flex h-11 w-11 items-center justify-center rounded-xl text-white transition hover:bg-white/20"
                  aria-label="Perbesar radar"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomChange(-1)}
                  className="ios-glass-strong flex h-11 w-11 items-center justify-center rounded-xl text-white transition hover:bg-white/20"
                  aria-label="Perkecil radar"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetView}
                  className="ios-glass-strong flex h-11 w-11 items-center justify-center rounded-xl text-white transition hover:bg-white/20"
                  aria-label="Pusatkan ke kota"
                  title="Pusatkan ke kota & reset zoom"
                >
                  {isPanned ? (
                    <LocateFixed className="h-4 w-4 text-sky-200" />
                  ) : (
                    <Crosshair className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowOverlay((v) => !v)}
                  className={`ios-glass-strong flex h-11 w-11 items-center justify-center rounded-xl transition ${
                    showOverlay
                      ? 'bg-sky-400/25 text-sky-100 hover:bg-sky-400/35'
                      : 'text-white/70 hover:bg-white/20 hover:text-white'
                  }`}
                  aria-pressed={showOverlay}
                  aria-label="Tampilkan ring jarak dan arah angin"
                  title="Ring jarak & arah gerak awan"
                >
                  <Compass className="h-4 w-4" />
                </button>
              </div>

              {/* Bottom-left Legend */}
              <div className="ios-glass-strong pointer-events-none absolute bottom-4 left-4 rounded-xl px-3.5 py-2 text-[11px] text-white/85">
                {layerMode === 'satellite' ? (
                  <div className="flex items-center gap-2.5">
                    <span>Awan tipis</span>
                    <div className="h-2 w-24 rounded-full bg-gradient-to-r from-slate-500 via-slate-200 to-sky-300" />
                    <span>Tebal / dingin</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <span>Gerimis</span>
                    <div className="h-2 w-28 rounded-full bg-gradient-to-r from-sky-300 via-blue-500 via-55% via-amber-400 to-rose-500" />
                    <span>Lebat</span>
                  </div>
                )}
              </div>

              {/* Bottom-right Opacity Selector */}
              <div
                className="ios-glass-strong absolute bottom-4 right-4 hidden items-center gap-1 rounded-xl p-1 sm:flex"
                onPointerDown={(e) => e.stopPropagation()}
                role="group"
                aria-label="Transparansi lapisan radar"
              >
                {[
                  { label: '50%', value: 0.5 },
                  { label: '75%', value: 0.75 },
                  { label: '95%', value: 0.95 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setRadarOpacity(opt.value)}
                    className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-medium tabular-nums transition ${
                      Math.abs(radarOpacity - opt.value) < 0.05
                        ? 'bg-white text-slate-900'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Playback Controls & Timeline Scrubber */}
        <div className="space-y-3 border-t border-white/12 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStepFrame(-1)}
                disabled={frames.length <= 1}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-35"
                aria-label="Frame sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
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
              <button
                type="button"
                onClick={() => handleStepFrame(1)}
                disabled={frames.length <= 1}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-35"
                aria-label="Frame berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
              <div className="relative flex items-center">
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
                {nowcastBoundaryPct !== null && (
                  <span
                    className="pointer-events-none absolute top-1/2 h-3.5 w-[2px] -translate-y-1/2 bg-sky-300"
                    style={{ left: `${nowcastBoundaryPct}%` }}
                    title="Batas waktu saat ini (Terekam → Nowcast)"
                  />
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-white/65 tabular-nums">
                <span>
                  {frames[0]
                    ? formatCityTime(frames[0].time * 1000, timeZone, use24Hour)
                    : '--:--'}
                </span>
                <span>
                  {frames.length > 0
                    ? `${frameIdx + 1}/${frames.length} · ${frameKindLabel}`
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

            <div className="flex items-center gap-2">
              {/* Speed selector */}
              <div
                className="flex items-center gap-0.5 rounded-xl bg-white/8 p-1"
                role="group"
                aria-label="Kecepatan animasi radar"
              >
                {([0.5, 1, 2] as PlaybackSpeed[]).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setSpeed(spd)}
                    className={`min-h-[32px] rounded-lg px-2 text-[11px] font-medium tabular-nums transition ${
                      speed === spd
                        ? 'bg-white text-slate-900'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setFrameIdx(liveFrameIdx);
                }}
                disabled={frames.length === 0 || frameIdx === liveFrameIdx}
                className="min-h-[38px] rounded-xl bg-sky-400/20 px-3 text-xs font-medium text-sky-100 transition hover:bg-sky-400/30 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Titik Live
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Nowcasting 0–2 Jam Section */}
      <div className="grid items-stretch gap-5 lg:grid-cols-12">
        {/* Left: Interactive 15-Minute Nowcasting Timeline */}
        <section className="ios-glass flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-white/75">
                {nowcast.hasThunderstormRisk ? (
                  <CloudLightning className="h-4 w-4 text-amber-200" />
                ) : nowcast.severity === 'cerah' ? (
                  <SunMedium className="h-4 w-4 text-amber-200" />
                ) : (
                  <CloudRain className="h-4 w-4 text-sky-200" />
                )}
                <span>Nowcasting 0–2 Jam</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span
                  className={
                    nowcast.severity === 'petir' || nowcast.severity === 'lebat'
                      ? 'font-semibold text-amber-200'
                      : nowcast.severity === 'sedang'
                      ? 'font-semibold text-sky-200'
                      : 'text-white/80'
                  }
                >
                  {nowcast.severityLabel}
                </span>
              </div>
              <span className="text-[11px] text-white/60 tabular-nums">
                Resolusi 15 menit · {city.name}
              </span>
            </div>

            <h2 className="mt-2.5 font-display text-xl font-semibold leading-snug text-white sm:text-2xl">
              {nowcast.headline}
            </h2>
            <p className="mt-1 text-sm text-white/75">{nowcast.subheadline}</p>

            {/* Interactive 9-slot Bar Chart (+0m to +120m) */}
            <div className="mt-6">
              <div className="grid h-36 grid-cols-9 items-end gap-1.5 sm:gap-2">
                {nowcast.slots.map((slot, idx) => {
                  const isSelected = idx === selectedSlotIdx;
                  const mmRatio = slot.mmPerHr / maxBarMm;
                  const probRatio = slot.probability / 100;
                  const heightPct = slot.isWet
                    ? Math.max(22, Math.min(100, mmRatio * 100))
                    : slot.probability >= 25
                    ? Math.max(12, Math.min(54, probRatio * 54))
                    : 8;

                  const barColor = slot.isThunderstorm
                    ? 'bg-amber-300'
                    : slot.mmPerHr >= 7.6
                    ? 'bg-rose-400'
                    : slot.mmPerHr >= 2.8
                    ? 'bg-sky-300'
                    : slot.isWet
                    ? 'bg-sky-200/90'
                    : slot.probability >= 40
                    ? 'bg-white/35'
                    : 'bg-white/15';

                  return (
                    <button
                      key={slot.time}
                      type="button"
                      onClick={() => setSelectedSlotIdx(idx)}
                      className={`group flex h-full flex-col items-center justify-end rounded-xl px-0.5 pt-2 pb-1 transition focus-visible:outline-2 focus-visible:outline-white ${
                        isSelected ? 'bg-white/14' : 'hover:bg-white/8'
                      }`}
                      aria-label={`${slot.offsetLabel} pukul ${slot.timeLabel}: ${slot.mmPerHr.toFixed(1)} mm per jam, peluang ${slot.probability}%`}
                      aria-pressed={isSelected}
                    >
                      <span className="mb-1 text-[10px] font-medium text-white/75 tabular-nums">
                        {slot.mmPerHr >= 0.1
                          ? slot.mmPerHr.toFixed(1)
                          : `${slot.probability}%`}
                      </span>
                      <div className="flex w-full flex-1 items-end justify-center">
                        <div
                          className={`w-full max-w-[28px] rounded-t-md transition-all duration-200 ${barColor} ${
                            isSelected ? 'ring-1 ring-white/80' : ''
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 grid grid-cols-9 gap-1.5 text-center text-[10px] text-white/65 tabular-nums sm:gap-2 sm:text-[11px]">
                {nowcast.slots.map((slot, idx) => (
                  <span
                    key={`${slot.time}-lbl`}
                    className={
                      idx === selectedSlotIdx ? 'font-semibold text-white' : ''
                    }
                  >
                    {idx % 2 === 0 ? slot.offsetLabel : slot.timeLabel}
                  </span>
                ))}
              </div>
            </div>

            {/* Selected Slot Readout */}
            {selectedSlot && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-4">
                <div className="flex items-center gap-3">
                  <WeatherGlyph
                    code={selectedSlot.weatherCode}
                    isDay={data.current.isDay}
                    className="h-8 w-8 shrink-0"
                  />
                  <div>
                    <p className="text-sm font-semibold text-white tabular-nums">
                      Pukul {selectedSlot.timeLabel} · {selectedSlot.conditionLabel}
                    </p>
                    <p className="text-xs text-white/70">
                      {selectedSlot.offsetLabel} · {selectedSlot.intensityLabel}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-5 text-right tabular-nums">
                  <div>
                    <span className="block text-[11px] text-white/55">Laju Hujan</span>
                    <span className="font-mono text-sm font-semibold text-white">
                      {selectedSlot.mmPerHr.toFixed(1)} mm/j
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-white/55">Peluang</span>
                    <span className="font-mono text-sm font-semibold text-sky-200">
                      {selectedSlot.probability}%
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 4-Column Summary Strip */}
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/12 pt-4 sm:grid-cols-4">
            <div>
              <span className="block text-[11px] text-white/55">Puncak 2 Jam</span>
              <span className="font-mono text-base font-semibold text-white tabular-nums">
                {nowcast.peakMmPerHr.toFixed(1)}{' '}
                <span className="text-xs font-normal text-white/65">mm/j</span>
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-white/55">Akumulasi 2 Jam</span>
              <span className="font-mono text-base font-semibold text-white tabular-nums">
                {nowcast.totalRain2hMm.toFixed(1)}{' '}
                <span className="text-xs font-normal text-white/65">mm</span>
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-white/55">Peluang Maks</span>
              <span className="font-mono text-base font-semibold text-sky-200 tabular-nums">
                {nowcast.maxProbability}%
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-white/55">Gerak Awan</span>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-white tabular-nums">
                <Navigation
                  className="h-3.5 w-3.5 shrink-0 text-sky-200"
                  style={{
                    transform: `rotate(${nowcast.cloudDrift.towardDeg}deg)`,
                  }}
                />
                <span>{nowcast.cloudDrift.speedKmh} km/j</span>
              </span>
            </div>
          </div>
        </section>

        {/* Right: Actionable Guidance & Live Atmospheric Telemetry */}
        <section className="ios-glass flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              Saran Cepat 2 Jam Ke Depan
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-white/85">
              {nowcast.tips.map((tip) => (
                <li
                  key={tip}
                  className="border-b border-white/10 pb-2.5 last:border-b-0 last:pb-0"
                >
                  {tip}
                </li>
              ))}
            </ul>

            <h3 className="mt-6 border-t border-white/12 pt-4 font-display text-sm font-semibold text-white">
              Kondisi Atmosfer Saat Ini
            </h3>
            <div className="mt-2 divide-y divide-white/10 text-xs sm:text-sm">
              <div className="flex min-h-[42px] items-center justify-between gap-3 py-2">
                <span className="inline-flex items-center gap-2 text-white/70">
                  <Wind className="h-4 w-4 text-sky-200" />
                  Angin & Hembusan
                </span>
                <span className="font-mono font-medium text-white tabular-nums">
                  {Math.round(data.current.windSpeed)} / {Math.round(data.current.windGusts)} km/j ·{' '}
                  {getWindDirectionLabel(data.current.windDirection)}
                </span>
              </div>
              <div className="flex min-h-[42px] items-center justify-between gap-3 py-2">
                <span className="inline-flex items-center gap-2 text-white/70">
                  <Navigation className="h-4 w-4 text-sky-200" />
                  Estimasi Arah Awan
                </span>
                <span className="font-medium text-white">
                  Ke {nowcast.cloudDrift.towardLabel}
                </span>
              </div>
              <div className="flex min-h-[42px] items-center justify-between gap-3 py-2">
                <span className="inline-flex items-center gap-2 text-white/70">
                  <Eye className="h-4 w-4 text-sky-200" />
                  Jarak Pandang
                </span>
                <span className="font-mono font-medium text-white tabular-nums">
                  {(data.current.visibility / 1000).toFixed(1)} km
                </span>
              </div>
              <div className="flex min-h-[42px] items-center justify-between gap-3 py-2">
                <span className="inline-flex items-center gap-2 text-white/70">
                  <Gauge className="h-4 w-4 text-sky-200" />
                  Tekanan & Tutupan Awan
                </span>
                <span className="font-mono font-medium text-white tabular-nums">
                  {Math.round(data.current.pressure)} hPa · {Math.round(data.current.cloudCover)}%
                </span>
              </div>
            </div>
          </div>

          <p className="mt-5 border-t border-white/10 pt-3 text-[11px] leading-relaxed text-white/55">
            Radar hujan & citra satelit IR bersumber real-time dari RainViewer. Prakiraan kuantitatif 0–2 jam menggunakan data interval 15 menit Open-Meteo. Arah gerak awan diperkirakan dari vektor angin permukaan.
          </p>
        </section>
      </div>
    </div>
  );
}
