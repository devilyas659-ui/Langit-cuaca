import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Loader2,
  Navigation,
  Phone,
  Plane,
  Plus,
  RotateCcw,
  ShieldCheck,
  Ship,
  Sparkles,
  TrainFront,
  Trash2,
  Bike,
} from 'lucide-react';
import type { CityLocation, TravelMode, WeatherDataset } from '../types/weather';
import { fetchWeatherForCity, PRESET_CITIES } from '../services/weatherApi';
import {
  formatCityTime,
  formatDayShort,
  getWeatherInfo,
} from '../utils/weatherCodes';
import {
  assessCurrentTravelRisk,
  assessDailyTravelRisk,
  CHRISTMAS_2026_MS,
  DEFAULT_TRAVEL_CHECKLIST,
  findBestDepartureWindow,
  formatCountdownParts,
  getNataruDateTag,
  INDONESIA_EMERGENCY_CONTACTS,
  NEW_YEAR_2027_MS,
  NEW_YEAR_EVE_2026_MS,
  POPULAR_NATARU_CORRIDORS,
  TRAVEL_MODES,
  type TravelChecklistItem,
} from '../utils/nataruTravel';
import { WeatherGlyph } from './WeatherGlyph';

const STORAGE_CHECKLIST_KEY = 'langit_nataru_checklist_v1';
const STORAGE_CUSTOM_ITEMS_KEY = 'langit_nataru_custom_items_v1';

interface NataruTravelViewProps {
  data: WeatherDataset;
  savedCities: CityLocation[];
  nowEpochMs: number;
  use24Hour: boolean;
  travelMode: TravelMode;
  onChangeTravelMode: (mode: TravelMode) => void;
  onSelectCity: (city: CityLocation) => void;
  onBackToWeather: () => void;
  onOpenOutlook2027: () => void;
}

const MODE_ICON_MAP: Record<TravelMode, typeof Car> = {
  mobil: Car,
  motor: Bike,
  kereta: TrainFront,
  pesawat: Plane,
  kapal: Ship,
};

function loadCheckedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_CHECKLIST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadCustomItems(): TravelChecklistItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_CUSTOM_ITEMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  decay: number;
  size: number;
}

function FireworksOverlay({ active, onDone }: { active: boolean; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      const t = window.setTimeout(onDone, 1200);
      return () => window.clearTimeout(t);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#fde047', '#38bdf8', '#f472b6', '#34d399', '#fb923c', '#ffffff'];
    let particles: FireworkParticle[] = [];

    const launchBurst = (cx: number, cy: number) => {
      const color = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 42; i++) {
        const angle = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.15;
        const speed = 2.2 + Math.random() * 4.5;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: i % 4 === 0 ? '#ffffff' : color,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.014,
          size: 2 + Math.random() * 2.2,
        });
      }
    };

    const timeouts: number[] = [];
    for (let b = 0; b < 5; b++) {
      timeouts.push(
        window.setTimeout(() => {
          launchBurst(
            canvas.width * (0.18 + Math.random() * 0.64),
            canvas.height * (0.18 + Math.random() * 0.34)
          );
        }, b * 420)
      );
    }

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles = particles.filter((p) => p.alpha > 0.02);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.055;
        p.vx *= 0.985;
        p.alpha -= p.decay;
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (particles.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const endTimer = window.setTimeout(onDone, 3600);

    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
      timeouts.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(endTimer);
    };
  }, [active, onDone]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-50"
      aria-hidden="true"
    />
  );
}

export function NataruTravelView({
  data,
  savedCities,
  nowEpochMs,
  use24Hour,
  travelMode,
  onChangeTravelMode,
  onSelectCity,
  onBackToWeather,
  onOpenOutlook2027,
}: NataruTravelViewProps) {
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [checkedIds, setCheckedIds] = useState<string[]>(loadCheckedIds);
  const [customItems, setCustomItems] = useState<TravelChecklistItem[]>(loadCustomItems);
  const [newItemText, setNewItemText] = useState('');
  const [showFireworks, setShowFireworks] = useState(false);

  // Route corridor comparison state
  const [corridorId, setCorridorId] = useState(POPULAR_NATARU_CORRIDORS[0].id);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeFromData, setRouteFromData] = useState<WeatherDataset | null>(null);
  const [routeToData, setRouteToData] = useState<WeatherDataset | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CHECKLIST_KEY, JSON.stringify(checkedIds));
    } catch {
      // ignore
    }
  }, [checkedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CUSTOM_ITEMS_KEY, JSON.stringify(customItems));
    } catch {
      // ignore
    }
  }, [customItems]);

  const currentRisk = useMemo(
    () => assessCurrentTravelRisk(data, travelMode),
    [data, travelMode]
  );

  const bestWindow = useMemo(
    () => findBestDepartureWindow(data.hourly, nowEpochMs),
    [data.hourly, nowEpochMs]
  );

  const selectedDay = data.daily[selectedDayIdx] ?? data.daily[0];
  const selectedDayRisk = useMemo(
    () => (selectedDay ? assessDailyTravelRisk(selectedDay, travelMode) : null),
    [selectedDay, travelMode]
  );

  const nyCountdown = formatCountdownParts(NEW_YEAR_2027_MS, nowEpochMs);
  const xmasCountdown = formatCountdownParts(CHRISTMAS_2026_MS, nowEpochMs);
  const nyeCountdown = formatCountdownParts(NEW_YEAR_EVE_2026_MS, nowEpochMs);

  const activeCorridor =
    POPULAR_NATARU_CORRIDORS.find((c) => c.id === corridorId) ??
    POPULAR_NATARU_CORRIDORS[0];

  const findCityById = (id: string): CityLocation | undefined =>
    PRESET_CITIES.find((c) => c.id === id) ?? savedCities.find((c) => c.id === id);

  useEffect(() => {
    const fromCity = findCityById(activeCorridor.fromId);
    const toCity = findCityById(activeCorridor.toId);
    if (!fromCity || !toCity) return;

    let cancelled = false;
    setRouteLoading(true);
    setRouteError(null);
    Promise.all([fetchWeatherForCity(fromCity), fetchWeatherForCity(toCity)])
      .then(([fromRes, toRes]) => {
        if (cancelled) return;
        setRouteFromData(fromRes);
        setRouteToData(toRes);
      })
      .catch(() => {
        if (!cancelled) setRouteError('Gagal memuat perbandingan cuaca rute. Coba lagi.');
      })
      .finally(() => {
        if (!cancelled) setRouteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCorridor.id]);

  const checklist = useMemo(() => {
    const base = DEFAULT_TRAVEL_CHECKLIST.filter(
      (item) => item.modes === 'all' || item.modes.includes(travelMode)
    );
    return [...base, ...customItems];
  }, [travelMode, customItems]);

  const completedCount = checklist.filter((i) => checkedIds.includes(i.id)).length;
  const progressPct =
    checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddChecklistItem = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newItemText.trim();
    if (!text) return;
    const id = `custom-${Date.now()}`;
    setCustomItems((prev) => [...prev, { id, label: text, modes: 'all' }]);
    setNewItemText('');
  };

  const handleRemoveCustomItem = (id: string) => {
    setCustomItems((prev) => prev.filter((i) => i.id !== id));
    setCheckedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleResetChecklist = () => {
    const visibleIds = new Set(checklist.map((i) => i.id));
    setCheckedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
  };

  const CurrentRiskIcon = currentRisk.level === 'aman' ? ShieldCheck : AlertTriangle;

  const fromRisk = routeFromData ? assessCurrentTravelRisk(routeFromData, travelMode) : null;
  const toRisk = routeToData ? assessCurrentTravelRisk(routeToData, travelMode) : null;

  return (
    <div className="space-y-6">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Top inline back navigation + quick cross-link to 2027 Climate Outlook */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToWeather}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white/10 px-3.5 text-xs font-medium text-white transition hover:bg-white/18"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Cuaca</span>
        </button>

        <button
          type="button"
          onClick={onOpenOutlook2027}
          className="inline-flex min-h-[42px] items-center gap-1.5 text-xs font-medium text-sky-200 transition hover:text-white"
        >
          <span>Lihat Proyeksi Iklim 2027</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Hero Split: Live Nataru Travel Risk + Festive New Year 2027 Countdown */}
      <div className="grid items-stretch gap-5 lg:grid-cols-12">
        <section
          className={`ios-glass flex flex-col justify-between rounded-3xl border p-6 sm:p-7 lg:col-span-7 ${currentRisk.borderClass}`}
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-white/70">
              <CurrentRiskIcon className={`h-4 w-4 ${currentRisk.textClass}`} />
              <span>Waspada Perjalanan Nataru 2026/2027 · {data.city.name}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl text-balance">
              {currentRisk.label}: {currentRisk.headline}
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-white/80">
              {currentRisk.advice}
            </p>

            {/* Real hazard factors (unboxed typographic row) */}
            <p className="mt-3 text-xs text-white/70">
              Faktor saat ini:{' '}
              <span className="font-medium text-white/95">
                {currentRisk.reasons.join(' · ')}
              </span>
            </p>
          </div>

          {/* Transport Mode Selector */}
          <div className="mt-6 border-t border-white/12 pt-4">
            <p className="mb-2.5 text-xs font-medium text-white/65">
              Sesuaikan peringatan dengan moda perjalanan
            </p>
            <div className="flex flex-wrap gap-2">
              {TRAVEL_MODES.map((m) => {
                const Icon = MODE_ICON_MAP[m.id];
                const active = travelMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeTravelMode(m.id)}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 text-xs font-medium transition whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'bg-white/10 text-white/85 hover:bg-white/18'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{m.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-white/60">
              {TRAVEL_MODES.find((m) => m.id === travelMode)?.summary}
            </p>
          </div>
        </section>

        {/* Festive Countdown Card: Natal & Tahun Baru 2027 */}
        <section className="ios-glass flex flex-col justify-between rounded-3xl p-6 sm:p-7 lg:col-span-5">
          <div>
            <p className="text-xs font-medium text-amber-200">
              Hitung Mundur Nataru & Tahun Baru
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-white">
              {nyCountdown.done ? 'Selamat Tahun Baru 2027!' : 'Menuju Tahun Baru 2027'}
            </h2>

            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              {[
                { label: 'Hari', val: nyCountdown.days },
                { label: 'Jam', val: nyCountdown.hours },
                { label: 'Menit', val: nyCountdown.minutes },
                { label: 'Detik', val: nyCountdown.seconds },
              ].map((u) => (
                <div
                  key={u.label}
                  className="rounded-2xl bg-white/8 py-3 px-1.5 border border-white/10"
                >
                  <span className="block font-mono text-2xl font-bold text-amber-100 tabular-nums sm:text-3xl">
                    {u.val}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-white/65">
                    {u.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1 text-xs text-white/75 tabular-nums">
              <p>
                Hari Natal (25 Des):{' '}
                <strong className="text-white">
                  {xmasCountdown.done
                    ? 'Selamat Natal!'
                    : `${xmasCountdown.days}h ${xmasCountdown.hours}j ${xmasCountdown.minutes}m`}
                </strong>
              </p>
              <p>
                Malam Tahun Baru (31 Des 20:00 WIB):{' '}
                <strong className="text-white">
                  {nyeCountdown.done
                    ? 'Sedang berlangsung'
                    : `${nyeCountdown.days}h ${nyeCountdown.hours}j`}
                </strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowFireworks(true)}
            className="animate-neon-bg mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-semibold text-white transition hover:scale-[1.015] active:scale-[0.985]"
          >
            <Sparkles className="h-4 w-4" />
            <span>Rayakan dengan Kembang Api</span>
          </button>
        </section>
      </div>

      {/* Best Departure Window (derived from real hourly forecast) */}
      {bestWindow && (
        <section className="ios-glass rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-400/18 text-sky-200">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-sky-200">
                  Rekomendasi Jam Berangkat Terbaik (36 Jam ke Depan)
                </p>
                <p className="mt-0.5 font-display text-xl font-semibold text-white tabular-nums">
                  {formatCityTime(bestWindow.startEpochMs, data.timezone, use24Hour)} –{' '}
                  {formatCityTime(bestWindow.endEpochMs, data.timezone, use24Hour)}
                </p>
                <p className="mt-1 text-xs text-white/75">{bestWindow.verdict}</p>
              </div>
            </div>

            <div className="flex items-center gap-6 border-t border-white/10 pt-3 text-xs sm:border-t-0 sm:pt-0">
              <div>
                <span className="block text-white/55">Peluang hujan</span>
                <span className="font-mono text-sm font-semibold text-white tabular-nums">
                  {bestWindow.avgRainProb}%
                </span>
              </div>
              <div>
                <span className="block text-white/55">Angin maks</span>
                <span className="font-mono text-sm font-semibold text-white tabular-nums">
                  {bestWindow.maxWind} km/j
                </span>
              </div>
              <div>
                <span className="block text-white/55">Suhu rata-rata</span>
                <span className="font-mono text-sm font-semibold text-white tabular-nums">
                  {bestWindow.avgTemp}°C
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 10-Day Nataru Travel Risk Calendar (Real Open-Meteo Forecast) */}
      <section className="ios-glass rounded-3xl p-5 sm:p-6">
        <div className="border-b border-white/12 pb-3">
          <h2 className="font-display text-base font-semibold text-white">
            Kalender Risiko Perjalanan 10 Hari
          </h2>
          <p className="mt-0.5 text-xs text-white/65">
            Ketuk tanggal untuk melihat rincian kewaspadaan cuaca libur Natal & Tahun Baru di {data.city.name}
          </p>
        </div>

        <div className="mt-4 flex gap-2.5 overflow-x-auto pb-2 no-scrollbar">
          {data.daily.map((day, idx) => {
            const dRisk = assessDailyTravelRisk(day, travelMode);
            const tag = getNataruDateTag(day.date);
            const active = idx === selectedDayIdx;
            const dateNum = day.date.slice(8, 10);
            const monthLabel = day.date.slice(5, 7) === '01' ? 'Jan' : 'Des';
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelectedDayIdx(idx)}
                className={`flex min-w-[112px] shrink-0 flex-col items-center justify-between gap-1.5 rounded-2xl border p-3 text-center transition ${
                  active
                    ? 'border-white bg-white/18'
                    : 'border-white/10 bg-white/6 hover:bg-white/12'
                }`}
              >
                <span className="text-[11px] font-medium text-white/70 whitespace-nowrap">
                  {idx === 0 ? 'Hari Ini' : `${formatDayShort(day.date)} · ${dateNum} ${monthLabel}`}
                </span>
                <WeatherGlyph code={day.weatherCode} isDay={true} className="h-6 w-6" />
                <span className={`text-[11px] font-semibold ${dRisk.textClass}`}>
                  {dRisk.label.split(' ')[0]}
                </span>
                <span className="text-[10px] text-white/60 tabular-nums">
                  Hujan {day.precipitationProbabilityMax}%
                </span>
                {tag && (
                  <span className="text-[10px] font-medium text-amber-200 whitespace-nowrap">
                    {tag}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {selectedDay && selectedDayRisk && (
          <div className="mt-4 flex flex-col gap-4 border-t border-white/12 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-white/65">
                {selectedDay.date}
                {getNataruDateTag(selectedDay.date)
                  ? ` · ${getNataruDateTag(selectedDay.date)}`
                  : ''}
                {' · '}
                {getWeatherInfo(selectedDay.weatherCode).label}
              </p>
              <p className={`font-display text-base font-semibold ${selectedDayRisk.textClass}`}>
                {selectedDayRisk.label} — {selectedDayRisk.headline}
              </p>
              <p className="text-xs leading-relaxed text-white/80">
                {selectedDayRisk.advice}
              </p>
            </div>
            <div className="grid shrink-0 grid-cols-3 gap-4 text-xs tabular-nums">
              <div>
                <span className="block text-white/55">Curah hujan</span>
                <span className="font-mono text-sm font-semibold text-white">
                  {selectedDay.precipitationSum.toFixed(1)} mm
                </span>
              </div>
              <div>
                <span className="block text-white/55">Angin maks</span>
                <span className="font-mono text-sm font-semibold text-white">
                  {Math.round(selectedDay.windSpeedMax)} km/j
                </span>
              </div>
              <div>
                <span className="block text-white/55">Suhu</span>
                <span className="font-mono text-sm font-semibold text-white">
                  {Math.round(selectedDay.tempMin)}°–{Math.round(selectedDay.tempMax)}°
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Live Multi-City Route Weather Comparison */}
      <section className="ios-glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-white/12 pb-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-cyan-200" />
              <h2 className="font-display text-base font-semibold text-white">
                Bandingkan Rute Mudik & Liburan
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-white/65">
              Cek cuaca real-time di kota asal dan kota tujuan sebelum berangkat
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {POPULAR_NATARU_CORRIDORS.map((c) => {
            const active = c.id === corridorId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCorridorId(c.id)}
                className={`min-h-[40px] rounded-xl px-3.5 text-xs font-medium transition whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900'
                    : 'bg-white/10 text-white/80 hover:bg-white/18'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        {routeLoading ? (
          <div className="mt-5 flex items-center justify-center gap-2 py-8 text-xs text-white/75">
            <Loader2 className="h-4 w-4 animate-spin text-sky-200" />
            <span>Memuat cuaca kedua kota rute...</span>
          </div>
        ) : routeError ? (
          <p className="mt-5 text-xs text-rose-200">{routeError}</p>
        ) : routeFromData && routeToData && fromRisk && toRisk ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {[
              { role: 'Kota Asal', ds: routeFromData, risk: fromRisk },
              { role: 'Kota Tujuan', ds: routeToData, risk: toRisk },
            ].map(({ role, ds, risk }) => (
              <div
                key={ds.city.id + role}
                className={`flex flex-col justify-between rounded-2xl border p-4 ${risk.borderClass} ${risk.surfaceClass}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-white/60">{role}</p>
                    <p className="font-display text-lg font-semibold text-white">
                      {ds.city.name}
                    </p>
                    <p className={`mt-0.5 text-xs font-semibold ${risk.textClass}`}>
                      {risk.label}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <WeatherGlyph
                      code={ds.current.weatherCode}
                      isDay={ds.current.isDay}
                      className="h-7 w-7"
                    />
                    <span className="font-display text-2xl font-semibold text-white tabular-nums">
                      {Math.round(ds.current.temperature)}°
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-white/75 tabular-nums">
                  <span>
                    {getWeatherInfo(ds.current.weatherCode).label} · Angin{' '}
                    {Math.round(ds.current.windSpeed)} km/j
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectCity(ds.city)}
                    className="inline-flex min-h-[34px] items-center gap-1 font-medium text-sky-200 transition hover:text-white"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Pantau kota</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Bottom Split: Interactive Travel Checklist + Official Emergency Numbers */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        <section className="ios-glass rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-white/12 pb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Checklist Perjalanan Aman ({completedCount}/{checklist.length})
              </h2>
              <p className="mt-0.5 text-xs text-white/65">
                Tersimpan otomatis di perangkat untuk moda{' '}
                {TRAVEL_MODES.find((m) => m.id === travelMode)?.label}
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetChecklist}
              className="inline-flex min-h-[38px] items-center gap-1 text-xs text-white/65 transition hover:text-white"
              title="Ulangi centang"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/12">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="mt-4 divide-y divide-white/8">
            {checklist.map((item) => {
              const checked = checkedIds.includes(item.id);
              const isCustom = item.id.startsWith('custom-');
              return (
                <div key={item.id} className="flex items-center gap-2 py-1">
                  <button
                    type="button"
                    onClick={() => toggleCheck(item.id)}
                    className="flex min-h-[46px] flex-1 items-center gap-3 text-left transition hover:opacity-90"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        checked
                          ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                          : 'border-white/30 bg-white/5 text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span
                      className={`text-sm ${
                        checked ? 'text-white/50 line-through' : 'text-white/90'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomItem(item.id)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white/45 transition hover:bg-white/10 hover:text-rose-200"
                      aria-label="Hapus item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddChecklistItem} className="mt-4 flex gap-2">
            <input
              type="text"
              value={newItemText}
              onChange={(e) => setNewItemText(e.target.value)}
              placeholder="Tambah barang/catatan sendiri..."
              maxLength={80}
              className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-white/8 px-3.5 text-xs text-white placeholder:text-white/45 focus:border-cyan-300 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-semibold text-slate-900 transition hover:bg-white/90"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah</span>
            </button>
          </form>

          {progressPct === 100 && checklist.length > 0 && (
            <p className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Semua perlengkapan siap! Semoga perjalanan aman & menyenangkan.</span>
            </p>
          )}
        </section>

        {/* Official Indonesian Emergency Contacts */}
        <section className="ios-glass rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="border-b border-white/12 pb-3">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-rose-200" />
              <h2 className="font-display text-base font-semibold text-white">
                Nomor Darurat Nataru (Indonesia)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-white/65">
              Ketuk nomor untuk langsung menelepon saat kondisi darurat di perjalanan
            </p>
          </div>

          <div className="mt-2 divide-y divide-white/10">
            {INDONESIA_EMERGENCY_CONTACTS.map((c) => (
              <a
                key={c.number}
                href={`tel:${c.number}`}
                className="flex min-h-[54px] items-center justify-between gap-3 py-2.5 transition hover:opacity-85"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{c.label}</p>
                  <p className="text-xs text-white/60 truncate">{c.note}</p>
                </div>
                <span className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-rose-400/15 px-3 font-mono text-sm font-semibold text-rose-100 tabular-nums">
                  <Phone className="h-3.5 w-3.5" />
                  {c.number}
                </span>
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
