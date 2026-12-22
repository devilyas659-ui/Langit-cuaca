import {
  CloudRain,
  Globe2,
  Maximize2,
  Moon,
  SunMedium,
  Umbrella,
} from 'lucide-react';
import type {
  AlarmItem,
  CityLocation,
  ClockFontStyle,
  ClockGlassStyle,
  ClockSettings,
  ClockTintStyle,
  RainCountdownInfo,
  WeatherDataset,
} from '../types/weather';
import {
  formatCityDate,
  formatClockParts,
  getWeatherInfo,
  splitCountdown,
} from '../utils/weatherCodes';
import { WeatherGlyph } from './WeatherGlyph';
import { ClockUtilitiesPanel } from './ClockUtilitiesPanel';

interface ClockWidgetStudioProps {
  data: WeatherDataset;
  countdown: RainCountdownInfo;
  savedCities: CityLocation[];
  settings: ClockSettings;
  nowEpochMs: number;
  onUpdateSettings: (patch: Partial<ClockSettings>) => void;
  onLaunchStandBy: () => void;
  onSelectCity: (city: CityLocation) => void;
  alarms: AlarmItem[];
  onAddAlarm: (time: string, label: string) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
}

const FONT_OPTIONS: { id: ClockFontStyle; label: string; sampleClass: string }[] = [
  { id: 'modern', label: 'Modern', sampleClass: 'font-display font-semibold tracking-tight' },
  { id: 'serif', label: 'Klasik', sampleClass: 'font-[family-name:var(--font-serif-clock)] font-semibold' },
  { id: 'condensed', label: 'Tegas', sampleClass: 'font-[family-name:var(--font-condensed)] font-bold' },
  { id: 'mono', label: 'Presisi', sampleClass: 'font-mono font-semibold' },
];

const TINT_OPTIONS: { id: ClockTintStyle; label: string; swatch: string; textClass: string }[] = [
  { id: 'ice', label: 'Putih', swatch: '#ffffff', textClass: 'text-white' },
  { id: 'sky', label: 'Langit', swatch: '#bae6fd', textClass: 'text-sky-200' },
  { id: 'amber', label: 'Emas', swatch: '#fde68a', textClass: 'text-amber-200' },
  { id: 'mint', label: 'Mint', swatch: '#a7f3d0', textClass: 'text-emerald-200' },
  { id: 'coral', label: 'Koral', swatch: '#fecdd3', textClass: 'text-rose-200' },
];

const GLASS_OPTIONS: { id: ClockGlassStyle; label: string; panelClass: string }[] = [
  {
    id: 'frosted',
    label: 'Kaca Buram',
    panelClass: 'bg-white/14 backdrop-blur-2xl border border-white/22 text-white',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    panelClass: 'bg-slate-950/72 backdrop-blur-2xl border border-white/14 text-white',
  },
  {
    id: 'tinted',
    label: 'Biru Awan',
    panelClass: 'bg-gradient-to-br from-sky-500/32 via-blue-700/34 to-slate-900/52 backdrop-blur-2xl border border-sky-200/24 text-white',
  },
];

export function getClockFontClass(font: ClockFontStyle): string {
  return FONT_OPTIONS.find((f) => f.id === font)?.sampleClass ?? FONT_OPTIONS[0].sampleClass;
}

export function getClockTintClass(tint: ClockTintStyle): string {
  return TINT_OPTIONS.find((t) => t.id === tint)?.textClass ?? 'text-white';
}

export function getGlassPanelClass(glass: ClockGlassStyle): string {
  return GLASS_OPTIONS.find((g) => g.id === glass)?.panelClass ?? GLASS_OPTIONS[0].panelClass;
}

function getTimezoneDiffLabel(targetTz: string, refTz: string, nowEpochMs: number): string {
  try {
    const parseOffsetMin = (tz: string) => {
      const d = new Date(nowEpochMs);
      const localStr = d.toLocaleString('en-US', { timeZone: tz });
      const utcStr = d.toLocaleString('en-US', { timeZone: 'UTC' });
      return Math.round((new Date(localStr).getTime() - new Date(utcStr).getTime()) / 60000);
    };
    const diffH = Math.round((parseOffsetMin(targetTz) - parseOffsetMin(refTz)) / 60);
    if (diffH === 0) return 'Sama';
    return diffH > 0 ? `+${diffH} jam` : `${diffH} jam`;
  } catch {
    return '';
  }
}

export function ClockWidgetStudio({
  data,
  countdown,
  savedCities,
  settings,
  nowEpochMs,
  onUpdateSettings,
  onLaunchStandBy,
  onSelectCity,
  alarms,
  onAddAlarm,
  onToggleAlarm,
  onDeleteAlarm,
}: ClockWidgetStudioProps) {
  const { current, daily, city, timezone } = data;
  const today = daily[0];
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const clockTz = settings.useCityTimezone ? timezone : localTz;
  const parts = formatClockParts(nowEpochMs, clockTz, settings.use24Hour);
  const dateText = formatCityDate(nowEpochMs, clockTz);
  const info = getWeatherInfo(current.weatherCode);

  const fontClass = getClockFontClass(settings.font);
  const tintClass = getClockTintClass(settings.tint);
  const widgetClass = getGlassPanelClass(settings.glass);

  const cdParts = countdown.targetEpochMs
    ? splitCountdown(countdown.targetEpochMs, nowEpochMs)
    : null;

  return (
    <div className="space-y-6">
      {/* Studio Header & StandBy CTA */}
      <section className="ios-glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
              Widget Jam Digital iOS
            </h1>
            <p className="mt-1 text-sm text-white/75">
              Sesuaikan tipografi, warna, dan gaya kaca untuk jam digital layar kunci, beranda, serta mode StandBy.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchStandBy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-white/90 whitespace-nowrap shrink-0"
          >
            <Maximize2 className="h-4 w-4" />
            <span>Buka Mode StandBy</span>
          </button>
        </div>

        {/* Customizer Controls */}
        <div className="mt-6 grid gap-5 border-t border-white/12 pt-5 md:grid-cols-2 lg:grid-cols-4">
          {/* Font picker */}
          <div>
            <p className="mb-2 text-xs font-medium text-white/65">Gaya Huruf</p>
            <div className="grid grid-cols-2 gap-1.5">
              {FONT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ font: opt.id })}
                  className={`min-h-[40px] rounded-xl px-3 text-xs font-medium transition ${
                    settings.font === opt.id
                      ? 'bg-white text-slate-900'
                      : 'bg-white/10 text-white/85 hover:bg-white/18'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tint picker */}
          <div>
            <p className="mb-2 text-xs font-medium text-white/65">Warna Jam</p>
            <div className="flex flex-wrap gap-2">
              {TINT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ tint: opt.id })}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition ${
                    settings.tint === opt.id
                      ? 'border-white scale-105'
                      : 'border-white/25 hover:border-white/60'
                  }`}
                  style={{ backgroundColor: opt.swatch }}
                  title={opt.label}
                  aria-label={`Warna ${opt.label}`}
                />
              ))}
            </div>
          </div>

          {/* Glass Surface picker */}
          <div>
            <p className="mb-2 text-xs font-medium text-white/65">Permukaan Widget</p>
            <div className="flex flex-col gap-1.5">
              {GLASS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ glass: opt.id })}
                  className={`min-h-[36px] rounded-xl px-3 text-left text-xs font-medium transition ${
                    settings.glass === opt.id
                      ? 'bg-white text-slate-900'
                      : 'bg-white/10 text-white/85 hover:bg-white/18'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Behavior Toggles */}
          <div className="space-y-2">
            <p className="mb-2 text-xs font-medium text-white/65">Pengaturan Tampilan</p>
            <label className="flex min-h-[38px] cursor-pointer items-center justify-between gap-2 rounded-xl bg-white/8 px-3 text-xs text-white/90">
              <span>Format 24 Jam</span>
              <input
                type="checkbox"
                checked={settings.use24Hour}
                onChange={(e) => onUpdateSettings({ use24Hour: e.target.checked })}
                className="h-4 w-4 accent-sky-300"
              />
            </label>
            <label className="flex min-h-[38px] cursor-pointer items-center justify-between gap-2 rounded-xl bg-white/8 px-3 text-xs text-white/90">
              <span>Tampilkan Detik</span>
              <input
                type="checkbox"
                checked={settings.showSeconds}
                onChange={(e) => onUpdateSettings({ showSeconds: e.target.checked })}
                className="h-4 w-4 accent-sky-300"
              />
            </label>
            <label className="flex min-h-[38px] cursor-pointer items-center justify-between gap-2 rounded-xl bg-white/8 px-3 text-xs text-white/90">
              <span>Zona Waktu Kota</span>
              <input
                type="checkbox"
                checked={settings.useCityTimezone}
                onChange={(e) => onUpdateSettings({ useCityTimezone: e.target.checked })}
                className="h-4 w-4 accent-sky-300"
              />
            </label>
          </div>
        </div>
      </section>

      {/* Live Widget Previews Grid */}
      <div className="grid items-stretch gap-5 lg:grid-cols-12">
        {/* 1. Authentic iOS Lock Screen Preview */}
        <section className="ios-glass flex flex-col items-center justify-between rounded-3xl p-6 lg:col-span-5">
          <div className="w-full text-left">
            <h2 className="font-display text-sm font-semibold text-white">
              Pratinjau Layar Kunci iOS
            </h2>
            <p className="text-xs text-white/60">
              {settings.useCityTimezone ? `Zona waktu ${city.name}` : 'Zona waktu perangkat'}
            </p>
          </div>

          {/* Phone Lock Screen canvas */}
          <div className="relative mt-5 flex w-full max-w-[300px] flex-col items-center justify-between overflow-hidden rounded-[2.6rem] border-[6px] border-slate-900/90 bg-gradient-to-b from-slate-900/35 via-sky-900/20 to-slate-950/55 px-5 py-7 shadow-2xl min-h-[430px]">
            {/* Top Notch / Dynamic Island */}
            <div className="h-6 w-24 rounded-full bg-black/85" aria-hidden="true" />

            {/* Date + Lock Screen Giant Clock */}
            <div className="my-5 flex flex-col items-center text-center">
              <p className="text-sm font-medium text-white/90 drop-shadow-sm">
                {dateText}
              </p>
              <div className="mt-1 flex items-baseline gap-1.5 leading-none">
                <span
                  className={`text-[4.6rem] leading-[0.95] tabular-nums drop-shadow-md ${fontClass} ${tintClass}`}
                >
                  {parts.hour}:{parts.minute}
                </span>
              </div>
              {settings.showSeconds && (
                <span className="mt-1 font-mono text-xs text-white/75 tabular-nums">
                  {parts.second} detik{!settings.use24Hour && parts.period ? ` · ${parts.period}` : ''}
                </span>
              )}

              {/* Inline Lock Screen Widgets row */}
              <div className="mt-5 grid w-full grid-cols-2 gap-3 text-left">
                <div className="rounded-2xl bg-white/12 px-3 py-2.5 backdrop-blur-md">
                  <div className="flex items-center gap-1.5">
                    <WeatherGlyph code={current.weatherCode} isDay={current.isDay} className="h-4 w-4" />
                    <span className="font-display text-sm font-semibold text-white tabular-nums">
                      {Math.round(current.temperature)}°
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-white/75">
                    {city.name}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/12 px-3 py-2.5 backdrop-blur-md">
                  <div className="flex items-center gap-1 text-[11px] text-sky-200">
                    {countdown.state === 'raining' ? (
                      <CloudRain className="h-3.5 w-3.5 shrink-0" />
                    ) : countdown.state === 'clear-24h' ? (
                      <SunMedium className="h-3.5 w-3.5 shrink-0 text-amber-200" />
                    ) : (
                      <Umbrella className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="font-mono font-semibold tabular-nums">
                      {cdParts ? `${cdParts.hh}:${cdParts.mm}` : 'Kering'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-white/75">
                    {countdown.state === 'raining'
                      ? 'Hujan reda'
                      : countdown.state === 'clear-24h'
                      ? '24j cerah'
                      : `Mulai ${countdown.targetTimeLabel}`}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Lock Screen Live Rain Activity Banner */}
            <div className="w-full rounded-2xl border border-white/16 bg-slate-950/60 px-3.5 py-2.5 backdrop-blur-xl">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-white">
                  {countdown.headline}
                </span>
                <span className="shrink-0 font-mono text-sky-200 tabular-nums">
                  {cdParts ? `${cdParts.hh}:${cdParts.mm}:${cdParts.ss}` : 'OK'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Home Screen Widgets (Medium 4x2 + Small 2x2 + World Clock 4x4) */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* Medium 4x2 Widget: Digital Clock + Rain Countdown */}
          <div className="space-y-2">
            <h2 className="text-xs font-medium text-white/65">
              Widget Sedang (4×2) · Jam Digital & Hitung Mundur Hujan
            </h2>
            <div
              className={`rounded-[2rem] p-6 shadow-xl transition-all duration-300 ${widgetClass}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-5">
                <div>
                  <p className="text-xs font-medium text-white/70">
                    {city.name} · {dateText}
                  </p>
                  <div className="mt-1 flex items-baseline gap-1.5 leading-none">
                    <span className={`text-5xl tabular-nums sm:text-6xl ${fontClass} ${tintClass}`}>
                      {parts.hour}:{parts.minute}
                    </span>
                    {settings.showSeconds && (
                      <span className="font-mono text-lg text-white/70 tabular-nums">
                        {parts.second}
                      </span>
                    )}
                    {!settings.use24Hour && parts.period && (
                      <span className="text-xs font-medium text-white/65">
                        {parts.period}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-start gap-1.5 sm:items-end">
                  <div className="flex items-center gap-2">
                    <WeatherGlyph code={current.weatherCode} isDay={current.isDay} className="h-7 w-7" />
                    <span className="font-display text-3xl font-semibold text-white tabular-nums">
                      {Math.round(current.temperature)}°
                    </span>
                  </div>
                  <p className="text-xs text-white/80">
                    {info.label} · {countdown.targetTimeLabel
                      ? countdown.state === 'raining'
                        ? `Reda ${countdown.targetTimeLabel}`
                        : `Hujan ${countdown.targetTimeLabel}`
                      : 'Tidak ada hujan'}
                  </p>
                  {cdParts && (
                    <p className="font-mono text-sm font-semibold text-sky-200 tabular-nums">
                      {cdParts.hh}:{cdParts.mm}:{cdParts.ss}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Row: Small 2x2 Widget + Compact Night Clock */}
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <h2 className="text-xs font-medium text-white/65">
                Widget Kecil (2×2) · Jam & Cuaca
              </h2>
              <div
                className={`flex min-h-[176px] flex-col justify-between rounded-[2rem] p-5 shadow-xl ${widgetClass}`}
              >
                <div className="flex items-start justify-between">
                  <span className="text-xs font-semibold text-white/85 truncate">
                    {city.name}
                  </span>
                  <WeatherGlyph code={current.weatherCode} isDay={current.isDay} className="h-6 w-6 shrink-0" />
                </div>
                <div>
                  <p className={`text-4xl leading-none tabular-nums ${fontClass} ${tintClass}`}>
                    {parts.hour}:{parts.minute}
                  </p>
                  <p className="mt-2 text-xs text-white/75 tabular-nums">
                    {Math.round(current.temperature)}°
                    {today ? ` · T:${Math.round(today.tempMax)}° R:${Math.round(today.tempMin)}°` : ''}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xs font-medium text-white/65">
                Pratinjau StandBy Malam (Merah)
              </h2>
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({ nightRedMode: true });
                  onLaunchStandBy();
                }}
                className="flex min-h-[176px] w-full flex-col justify-between rounded-[2rem] border border-red-900/60 bg-black p-5 text-left shadow-xl transition hover:border-red-500/70"
              >
                <div className="flex items-center justify-between text-xs text-red-400/90">
                  <span className="inline-flex items-center gap-1.5">
                    <Moon className="h-3.5 w-3.5" />
                    StandBy Malam
                  </span>
                  <span>Ketuk untuk buka</span>
                </div>
                <div>
                  <p className={`text-4xl leading-none text-red-500 tabular-nums ${fontClass}`}>
                    {parts.hour}:{parts.minute}
                  </p>
                  <p className="mt-2 text-xs text-red-400/80 tabular-nums">
                    {cdParts
                      ? `Hujan dalam ${cdParts.hh}:${cdParts.mm}`
                      : `${city.name} · ${Math.round(current.temperature)}°`}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* World Clock 4x4 Widget */}
          <div className="space-y-2">
            <h2 className="text-xs font-medium text-white/65">
              Widget Jam Dunia · Multi Kota Tersimpan
            </h2>
            <div className={`rounded-[2rem] p-5 shadow-xl ${widgetClass}`}>
              <div className="flex items-center justify-between border-b border-white/12 pb-3">
                <div className="flex items-center gap-2 text-xs font-medium text-white/80">
                  <Globe2 className="h-4 w-4 text-sky-200" />
                  <span>Jam Dunia</span>
                </div>
                <span className="text-[11px] text-white/60">
                  Ketuk kota untuk memuat cuacanya
                </span>
              </div>

              <div className="mt-2 divide-y divide-white/10">
                {savedCities.slice(0, 4).map((c) => {
                  const cp = formatClockParts(nowEpochMs, c.timezone, settings.use24Hour);
                  const diffLabel = getTimezoneDiffLabel(c.timezone, localTz, nowEpochMs);
                  const isSelected = c.id === city.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectCity(c)}
                      className={`flex min-h-[54px] w-full items-center justify-between gap-4 rounded-xl px-2 text-left transition ${
                        isSelected ? 'bg-white/12' : 'hover:bg-white/8'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-white/60">{diffLabel}</p>
                        <p className="truncate font-display text-base font-semibold text-white">
                          {c.name}
                        </p>
                      </div>
                      <div className="flex items-baseline gap-1 shrink-0">
                        <span className={`text-2xl tabular-nums ${fontClass} ${isSelected ? tintClass : 'text-white'}`}>
                          {cp.hour}:{cp.minute}
                        </span>
                        {!settings.use24Hour && cp.period && (
                          <span className="text-[10px] text-white/60">{cp.period}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Complete Clock Utilities: Alarm, Timer, Stopwatch */}
      <ClockUtilitiesPanel
        alarms={alarms}
        onAddAlarm={onAddAlarm}
        onToggleAlarm={onToggleAlarm}
        onDeleteAlarm={onDeleteAlarm}
      />
    </div>
  );
}
