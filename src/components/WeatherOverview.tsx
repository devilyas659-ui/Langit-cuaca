import {
  ArrowRight,
  ChevronDown,
  Droplets,
  Eye,
  Gauge,
  MapPin,
  Radar,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react';
import type {
  ClockSettings,
  RainCountdownInfo,
  TravelMode,
  WeatherDataset,
} from '../types/weather';
import {
  formatCityDate,
  formatCityTime,
  formatClockParts,
  formatDayShort,
  getAqiCategory,
  getUvCategory,
  getWeatherInfo,
  getWindDirectionLabel,
} from '../utils/weatherCodes';
import { getNextTwoHourSlots } from '../services/weatherApi';
import { RainCountdownCard } from './RainCountdownCard';
import { NataruSpotlightCard } from './NataruSpotlightCard';
import { WeatherGlyph } from './WeatherGlyph';

interface WeatherOverviewProps {
  data: WeatherDataset;
  countdown: RainCountdownInfo;
  clockSettings: ClockSettings;
  nowEpochMs: number;
  travelMode: TravelMode;
  onOpenCityPicker: () => void;
  onOpenRainView: () => void;
  onOpenRadarView: () => void;
  onOpenWidgetsView: () => void;
  onOpenOutlook2027: () => void;
  onOpenNataruView: () => void;
}

const FONT_CLASS_MAP: Record<ClockSettings['font'], string> = {
  modern: 'font-display font-semibold tracking-tight',
  serif: 'font-[family-name:var(--font-serif-clock)] font-semibold tracking-tight',
  condensed: 'font-[family-name:var(--font-condensed)] font-bold tracking-normal',
  mono: 'font-mono font-semibold tracking-tight',
};

const TINT_CLASS_MAP: Record<ClockSettings['tint'], string> = {
  ice: 'text-white',
  sky: 'text-sky-200',
  amber: 'text-amber-200',
  mint: 'text-emerald-200',
  coral: 'text-rose-200',
};

export function WeatherOverview({
  data,
  countdown,
  clockSettings,
  nowEpochMs,
  travelMode,
  onOpenCityPicker,
  onOpenRainView,
  onOpenRadarView,
  onOpenWidgetsView,
  onOpenOutlook2027,
  onOpenNataruView,
}: WeatherOverviewProps) {
  const { current, hourly, daily, airQuality, city, timezone } = data;
  const info = getWeatherInfo(current.weatherCode);
  const today = daily[0];
  const minutelySlots = getNextTwoHourSlots(data, nowEpochMs);

  const clockTz = clockSettings.useCityTimezone
    ? timezone
    : Intl.DateTimeFormat().resolvedOptions().timeZone;
  const clockParts = formatClockParts(nowEpochMs, clockTz, clockSettings.use24Hour);
  const clockDate = formatCityDate(nowEpochMs, clockTz);

  // Next 24 hourly items starting from current hour
  const upcomingHours = hourly
    .filter((h) => h.epochMs >= nowEpochMs - 30 * 60 * 1000)
    .slice(0, 24);

  // 10-day overall min/max range for iOS temperature bars
  const weekMin = Math.min(...daily.map((d) => d.tempMin));
  const weekMax = Math.max(...daily.map((d) => d.tempMax));
  const weekSpan = Math.max(1, weekMax - weekMin);

  const uvInfo = getUvCategory(current.uvIndex);
  const aqiInfo = airQuality ? getAqiCategory(airQuality.usAqi) : null;

  // Sunrise/Sunset progress percentage for solar arc
  const parseSunTime = (iso: string) => {
    if (!iso) return null;
    const m = /T(\d{2}):(\d{2})/.exec(iso);
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  };
  const nowHourParts = formatClockParts(nowEpochMs, timezone, true);
  const nowMinutes = parseInt(nowHourParts.hour, 10) * 60 + parseInt(nowHourParts.minute, 10);
  const srMin = today ? parseSunTime(today.sunrise) : null;
  const ssMin = today ? parseSunTime(today.sunset) : null;
  const solarProgress =
    srMin !== null && ssMin !== null && ssMin > srMin
      ? Math.max(0, Math.min(1, (nowMinutes - srMin) / (ssMin - srMin)))
      : 0.5;
  const sunAngleRad = Math.PI * (1 - solarProgress);
  const sunX = 100 + Math.cos(sunAngleRad) * 76;
  const sunY = 74 - Math.sin(sunAngleRad) * 56;

  // Pressure gauge angle (980hPa to 1040hPa)
  const pressureNorm = Math.max(0, Math.min(1, (current.pressure - 980) / 60));

  const formatSunLabel = (iso: string) => {
    const m = /T(\d{2}):(\d{2})/.exec(iso);
    if (!m) return '--:--';
    const hh = parseInt(m[1], 10);
    const mm = m[2];
    if (clockSettings.use24Hour) return `${m[1]}:${mm}`;
    const period = hh >= 12 ? 'PM' : 'AM';
    return `${hh % 12 || 12}:${mm} ${period}`;
  };

  return (
    <div className="space-y-6">
      {/* Hero Split: Weather Identity + Embedded iOS Digital Clock | Live Rain Countdown */}
      <div className="grid items-stretch gap-5 lg:grid-cols-12">
        <section className="ios-glass flex flex-col justify-between rounded-3xl p-6 sm:p-7 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <button
                type="button"
                onClick={onOpenCityPicker}
                className="group -ml-2 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 py-1 text-left transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
              >
                <MapPin className="h-4 w-4 shrink-0 text-sky-200" />
                <span className="font-display text-xl font-semibold tracking-tight text-white sm:text-2xl truncate max-w-[240px] sm:max-w-[340px]">
                  {city.name}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-white/65 transition group-hover:translate-y-0.5" />
              </button>
              <p className="mt-0.5 text-sm text-white/70">
                {[city.region, city.country].filter(Boolean).join(', ')}
                {city.isCurrentLocation ? ' · Lokasi Anda' : ''}
              </p>
            </div>

            {/* Compact iOS Digital Clock inline widget */}
            <button
              type="button"
              onClick={onOpenWidgetsView}
              className="ios-glass-subtle flex min-h-[56px] flex-col items-end justify-center rounded-2xl px-4 py-2 text-right transition hover:bg-white/14 focus-visible:outline-2 focus-visible:outline-white"
              title="Buka Studio Widget Jam Digital"
            >
              <div className="flex items-baseline gap-1 leading-none">
                <span
                  className={`text-2xl sm:text-3xl tabular-nums ${FONT_CLASS_MAP[clockSettings.font]} ${TINT_CLASS_MAP[clockSettings.tint]}`}
                >
                  {clockParts.hour}:{clockParts.minute}
                </span>
                {clockSettings.showSeconds && (
                  <span className="font-mono text-xs text-white/70 tabular-nums">
                    {clockParts.second}
                  </span>
                )}
                {!clockSettings.use24Hour && clockParts.period && (
                  <span className="text-[11px] font-medium text-white/70">
                    {clockParts.period}
                  </span>
                )}
              </div>
              <span className="mt-1 text-[11px] text-white/65 whitespace-nowrap">
                {clockDate}
              </span>
            </button>
          </div>

          {/* Primary Temp & Condition */}
          <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
            <div className="flex items-center gap-5">
              <span className="font-display text-7xl font-light leading-none tracking-tighter text-white neon-glow-text tabular-nums sm:text-8xl">
                {Math.round(current.temperature)}°
              </span>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="animate-float inline-flex">
                    <WeatherGlyph
                      code={current.weatherCode}
                      isDay={current.isDay}
                      className="h-8 w-8 drop-shadow-[0_0_12px_rgba(125,211,252,0.75)]"
                    />
                  </span>
                  <span className="font-display text-xl font-medium text-white">
                    {info.label}
                  </span>
                </div>
                {today && (
                  <p className="text-sm text-white/80 tabular-nums">
                    T: {Math.round(today.tempMax)}°
                    <span className="mx-2 text-white/40">·</span>
                    R: {Math.round(today.tempMin)}°
                    <span className="mx-2 text-white/40">·</span>
                    Terasa {Math.round(current.apparentTemperature)}°
                  </p>
                )}
              </div>
            </div>

            {/* Quiet bottom metrics */}
            <div className="flex items-center gap-5 border-t border-white/12 pt-4 text-xs text-white/75 sm:border-t-0 sm:pt-0">
              <div>
                <span className="block text-white/55">Kelembapan</span>
                <span className="font-mono text-sm font-medium text-white tabular-nums">
                  {Math.round(current.humidity)}%
                </span>
              </div>
              <div>
                <span className="block text-white/55">Angin</span>
                <span className="font-mono text-sm font-medium text-white tabular-nums">
                  {Math.round(current.windSpeed)} km/j
                </span>
              </div>
              <div>
                <span className="block text-white/55">Indeks UV</span>
                <span className="font-mono text-sm font-medium text-white tabular-nums">
                  {Math.round(current.uvIndex)} · {uvInfo.label}
                </span>
              </div>
            </div>
          </div>
        </section>

        <div className="lg:col-span-5">
          <RainCountdownCard
            countdown={countdown}
            slots={minutelySlots}
            nowEpochMs={nowEpochMs}
            timeZone={timezone}
            use24Hour={clockSettings.use24Hour}
            onOpenRainView={onOpenRainView}
          />
        </div>
      </div>

      {/* Live Nataru & New Year 2027 Travel Alert Spotlight */}
      <NataruSpotlightCard
        data={data}
        nowEpochMs={nowEpochMs}
        travelMode={travelMode}
        onOpenNataruView={onOpenNataruView}
      />

      {/* Quick Link Strip: Real-Time Radar & 0–2 Hour Nowcasting */}
      <button
        type="button"
        onClick={onOpenRadarView}
        className="ios-glass group flex w-full flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4 text-left transition hover:bg-white/15 sm:px-6"
      >
        <div className="flex items-start gap-3.5 sm:items-center">
          <Radar className="mt-0.5 h-5 w-5 shrink-0 text-sky-200 sm:mt-0" />
          <div>
            <p className="font-display text-sm font-semibold text-white">
              Radar Real-Time & Nowcasting 0–2 Jam
            </p>
            <p className="mt-0.5 text-xs text-white/75">
              Pantau geser peta radar hujan, citra satelit awan, arah angin & prakiraan tiap 15 menit
            </p>
          </div>
        </div>
        <span className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-sky-100 whitespace-nowrap shrink-0">
          Buka radar
          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </span>
      </button>

      {/* 24-Hour Horizontal Forecast (iOS Weather strip) */}
      <section className="ios-glass rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-white/12 pb-3">
          <h3 className="font-display text-sm font-semibold text-white">
            Prakiraan 24 Jam
          </h3>
          <span className="text-xs text-white/65">
            Geser untuk melihat tiap jam
          </span>
        </div>

        <div className="mt-4 flex gap-3 overflow-x-auto pb-1 no-scrollbar">
          {upcomingHours.map((h, i) => {
            const isNow = i === 0;
            const timeLabel = isNow
              ? 'Skrg'
              : formatCityTime(h.epochMs, timezone, clockSettings.use24Hour);
            return (
              <div
                key={h.time}
                className={`flex min-w-[66px] flex-col items-center justify-between gap-2.5 rounded-2xl py-3 px-2 transition ${
                  isNow ? 'bg-white/16' : 'hover:bg-white/8'
                }`}
              >
                <span className="text-xs font-medium text-white/85 tabular-nums whitespace-nowrap">
                  {timeLabel}
                </span>
                <div className="flex flex-col items-center gap-1">
                  <WeatherGlyph
                    code={h.weatherCode}
                    isDay={h.isDay}
                    className="h-6 w-6"
                  />
                  {h.precipitationProbability >= 20 ? (
                    <span className="text-[11px] font-medium text-sky-200 tabular-nums">
                      {h.precipitationProbability}%
                    </span>
                  ) : (
                    <span className="text-[11px] text-transparent" aria-hidden="true">
                      0%
                    </span>
                  )}
                </div>
                <span className="font-display text-base font-semibold text-white tabular-nums">
                  {Math.round(h.temperature)}°
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Link Strip: 2027 La Niña & Wet Season Outlook */}
      <button
        type="button"
        onClick={onOpenOutlook2027}
        className="ios-glass group flex w-full flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4 text-left transition hover:bg-white/15 sm:px-6"
      >
        <div className="flex items-start gap-3.5 sm:items-center">
          <Waves className="mt-0.5 h-5 w-5 shrink-0 text-sky-200 sm:mt-0" />
          <div>
            <p className="font-display text-sm font-semibold text-white">
              Proyeksi 2027: La Niña & Musim Basah
            </p>
            <p className="mt-0.5 text-xs text-white/75">
              Puncak hujan Des 2026–Feb 2027 normal · Peluang La Niña naik ke 51% pada Jul–Sep 2027
            </p>
          </div>
        </div>
        <span className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-sky-100 whitespace-nowrap shrink-0">
          Lihat proyeksi
          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </span>
      </button>

      {/* Main Lower Grid: 10-Day Forecast + Detail Atmospheric Cards */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* 10-Day Forecast */}
        <section className="ios-glass rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/12 pb-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Prakiraan 10 Hari
            </h3>
            <span className="text-xs text-white/60 tabular-nums">
              {Math.round(weekMin)}° – {Math.round(weekMax)}°
            </span>
          </div>

          <div className="mt-1 divide-y divide-white/10">
            {daily.map((d, idx) => {
              const isToday = idx === 0;
              const leftPct = ((d.tempMin - weekMin) / weekSpan) * 100;
              const widthPct = Math.max(8, ((d.tempMax - d.tempMin) / weekSpan) * 100);
              const currentDotPct = Math.max(
                0,
                Math.min(100, ((current.temperature - weekMin) / weekSpan) * 100)
              );

              return (
                <div
                  key={d.date}
                  className="grid min-h-[50px] grid-cols-[56px_42px_36px_1fr_36px] items-center gap-2 py-2.5"
                >
                  <span
                    className={`text-sm ${
                      isToday ? 'font-semibold text-white' : 'text-white/85'
                    }`}
                  >
                    {isToday ? 'Hari Ini' : formatDayShort(d.date)}
                  </span>

                  <div className="flex flex-col items-center">
                    <WeatherGlyph
                      code={d.weatherCode}
                      isDay={true}
                      className="h-5 w-5"
                    />
                    {d.precipitationProbabilityMax >= 25 && (
                      <span className="text-[10px] font-medium text-sky-200 tabular-nums">
                        {d.precipitationProbabilityMax}%
                      </span>
                    )}
                  </div>

                  <span className="text-right text-sm text-white/65 tabular-nums">
                    {Math.round(d.tempMin)}°
                  </span>

                  <div className="relative h-1.5 w-full overflow-visible rounded-full bg-white/15">
                    <div
                      className="absolute top-0 h-full rounded-full"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        background:
                          'linear-gradient(90deg, #7dd3fc 0%, #fde047 58%, #fb923c 100%)',
                      }}
                    />
                    {isToday && (
                      <span
                        className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900/50 bg-white shadow"
                        style={{ left: `${currentDotPct}%` }}
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <span className="text-right text-sm font-semibold text-white tabular-nums">
                    {Math.round(d.tempMax)}°
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Atmospheric Detail Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          {/* Air Quality */}
          {airQuality && aqiInfo && (
            <section className="ios-glass rounded-3xl p-5 sm:col-span-2">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-white/65">Kualitas Udara</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                    {airQuality.usAqi} · {aqiInfo.label}
                  </p>
                  <p className="mt-1 text-xs text-white/75">{aqiInfo.advice}</p>
                </div>
                <div className="flex gap-4 text-right text-xs text-white/70">
                  <div>
                    <span className="block text-white/50">PM2.5</span>
                    <span className="font-mono text-sm font-medium text-white tabular-nums">
                      {airQuality.pm25}
                    </span>
                  </div>
                  <div>
                    <span className="block text-white/50">PM10</span>
                    <span className="font-mono text-sm font-medium text-white tabular-nums">
                      {airQuality.pm10}
                    </span>
                  </div>
                </div>
              </div>
              <div className="relative mt-4 h-2 w-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 via-60% to-rose-500">
                <span
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900/50 bg-white shadow"
                  style={{ left: `${aqiInfo.percent}%` }}
                />
              </div>
            </section>
          )}

          {/* UV Index */}
          <section className="ios-glass flex flex-col justify-between rounded-3xl p-5">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-white/65">
                <Sun className="h-3.5 w-3.5" />
                <span>Indeks UV</span>
              </div>
              <p className="mt-2 font-display text-3xl font-semibold text-white tabular-nums">
                {Math.round(current.uvIndex)}
              </p>
              <p className="text-sm font-medium text-white/90">{uvInfo.label}</p>
            </div>
            <div className="mt-4">
              <div className="relative h-2 w-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-fuchsia-400">
                <span
                  className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-900/50 bg-white shadow"
                  style={{
                    left: `${Math.min(100, Math.max(0, (current.uvIndex / 12) * 100))}%`,
                  }}
                />
              </div>
              <p className="mt-2.5 text-xs text-white/70">{uvInfo.advice}</p>
            </div>
          </section>

          {/* Sunrise & Sunset Arc */}
          <section className="ios-glass flex flex-col justify-between rounded-3xl p-5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-white/65">
              <Sunrise className="h-3.5 w-3.5" />
              <span>Matahari</span>
            </div>
            <svg
              viewBox="0 0 200 88"
              className="mt-1 h-24 w-full"
              aria-label="Busur lintasan matahari"
            >
              <line
                x1="12"
                y1="74"
                x2="188"
                y2="74"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <path
                d="M 24 74 A 76 56 0 0 1 176 74"
                fill="none"
                stroke="rgba(255,255,255,0.35)"
                strokeWidth="2"
              />
              <circle
                cx={sunX}
                cy={sunY}
                r="6.5"
                fill={current.isDay ? '#fde047' : '#cbd5e1'}
              />
              <circle
                cx={sunX}
                cy={sunY}
                r="12"
                fill={
                  current.isDay
                    ? 'rgba(253, 224, 71, 0.25)'
                    : 'rgba(203, 213, 225, 0.16)'
                }
              />
            </svg>
            <div className="flex items-center justify-between text-xs text-white/80 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Sunrise className="h-3.5 w-3.5 text-amber-200" />
                {today ? formatSunLabel(today.sunrise) : '--:--'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Sunset className="h-3.5 w-3.5 text-orange-200" />
                {today ? formatSunLabel(today.sunset) : '--:--'}
              </span>
            </div>
          </section>

          {/* Wind Compass */}
          <section className="ios-glass flex flex-col justify-between rounded-3xl p-5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-white/65">
              <Wind className="h-3.5 w-3.5" />
              <span>Angin & Hembusan</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-display text-2xl font-semibold text-white tabular-nums">
                  {Math.round(current.windSpeed)}{' '}
                  <span className="text-sm font-normal text-white/70">km/j</span>
                </p>
                <p className="text-xs text-white/75 tabular-nums">
                  Hembusan {Math.round(current.windGusts)} km/j
                </p>
                <p className="text-xs text-white/65">
                  Arah {getWindDirectionLabel(current.windDirection)} ({Math.round(current.windDirection)}°)
                </p>
              </div>
              <svg viewBox="0 0 88 88" className="h-20 w-20 shrink-0" aria-hidden="true">
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="1.5"
                />
                <text x="44" y="16" textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize="9">U</text>
                <text x="44" y="79" textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize="9">S</text>
                <text x="76" y="47" textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize="9">T</text>
                <text x="12" y="47" textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize="9">B</text>
                <g transform={`rotate(${current.windDirection} 44 44)`}>
                  <line x1="44" y1="64" x2="44" y2="24" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
                  <polygon points="44,18 39,28 49,28" fill="#7dd3fc" />
                </g>
              </svg>
            </div>
          </section>

          {/* Pressure Gauge */}
          <section className="ios-glass flex flex-col justify-between rounded-3xl p-5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-white/65">
              <Gauge className="h-3.5 w-3.5" />
              <span>Tekanan Udara</span>
            </div>
            <div className="mt-2 flex items-end justify-between">
              <div>
                <p className="font-display text-2xl font-semibold text-white tabular-nums">
                  {Math.round(current.pressure)}
                </p>
                <p className="text-xs text-white/70">hPa</p>
              </div>
              <svg viewBox="0 0 88 54" className="h-14 w-24" aria-hidden="true">
                <path
                  d="M 10 46 A 34 34 0 0 1 78 46"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M 10 46 A 34 34 0 0 1 78 46"
                  fill="none"
                  stroke="#7dd3fc"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray="107"
                  strokeDashoffset={107 - 107 * pressureNorm}
                />
              </svg>
            </div>
            <p className="mt-2 text-xs text-white/70">
              {current.pressure < 1008
                ? 'Rendah · potensi awan & hujan lebih tinggi.'
                : current.pressure > 1018
                ? 'Tinggi · cuaca cenderung stabil dan cerah.'
                : 'Normal · kondisi atmosfer cukup stabil.'}
            </p>
          </section>

          {/* Humidity & Dew Point */}
          <section className="ios-glass flex flex-col justify-between rounded-3xl p-5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-white/65">
              <Droplets className="h-3.5 w-3.5" />
              <span>Kelembapan</span>
            </div>
            <p className="mt-2 font-display text-3xl font-semibold text-white tabular-nums">
              {Math.round(current.humidity)}%
            </p>
            <p className="mt-2 text-xs text-white/70 tabular-nums">
              Titik embun saat ini {Math.round(current.dewPoint)}°.
            </p>
          </section>

          {/* Feels Like & Visibility */}
          <section className="ios-glass flex flex-col justify-between rounded-3xl p-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-white/65">
                  <Thermometer className="h-3.5 w-3.5" />
                  <span>Terasa</span>
                </div>
                <p className="mt-2 font-display text-3xl font-semibold text-white tabular-nums">
                  {Math.round(current.apparentTemperature)}°
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-white/65">
                  <Eye className="h-3.5 w-3.5" />
                  <span>Pandang</span>
                </div>
                <p className="mt-2 font-display text-3xl font-semibold text-white tabular-nums">
                  {(current.visibility / 1000).toFixed(0)}
                  <span className="ml-0.5 text-sm font-normal text-white/70">km</span>
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs text-white/70">
              {current.apparentTemperature > current.temperature + 1
                ? 'Kelembapan membuat suhu terasa lebih hangat.'
                : current.apparentTemperature < current.temperature - 1
                ? 'Hembusan angin membuat udara terasa lebih sejuk.'
                : 'Suhu yang dirasakan sesuai dengan suhu sebenarnya.'}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
