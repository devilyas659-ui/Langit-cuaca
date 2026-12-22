import { CloudRain, SunMedium, Umbrella } from 'lucide-react';
import type { MinutelyPoint, RainCountdownInfo } from '../types/weather';
import { formatCityTime, splitCountdown } from '../utils/weatherCodes';

interface RainCountdownCardProps {
  countdown: RainCountdownInfo;
  slots: MinutelyPoint[];
  nowEpochMs: number;
  timeZone: string;
  use24Hour: boolean;
  onOpenRainView?: () => void;
  compact?: boolean;
}

export function RainCountdownCard({
  countdown,
  slots,
  nowEpochMs,
  timeZone,
  use24Hour,
  onOpenRainView,
  compact = false,
}: RainCountdownCardProps) {
  const parts = countdown.targetEpochMs
    ? splitCountdown(countdown.targetEpochMs, nowEpochMs)
    : null;

  const isRaining = countdown.state === 'raining';
  const isClear = countdown.state === 'clear-24h';
  const maxMm = Math.max(
    1.2,
    ...slots.map((s) => s.precipitation * 4)
  );

  return (
    <section
      className={`ios-glass flex h-full flex-col justify-between rounded-3xl ${
        compact ? 'p-5' : 'p-6'
      }`}
      aria-label="Hitung mundur waktu hujan"
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-white/75">
            {isRaining ? (
              <CloudRain className="h-4 w-4 text-sky-200" />
            ) : isClear ? (
              <SunMedium className="h-4 w-4 text-amber-200" />
            ) : (
              <Umbrella className="h-4 w-4 text-sky-200" />
            )}
            <span>
              {isRaining
                ? 'Hitung Mundur Hujan Reda'
                : isClear
                ? 'Prakiraan Presipitasi'
                : 'Hitung Mundur Hujan Mulai'}
            </span>
          </div>
          {onOpenRainView && (
            <button
              type="button"
              onClick={onOpenRainView}
              className="min-h-[36px] text-xs font-medium text-sky-100 underline-offset-4 transition hover:text-white hover:underline whitespace-nowrap shrink-0"
            >
              Detail hujan
            </button>
          )}
        </div>

        {/* Main Countdown Numbers or Clear State */}
        <div className="mt-4">
          {parts ? (
            <div className="flex items-baseline gap-1.5 sm:gap-2">
              <div className="flex items-baseline gap-1">
                <span className="font-mono text-4xl font-semibold tracking-tight text-white tabular-nums sm:text-5xl">
                  {parts.hh}
                </span>
                <span className="text-xs font-medium text-white/65">jam</span>
              </div>
              <span className="font-mono text-2xl text-white/45 sm:text-3xl">:</span>
              <div className="flex items-baseline gap-1">
                <span className="font-mono text-4xl font-semibold tracking-tight text-white tabular-nums sm:text-5xl">
                  {parts.mm}
                </span>
                <span className="text-xs font-medium text-white/65">mnt</span>
              </div>
              <span className="font-mono text-2xl text-white/45 sm:text-3xl">:</span>
              <div className="flex items-baseline gap-1">
                <span className="font-mono text-3xl font-medium tracking-tight text-sky-100 tabular-nums sm:text-4xl">
                  {parts.ss}
                </span>
                <span className="text-xs font-medium text-white/65">dtk</span>
              </div>
            </div>
          ) : (
            <p className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {isRaining ? 'Hujan Aktif' : 'Langit Kering'}
            </p>
          )}

          <h2 className="mt-2.5 font-display text-lg font-semibold leading-snug text-white sm:text-xl">
            {countdown.headline}
          </h2>
          <p className="mt-1 text-sm text-white/75">{countdown.subheadline}</p>
        </div>

        {/* Clean unboxed metadata row (no pills) */}
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-white/70">
          <span>{countdown.intensityLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Peluang {countdown.probability}%</span>
          <span aria-hidden="true">·</span>
          <span>{countdown.confidenceLabel}</span>
        </div>
      </div>

      {/* Next 2-hour 15-minute bar timeline (iOS Weather style) */}
      <div className="mt-5 border-t border-white/12 pt-4">
        <div className="flex items-center justify-between text-xs text-white/65">
          <span>Intensitas 3 jam ke depan</span>
          <span className="tabular-nums">
            {countdown.mmPerHr > 0
              ? `Puncak ${countdown.mmPerHr.toFixed(1)} mm/jam`
              : '0,0 mm/jam'}
          </span>
        </div>

        <div className="mt-3 grid h-16 grid-cols-12 items-end gap-1.5">
          {slots.slice(0, 12).map((slot, idx) => {
            const mmHr = slot.precipitation * 4;
            const mmRatio = mmHr / maxMm;
            const probRatio = slot.probability / 100;
            const hasMm = mmHr >= 0.05;
            const barPct = hasMm
              ? Math.max(20, Math.min(100, mmRatio * 100))
              : slot.probability >= 25
              ? Math.max(12, Math.min(48, probRatio * 48))
              : 8;

            return (
              <div
                key={slot.time}
                className="group relative flex h-full flex-col items-center justify-end"
                title={`${formatCityTime(slot.epochMs, timeZone, use24Hour)} · ${mmHr.toFixed(1)} mm/jam · Peluang ${slot.probability}%`}
              >
                <div
                  className={`w-full rounded-t-md transition-all duration-300 ${
                    hasMm
                      ? mmHr >= 7.6
                        ? 'bg-sky-200'
                        : 'bg-sky-300/90'
                      : slot.probability >= 35
                      ? 'bg-white/30'
                      : 'bg-white/15'
                  }`}
                  style={{ height: `${barPct}%` }}
                />
                <span className="sr-only">Slot {idx + 1}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] text-white/60 tabular-nums">
          <span>Skrg</span>
          {slots[4] && <span>{formatCityTime(slots[4].epochMs, timeZone, use24Hour)}</span>}
          {slots[8] && <span>{formatCityTime(slots[8].epochMs, timeZone, use24Hour)}</span>}
          {slots[11] && <span>{formatCityTime(slots[11].epochMs, timeZone, use24Hour)}</span>}
        </div>
      </div>
    </section>
  );
}
