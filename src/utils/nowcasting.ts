import type { MinutelyPoint, WeatherDataset } from '../types/weather';
import {
  formatCityTime,
  getRainIntensityLabel,
  getWeatherInfo,
  getWindDirectionLabel,
  isRainWeatherCode,
} from './weatherCodes';

export type NowcastSeverity = 'cerah' | 'gerimis' | 'sedang' | 'lebat' | 'petir';

export interface NowcastSlot {
  index: number;
  time: string;
  epochMs: number;
  timeLabel: string;
  offsetLabel: string;
  precipitation15m: number; // mm in 15 minutes
  mmPerHr: number;
  probability: number; // %
  weatherCode: number;
  conditionLabel: string;
  intensityLabel: string;
  isWet: boolean;
  isThunderstorm: boolean;
}

export interface CloudDriftInfo {
  fromDeg: number;
  fromLabel: string;
  towardDeg: number;
  towardLabel: string;
  speedKmh: number;
  gustKmh: number;
  summary: string;
}

export interface NowcastSummary {
  severity: NowcastSeverity;
  severityLabel: string;
  headline: string;
  subheadline: string;
  slots: NowcastSlot[];
  totalRain2hMm: number;
  peakMmPerHr: number;
  peakSlot: NowcastSlot | null;
  maxProbability: number;
  firstWetSlot: NowcastSlot | null;
  recoverySlot: NowcastSlot | null;
  currentlyWet: boolean;
  hasThunderstormRisk: boolean;
  cloudDrift: CloudDriftInfo;
  tips: string[];
}

const DIRECTION_FULL: Record<string, string> = {
  U: 'Utara',
  TL: 'Timur Laut',
  T: 'Timur',
  TG: 'Tenggara',
  S: 'Selatan',
  BD: 'Barat Daya',
  B: 'Barat',
  BL: 'Barat Laut',
};

function expandDirection(short: string): string {
  return DIRECTION_FULL[short] ?? short;
}

function formatOffsetLabel(index: number): string {
  const mins = index * 15;
  if (mins === 0) return 'Skrg';
  if (mins === 60) return '+1 jam';
  if (mins === 120) return '+2 jam';
  if (mins > 60) return `+1j ${mins - 60}m`;
  return `+${mins} mnt`;
}

function isThunderCode(code: number): boolean {
  return code === 95 || code === 96 || code === 99;
}

function isWetSlot(slot: MinutelyPoint): boolean {
  return (
    slot.precipitation >= 0.08 ||
    slot.rain >= 0.08 ||
    isRainWeatherCode(slot.weatherCode)
  );
}

/**
 * Builds an accurate 0–2 hour short-term nowcasting summary using
 * 9 consecutive 15-minute Open-Meteo slots (+0m .. +120m) plus live wind vectors.
 */
export function buildNowcast0to2h(
  data: WeatherDataset,
  nowEpochMs: number,
  use24Hour = true
): NowcastSummary {
  const tz = data.timezone;
  const startWindow = nowEpochMs - 15 * 60 * 1000;
  const rawSlots = data.minutely
    .filter((p) => p.epochMs >= startWindow)
    .slice(0, 9);

  const slots: NowcastSlot[] = rawSlots.map((p, index) => {
    const mmPerHr = Number((Math.max(0, p.precipitation) * 4).toFixed(2));
    const info = getWeatherInfo(p.weatherCode);
    const wet = isWetSlot(p);
    const thunder = isThunderCode(p.weatherCode);
    const intensityLabel = wet
      ? getRainIntensityLabel(Math.max(mmPerHr, 0.2))
      : p.probability >= 45
      ? 'Potensi'
      : 'Kering';

    return {
      index,
      time: p.time,
      epochMs: p.epochMs,
      timeLabel: formatCityTime(p.epochMs, tz, use24Hour),
      offsetLabel: formatOffsetLabel(index),
      precipitation15m: Math.max(0, p.precipitation),
      mmPerHr,
      probability: Math.round(p.probability),
      weatherCode: p.weatherCode,
      conditionLabel: info.label,
      intensityLabel,
      isWet: wet,
      isThunderstorm: thunder,
    };
  });

  // Sum first 8 intervals (8 × 15 min = 2 hours exact)
  const totalRain2hMm = Number(
    slots
      .slice(0, 8)
      .reduce((acc, s) => acc + s.precipitation15m, 0)
      .toFixed(1)
  );

  let peakSlot: NowcastSlot | null = null;
  for (const s of slots) {
    if (!peakSlot || s.mmPerHr > peakSlot.mmPerHr || (s.mmPerHr === peakSlot.mmPerHr && s.probability > peakSlot.probability)) {
      peakSlot = s;
    }
  }
  const peakMmPerHr = Number((peakSlot?.mmPerHr ?? 0).toFixed(1));
  const maxProbability = slots.reduce((m, s) => Math.max(m, s.probability), 0);

  const currentWet =
    data.current.precipitation >= 0.08 ||
    data.current.rain >= 0.08 ||
    isRainWeatherCode(data.current.weatherCode) ||
    Boolean(slots[0]?.isWet);

  const hasThunderstormRisk =
    isThunderCode(data.current.weatherCode) ||
    slots.some((s) => s.isThunderstorm);

  const firstWetSlot = slots.find((s, i) => i > 0 && s.isWet) ?? (slots[0]?.isWet ? slots[0] : null);
  const recoverySlot = currentWet
    ? slots.find((s, i) => i > 0 && !s.isWet && s.probability < 55) ?? null
    : null;

  // Determine overall severity label (always paired with text, never color-only)
  let severity: NowcastSeverity = 'cerah';
  let severityLabel = 'Kondusif';
  if (hasThunderstormRisk) {
    severity = 'petir';
    severityLabel = 'Waspada Petir';
  } else if (peakMmPerHr >= 7.6) {
    severity = 'lebat';
    severityLabel = 'Hujan Lebat';
  } else if (peakMmPerHr >= 2.8) {
    severity = 'sedang';
    severityLabel = 'Hujan Sedang';
  } else if (peakMmPerHr >= 0.1 || currentWet || maxProbability >= 60) {
    severity = 'gerimis';
    severityLabel = 'Gerimis / Ringan';
  }

  // Headline & subheadline tailored to actual timing inside 0–2 hours
  let headline = 'Relatif kering dalam 2 jam ke depan';
  let subheadline =
    maxProbability >= 30
      ? `Peluang hujan rendah hingga ${maxProbability}%, aktivitas luar ruangan cukup aman.`
      : 'Tidak ada sel hujan signifikan terdeteksi pada jendela 0–2 jam.';

  if (currentWet) {
    if (recoverySlot) {
      headline = `Hujan aktif, berangsur reda ${recoverySlot.timeLabel}`;
      subheadline = `Intensitas puncak sekitar ${Math.max(peakMmPerHr, data.current.precipitation).toFixed(1)} mm/jam (${severityLabel.toLowerCase()}).`;
    } else {
      headline = hasThunderstormRisk
        ? 'Hujan disertai petir aktif berlangsung'
        : 'Hujan berlanjut hingga 2 jam ke depan';
      subheadline = `Akumulasi diperkirakan ${totalRain2hMm.toFixed(1)} mm dalam 2 jam dengan peluang ${maxProbability}%.`;
    }
  } else if (firstWetSlot) {
    headline = hasThunderstormRisk && firstWetSlot.isThunderstorm
      ? `Potensi badai petir sekitar ${firstWetSlot.timeLabel}`
      : `Hujan mulai mendekat sekitar ${firstWetSlot.timeLabel}`;
    subheadline = `${firstWetSlot.offsetLabel} · puncak ${peakMmPerHr.toFixed(1)} mm/jam · peluang hingga ${maxProbability}%.`;
  } else if (maxProbability >= 55) {
    const highProbSlot = slots.find((s) => s.probability >= 55) ?? slots[0];
    headline = `Potensi hujan meningkat pukul ${highProbSlot?.timeLabel ?? '--:--'}`;
    subheadline = `Peluang mencapai ${maxProbability}% — pantau pergerakan awan di radar langsung.`;
  }

  // Cloud drift vector (opposite of surface wind bearing)
  const fromDeg = ((data.current.windDirection % 360) + 360) % 360;
  const towardDeg = (fromDeg + 180) % 360;
  const fromShort = getWindDirectionLabel(fromDeg);
  const towardShort = getWindDirectionLabel(towardDeg);
  const speedKmh = Math.round(data.current.windSpeed);
  const gustKmh = Math.round(data.current.windGusts);

  const cloudDrift: CloudDriftInfo = {
    fromDeg,
    fromLabel: expandDirection(fromShort),
    towardDeg,
    towardLabel: expandDirection(towardShort),
    speedKmh,
    gustKmh,
    summary:
      speedKmh <= 2
        ? 'Angin sangat tenang, awan bergerak lambat'
        : `Bergerak ke arah ${expandDirection(towardShort)} (~${speedKmh} km/j)`,
  };

  // Actionable short-term guidance derived from real measurements
  const tips: string[] = [];
  if (hasThunderstormRisk) {
    tips.push('Hindari berteduh di bawah pohon besar, baliho, atau area terbuka saat terdengar guntur.');
  }
  if (severity === 'lebat' || peakMmPerHr >= 7.6) {
    tips.push('Waspada jarak pandang menurun dan genangan di jalur rendah selama 2 jam ke depan.');
  } else if (currentWet || firstWetSlot || maxProbability >= 55) {
    tips.push('Siapkan jas hujan atau payung dan amankan jemuran sebelum hujan tiba.');
  } else {
    tips.push('Kondisi cukup bersahabat untuk berkendara maupun aktivitas luar ruang 2 jam ke depan.');
  }

  if (gustKmh >= 35) {
    tips.push(`Hembusan angin cukup kencang (${gustKmh} km/j) — hati-hati bagi pengendara roda dua.`);
  }
  if (data.current.visibility < 5000) {
    tips.push(`Jarak pandang terbatas sekitar ${(data.current.visibility / 1000).toFixed(1)} km, nyalakan lampu kendaraan.`);
  } else if (speedKmh <= 3 && maxProbability >= 45) {
    tips.push('Angin permukaan lambat; hujan yang turun cenderung bertahan lebih lama di satu area.');
  }

  return {
    severity,
    severityLabel,
    headline,
    subheadline,
    slots,
    totalRain2hMm,
    peakMmPerHr,
    peakSlot,
    maxProbability,
    firstWetSlot,
    recoverySlot,
    currentlyWet: currentWet,
    hasThunderstormRisk,
    cloudDrift,
    tips: tips.slice(0, 3),
  };
}
