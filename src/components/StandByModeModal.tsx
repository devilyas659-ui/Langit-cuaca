import { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  CloudRain,
  Maximize,
  Minimize,
  Moon,
  Sun,
  SunMedium,
  Umbrella,
  X,
} from 'lucide-react';
import type {
  AlarmItem,
  ClockSettings,
  RainCountdownInfo,
  StandByFace,
  WeatherDataset,
} from '../types/weather';
import {
  formatCityDate,
  formatClockParts,
  getWeatherInfo,
  splitCountdown,
} from '../utils/weatherCodes';
import { getClockFontClass, getClockTintClass } from './ClockWidgetStudio';
import { WeatherGlyph } from './WeatherGlyph';

interface StandByModeModalProps {
  open: boolean;
  onClose: () => void;
  data: WeatherDataset;
  countdown: RainCountdownInfo;
  settings: ClockSettings;
  nowEpochMs: number;
  alarms: AlarmItem[];
  onUpdateSettings: (patch: Partial<ClockSettings>) => void;
}

const FACE_OPTIONS: { id: StandByFace; label: string }[] = [
  { id: 'digital', label: 'Digital' },
  { id: 'analog', label: 'Analog' },
  { id: 'flip', label: 'Flip' },
  { id: 'minimal', label: 'Minimal' },
];

export function StandByModeModal({
  open,
  onClose,
  data,
  countdown,
  settings,
  nowEpochMs,
  alarms,
  onUpdateSettings,
}: StandByModeModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [wakeActive, setWakeActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const face: StandByFace = settings.standByFace ?? 'digital';
  const brightness = settings.standByBrightness ?? 100;
  const isRed = settings.nightRedMode;

  // Escape key close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Screen Wake Lock API: keep screen awake while in StandBy mode
  useEffect(() => {
    if (!open) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const requestLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: {
            request: (type: 'screen') => Promise<{
              release: () => Promise<void>;
              addEventListener?: (evt: string, cb: () => void) => void;
            }>;
          };
        };
        if (nav.wakeLock) {
          const lock = await nav.wakeLock.request('screen');
          if (cancelled) {
            await lock.release().catch(() => {});
            return;
          }
          sentinel = lock;
          setWakeActive(true);
          lock.addEventListener?.('release', () => {
            setWakeActive(false);
          });
        }
      } catch {
        setWakeActive(false);
      }
    };

    requestLock();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') requestLock();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      sentinel?.release().catch(() => {});
      setWakeActive(false);
    };
  }, [open]);

  // Track Fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  if (!open) return null;

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if blocked in iframe sandbox
    }
  };

  const clockTz = settings.useCityTimezone
    ? data.timezone
    : Intl.DateTimeFormat().resolvedOptions().timeZone;
  const parts = formatClockParts(nowEpochMs, clockTz, settings.use24Hour);
  const parts24 = formatClockParts(nowEpochMs, clockTz, true);
  const dateText = formatCityDate(nowEpochMs, clockTz);
  const cdParts = countdown.targetEpochMs
    ? splitCountdown(countdown.targetEpochMs, nowEpochMs)
    : null;
  const info = getWeatherInfo(data.current.weatherCode);

  const fontClass = getClockFontClass(settings.font);
  const tintClass = isRed ? 'text-red-500' : getClockTintClass(settings.tint);

  // Analog hand angles
  const hNum = parseInt(parts24.hour, 10);
  const mNum = parseInt(parts24.minute, 10);
  const sNum = parseInt(parts24.second, 10);
  const secondAngle = sNum * 6;
  const minuteAngle = mNum * 6 + sNum * 0.1;
  const hourAngle = (hNum % 12) * 30 + mNum * 0.5;

  const activeAlarm = alarms.find((a) => a.enabled);

  const WeatherRainPanel = (
    <div
      className={`flex flex-col gap-5 rounded-[2.5rem] p-6 sm:p-7 ${
        isRed
          ? 'border border-red-900/60 bg-red-950/20'
          : 'border border-white/14 bg-white/8 backdrop-blur-2xl'
      }`}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className={`text-sm font-medium ${isRed ? 'text-red-400' : 'text-white/75'}`}>
            {data.city.name}
          </p>
          <p className={`mt-1 font-display text-5xl font-light tabular-nums ${isRed ? 'text-red-500' : 'text-white'}`}>
            {Math.round(data.current.temperature)}°
          </p>
          <p className={`mt-1 text-sm ${isRed ? 'text-red-400/85' : 'text-white/75'}`}>
            {info.label}
          </p>
        </div>
        {!isRed && (
          <WeatherGlyph
            code={data.current.weatherCode}
            isDay={data.current.isDay}
            className="h-16 w-16 shrink-0"
          />
        )}
      </div>

      <div className={`border-t pt-4 ${isRed ? 'border-red-900/60' : 'border-white/14'}`}>
        <div className={`flex items-center gap-2 text-xs font-medium ${isRed ? 'text-red-400' : 'text-sky-200'}`}>
          {countdown.state === 'raining' ? (
            <CloudRain className="h-4 w-4" />
          ) : countdown.state === 'clear-24h' ? (
            <SunMedium className="h-4 w-4" />
          ) : (
            <Umbrella className="h-4 w-4" />
          )}
          <span>{countdown.headline}</span>
        </div>

        {cdParts ? (
          <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums sm:text-4xl ${isRed ? 'text-red-500' : 'text-white'}`}>
            {cdParts.hh}:{cdParts.mm}:{cdParts.ss}
          </p>
        ) : (
          <p className={`mt-2 text-sm ${isRed ? 'text-red-400/80' : 'text-white/75'}`}>
            {countdown.subheadline}
          </p>
        )}
      </div>

      {activeAlarm && (
        <div className={`flex items-center gap-2 border-t pt-3 text-xs tabular-nums ${isRed ? 'border-red-900/60 text-red-400/85' : 'border-white/12 text-white/75'}`}>
          <AlarmClock className="h-3.5 w-3.5" />
          <span>Alarm berikutnya {activeAlarm.time} · {activeAlarm.label}</span>
        </div>
      )}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 z-50 flex flex-col justify-between p-5 transition-colors duration-500 sm:p-8 ${
        isRed ? 'bg-black text-red-500' : 'bg-[#03060c] text-white'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Mode StandBy jam digital layar penuh"
    >
      {/* Dimmer wrapper adjusts content brightness smoothly without breaking button clicks */}
      <div
        className="flex h-full flex-col justify-between"
        style={{ filter: `brightness(${brightness}%)` }}
      >
        {/* Top quiet toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <span className={`font-medium ${isRed ? 'text-red-400/85' : 'text-white/65'}`}>
              StandBy · {data.city.name}
              {wakeActive ? ' · Layar tetap menyala' : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Face selector */}
            <div className={`flex items-center gap-1 rounded-full p-1 ${isRed ? 'bg-red-950/60' : 'bg-white/10'}`}>
              {FACE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ standByFace: opt.id })}
                  className={`min-h-[34px] rounded-full px-3 text-xs font-medium transition ${
                    face === opt.id
                      ? isRed
                        ? 'bg-red-600 text-black'
                        : 'bg-white text-slate-900'
                      : isRed
                      ? 'text-red-300/80 hover:text-red-200'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onUpdateSettings({ nightRedMode: !isRed })}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                isRed
                  ? 'bg-red-950 text-red-300 border border-red-800/70'
                  : 'bg-white/10 text-white/85 hover:bg-white/20'
              }`}
              aria-label={isRed ? 'Matikan mode malam merah' : 'Aktifkan mode malam merah'}
              title="Mode Malam Merah"
            >
              <Moon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className={`hidden h-10 w-10 items-center justify-center rounded-full transition sm:flex ${
                isRed
                  ? 'bg-red-950/70 text-red-300 hover:bg-red-900/70'
                  : 'bg-white/10 text-white/85 hover:bg-white/20'
              }`}
              aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
              title="Layar Penuh"
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                isRed
                  ? 'bg-red-950/70 text-red-300 hover:bg-red-900/70'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
              aria-label="Keluar dari Mode StandBy"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Center Clock Face Stage */}
        {face === 'minimal' ? (
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center text-center">
            <p className={`text-lg font-medium sm:text-2xl ${isRed ? 'text-red-400/85' : 'text-white/70'}`}>
              {dateText}
            </p>
            <div className="mt-2 flex items-baseline gap-2 leading-none">
              <span className={`text-[clamp(5.2rem,20vw,15rem)] leading-[0.9] tabular-nums ${fontClass} ${tintClass}`}>
                {parts.hour}:{parts.minute}
              </span>
            </div>
            <div className={`mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm ${isRed ? 'text-red-400/80' : 'text-white/70'}`}>
              {settings.showSeconds && (
                <span className="font-mono tabular-nums">{parts.second} detik</span>
              )}
              <span className="tabular-nums">
                {data.city.name} · {Math.round(data.current.temperature)}° · {info.label}
              </span>
              {cdParts && (
                <span className="font-mono tabular-nums">
                  {countdown.state === 'raining' ? 'Reda' : 'Hujan'} {cdParts.hh}:{cdParts.mm}:{cdParts.ss}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="mx-auto grid w-full max-w-6xl items-center gap-8 md:grid-cols-12 md:gap-10">
            <div className="flex flex-col items-center text-center md:col-span-7 md:items-start md:text-left">
              {face === 'digital' && (
                <>
                  <p className={`text-base font-medium sm:text-xl ${isRed ? 'text-red-400/85' : 'text-white/70'}`}>
                    {dateText}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2 leading-none">
                    <span className={`text-[clamp(4.6rem,14vw,10.5rem)] leading-[0.9] tabular-nums ${fontClass} ${tintClass}`}>
                      {parts.hour}:{parts.minute}
                    </span>
                  </div>
                  <div className={`mt-3 flex items-center gap-3 font-mono text-sm tabular-nums ${isRed ? 'text-red-400/80' : 'text-white/60'}`}>
                    {settings.showSeconds && <span>{parts.second} detik</span>}
                    {!settings.use24Hour && parts.period && <span>{parts.period}</span>}
                  </div>
                </>
              )}

              {face === 'flip' && (
                <div className="flex flex-col items-center md:items-start">
                  <p className={`mb-4 text-base font-medium sm:text-lg ${isRed ? 'text-red-400/85' : 'text-white/70'}`}>
                    {dateText}
                  </p>
                  <div className="flex items-center gap-3 sm:gap-5">
                    {[parts.hour, parts.minute].map((pair, idx) => (
                      <div
                        key={idx}
                        className={`relative flex h-36 w-36 items-center justify-center overflow-hidden rounded-3xl sm:h-48 sm:w-48 ${
                          isRed
                            ? 'border border-red-900/80 bg-[#120303] text-red-500'
                            : 'border border-white/14 bg-[#141923] text-white shadow-2xl'
                        }`}
                      >
                        <span className="font-display text-7xl font-bold tracking-tight tabular-nums sm:text-8xl">
                          {pair}
                        </span>
                        <span
                          className={`pointer-events-none absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 ${
                            isRed ? 'bg-black' : 'bg-black/70'
                          }`}
                          aria-hidden="true"
                        />
                        {idx === 1 && !settings.use24Hour && parts.period && (
                          <span className="absolute bottom-3 right-4 font-mono text-xs opacity-65">
                            {parts.period}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                  {settings.showSeconds && (
                    <p className={`mt-4 font-mono text-sm tabular-nums ${isRed ? 'text-red-400/80' : 'text-white/60'}`}>
                      Detik: {parts.second}
                    </p>
                  )}
                </div>
              )}

              {face === 'analog' && (
                <div className="flex w-full flex-col items-center justify-center">
                  <svg
                    viewBox="0 0 240 240"
                    className="h-64 w-64 sm:h-80 sm:w-80"
                    aria-label={`Jam analog ${parts.hour}:${parts.minute}`}
                  >
                    <circle
                      cx="120"
                      cy="120"
                      r="112"
                      fill={isRed ? '#0d0101' : '#0d1320'}
                      stroke={isRed ? '#7f1d1d' : 'rgba(255,255,255,0.2)'}
                      strokeWidth="3"
                    />
                    {Array.from({ length: 60 }, (_, i) => {
                      const isHour = i % 5 === 0;
                      const rad = (i * 6 * Math.PI) / 180;
                      const r1 = isHour ? 92 : 99;
                      const r2 = 105;
                      return (
                        <line
                          key={i}
                          x1={120 + Math.sin(rad) * r1}
                          y1={120 - Math.cos(rad) * r1}
                          x2={120 + Math.sin(rad) * r2}
                          y2={120 - Math.cos(rad) * r2}
                          stroke={
                            isRed
                              ? isHour
                                ? '#ef4444'
                                : 'rgba(239,68,68,0.4)'
                              : isHour
                              ? '#ffffff'
                              : 'rgba(255,255,255,0.35)'
                          }
                          strokeWidth={isHour ? 3 : 1.2}
                          strokeLinecap="round"
                        />
                      );
                    })}
                    {/* Hour numerals 12, 3, 6, 9 */}
                    <text x="120" y="42" textAnchor="middle" fill={isRed ? '#ef4444' : '#ffffff'} fontSize="18" fontWeight="600">12</text>
                    <text x="198" y="126" textAnchor="middle" fill={isRed ? '#ef4444' : '#ffffff'} fontSize="18" fontWeight="600">3</text>
                    <text x="120" y="208" textAnchor="middle" fill={isRed ? '#ef4444' : '#ffffff'} fontSize="18" fontWeight="600">6</text>
                    <text x="42" y="126" textAnchor="middle" fill={isRed ? '#ef4444' : '#ffffff'} fontSize="18" fontWeight="600">9</text>

                    {/* Hour hand */}
                    <line
                      x1="120"
                      y1="120"
                      x2="120"
                      y2="68"
                      transform={`rotate(${hourAngle} 120 120)`}
                      stroke={isRed ? '#ef4444' : '#ffffff'}
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    {/* Minute hand */}
                    <line
                      x1="120"
                      y1="120"
                      x2="120"
                      y2="46"
                      transform={`rotate(${minuteAngle} 120 120)`}
                      stroke={isRed ? '#ef4444' : '#e2e8f0'}
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    {/* Second hand */}
                    {settings.showSeconds && (
                      <line
                        x1="120"
                        y1="138"
                        x2="120"
                        y2="34"
                        transform={`rotate(${secondAngle} 120 120)`}
                        stroke={isRed ? '#dc2626' : '#38bdf8'}
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    )}
                    <circle cx="120" cy="120" r="5" fill={isRed ? '#ef4444' : '#38bdf8'} />
                  </svg>
                  <p className={`mt-3 text-sm font-medium ${isRed ? 'text-red-400/85' : 'text-white/70'}`}>
                    {dateText}
                  </p>
                </div>
              )}
            </div>

            <div className="md:col-span-5">{WeatherRainPanel}</div>
          </div>
        )}

        {/* Bottom Brightness Dimmer & Hint */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs">
            <Sun className={`h-4 w-4 ${isRed ? 'text-red-400/80' : 'text-white/60'}`} />
            <input
              type="range"
              min={35}
              max={100}
              value={brightness}
              onChange={(e) =>
                onUpdateSettings({ standByBrightness: Number(e.target.value) })
              }
              aria-label="Kecerahan StandBy"
              className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-white/20 accent-white"
            />
            <span className={`font-mono tabular-nums ${isRed ? 'text-red-400/80' : 'text-white/55'}`}>
              {brightness}%
            </span>
          </div>
          <p className={`text-xs ${isRed ? 'text-red-400/60' : 'text-white/40'}`}>
            Tekan ESC atau tombol tutup untuk kembali
          </p>
        </div>
      </div>
    </div>
  );
}
