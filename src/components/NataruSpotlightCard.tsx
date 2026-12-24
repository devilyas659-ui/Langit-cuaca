import { AlertTriangle, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import type { TravelMode, WeatherDataset } from '../types/weather';
import {
  assessCurrentTravelRisk,
  CHRISTMAS_2026_MS,
  formatCountdownParts,
  NEW_YEAR_2027_MS,
} from '../utils/nataruTravel';

interface NataruSpotlightCardProps {
  data: WeatherDataset;
  nowEpochMs: number;
  travelMode: TravelMode;
  onOpenNataruView: () => void;
}

export function NataruSpotlightCard({
  data,
  nowEpochMs,
  travelMode,
  onOpenNataruView,
}: NataruSpotlightCardProps) {
  const risk = assessCurrentTravelRisk(data, travelMode);
  const nyCountdown = formatCountdownParts(NEW_YEAR_2027_MS, nowEpochMs);
  const xmasCountdown = formatCountdownParts(CHRISTMAS_2026_MS, nowEpochMs);

  const RiskIcon = risk.level === 'aman' ? ShieldCheck : AlertTriangle;

  return (
    <button
      type="button"
      onClick={onOpenNataruView}
      className={`group relative w-full overflow-hidden rounded-3xl border p-5 text-left transition hover:bg-white/14 sm:px-6 ${risk.borderClass} ${risk.surfaceClass} backdrop-blur-2xl`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10">
            <RiskIcon className={`h-5 w-5 ${risk.textClass}`} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/70">
              Waspada Perjalanan Nataru · {data.city.name}
            </p>
            <p className={`mt-0.5 font-display text-base font-semibold sm:text-lg ${risk.textClass}`}>
              {risk.label} — {risk.headline}
            </p>
            <p className="mt-1 text-xs text-white/75 tabular-nums">
              {!xmasCountdown.done && (
                <>
                  Natal {xmasCountdown.days}h {xmasCountdown.hours}j
                  <span className="mx-2 text-white/35">·</span>
                </>
              )}
              {nyCountdown.done ? (
                <span className="inline-flex items-center gap-1 text-amber-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Selamat Tahun Baru 2027!
                </span>
              ) : (
                <>
                  Tahun Baru 2027: {nyCountdown.days}h {nyCountdown.hours}j {nyCountdown.minutes}m {nyCountdown.seconds}d
                </>
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0">
          <span>Buka panduan & rute</span>
          <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}
