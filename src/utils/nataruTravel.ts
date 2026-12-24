import type {
  DailyPoint,
  HourlyPoint,
  TravelMode,
  TravelRiskLevel,
  WeatherDataset,
} from '../types/weather';

export const CHRISTMAS_2026_MS = Date.parse('2026-12-25T00:00:00+07:00');
export const NEW_YEAR_EVE_2026_MS = Date.parse('2026-12-31T20:00:00+07:00');
export const NEW_YEAR_2027_MS = Date.parse('2027-01-01T00:00:00+07:00');

export interface TravelModeOption {
  id: TravelMode;
  label: string;
  shortLabel: string;
  summary: string;
}

export const TRAVEL_MODES: TravelModeOption[] = [
  {
    id: 'mobil',
    label: 'Mobil & Tol',
    shortLabel: 'Mobil',
    summary: 'Pantau genangan, jarak pandang, dan risiko aquaplaning di ruas tol.',
  },
  {
    id: 'motor',
    label: 'Motor',
    shortLabel: 'Motor',
    summary: 'Lebih sensitif terhadap hujan, jalan licin, petir, dan angin samping.',
  },
  {
    id: 'kereta',
    label: 'Kereta & Bus',
    shortLabel: 'Kereta/Bus',
    summary: 'Waspada keterlambatan saat hujan lebat dan banjir lintasan.',
  },
  {
    id: 'pesawat',
    label: 'Pesawat',
    shortLabel: 'Pesawat',
    summary: 'Pantau awan badai petir, hembusan angin, dan jarak pandang bandara.',
  },
  {
    id: 'kapal',
    label: 'Kapal & Ferry',
    shortLabel: 'Kapal',
    summary: 'Waspada angin kencang dan gelombang tinggi di selat penyeberangan.',
  },
];

export interface TravelRiskAssessment {
  level: TravelRiskLevel;
  label: string;
  headline: string;
  advice: string;
  textClass: string;
  surfaceClass: string;
  borderClass: string;
  reasons: string[];
}

export interface RiskMeta {
  label: string;
  textClass: string;
  surfaceClass: string;
  borderClass: string;
}

export const RISK_META: Record<TravelRiskLevel, RiskMeta> = {
  aman: {
    label: 'Aman & Kondusif',
    textClass: 'text-emerald-200',
    surfaceClass: 'bg-emerald-500/14',
    borderClass: 'border-emerald-300/30',
  },
  waspada: {
    label: 'Waspada',
    textClass: 'text-amber-200',
    surfaceClass: 'bg-amber-500/14',
    borderClass: 'border-amber-300/30',
  },
  siaga: {
    label: 'Siaga Tinggi',
    textClass: 'text-orange-200',
    surfaceClass: 'bg-orange-500/16',
    borderClass: 'border-orange-300/35',
  },
  ekstrem: {
    label: 'Tunda Bila Bisa',
    textClass: 'text-rose-200',
    surfaceClass: 'bg-rose-500/16',
    borderClass: 'border-rose-300/35',
  },
};

function isThunderstormCode(code: number): boolean {
  return code === 95 || code === 96 || code === 99;
}

function isHeavyRainCode(code: number): boolean {
  return code === 65 || code === 82 || code === 67;
}

function isRainCode(code: number): boolean {
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || isThunderstormCode(code);
}

/**
 * Compute realistic Nataru travel hazard level from real Open-Meteo daily forecast data.
 */
export function assessDailyTravelRisk(
  day: DailyPoint,
  mode: TravelMode,
  visibilityMeters?: number
): TravelRiskAssessment {
  let score = 0;
  const reasons: string[] = [];

  const thunder = isThunderstormCode(day.weatherCode);
  const heavyRain = isHeavyRainCode(day.weatherCode);
  const rain = isRainCode(day.weatherCode);

  if (thunder) {
    score += mode === 'motor' || mode === 'pesawat' || mode === 'kapal' ? 4 : 3;
    reasons.push('Potensi badai petir');
  } else if (heavyRain || day.precipitationSum >= 20) {
    score += mode === 'motor' || mode === 'kapal' ? 3 : 2;
    reasons.push(`Hujan lebat (${Math.round(day.precipitationSum)} mm)`);
  } else if (day.precipitationSum >= 8 || day.precipitationProbabilityMax >= 65) {
    score += mode === 'motor' ? 2 : 1;
    reasons.push(`Peluang hujan tinggi (${Math.round(day.precipitationProbabilityMax)}%)`);
  } else if (rain || day.precipitationProbabilityMax >= 40) {
    if (mode === 'motor') score += 1;
    reasons.push(`Potensi hujan ringan (${Math.round(day.precipitationProbabilityMax)}%)`);
  }

  if (day.windSpeedMax >= 45) {
    score += mode === 'kapal' || mode === 'motor' || mode === 'pesawat' ? 3 : 2;
    reasons.push(`Angin kencang (${Math.round(day.windSpeedMax)} km/j)`);
  } else if (day.windSpeedMax >= 30) {
    score += mode === 'kapal' || mode === 'motor' ? 2 : 1;
    reasons.push(`Hembusan angin cukup kuat (${Math.round(day.windSpeedMax)} km/j)`);
  } else if (day.windSpeedMax >= 22 && mode === 'kapal') {
    score += 1;
    reasons.push(`Angin laut perlu dipantau (${Math.round(day.windSpeedMax)} km/j)`);
  }

  if (typeof visibilityMeters === 'number' && visibilityMeters < 4000) {
    score += mode === 'pesawat' || mode === 'mobil' || mode === 'motor' ? 2 : 1;
    reasons.push(`Jarak pandang terbatas (${(visibilityMeters / 1000).toFixed(1)} km)`);
  }

  let level: TravelRiskLevel = 'aman';
  if (score >= 5) level = 'ekstrem';
  else if (score >= 3) level = 'siaga';
  else if (score >= 1) level = 'waspada';

  const meta = RISK_META[level];
  const headlineMap: Record<TravelRiskLevel, string> = {
    aman: 'Cuaca cukup bersahabat untuk perjalanan',
    waspada: 'Perlu ekstra hati-hati selama di perjalanan',
    siaga: 'Risiko cuaca signifikan — atur ulang jam berangkat',
    ekstrem: 'Cuaca kurang aman — pertimbangkan menunda keberangkatan',
  };

  const adviceByMode: Record<TravelMode, Record<TravelRiskLevel, string>> = {
    mobil: {
      aman: 'Tetap jaga kecepatan, istirahat setiap 4 jam, dan cek saldo e-Toll sebelum masuk tol.',
      waspada: 'Nyalakan lampu utama saat hujan, jaga jarak aman ekstra, dan hindari rem mendadak.',
      siaga: 'Waspada aquaplaning & genangan di jalur lambat. Pantau radar hujan sebelum melaju.',
      ekstrem: 'Hindari perjalanan malam atau ruas rawan banjir/longsor sampai badai mereda.',
    },
    motor: {
      aman: 'Gunakan helm SNI, jaket pelindung, dan simpan jas hujan di bagasi untuk antisipasi.',
      waspada: 'Kurangi kecepatan di jalan basah dan hindari marka jalan atau besi penutup drainase.',
      siaga: 'Kenakan jas hujan setelan (bukan ponco) dan hindari berteduh di bawah pohon saat petir.',
      ekstrem: 'Sangat disarankan menunda riding atau beralih ke transportasi umum tertutup.',
    },
    kereta: {
      aman: 'Datang lebih awal ke stasiun/terminal karena arus liburan Nataru cenderung padat.',
      waspada: 'Siapkan waktu cadangan 30–45 menit menuju stasiun akibat risiko macet saat hujan.',
      siaga: 'Pantau pengumuman operator secara berkala untuk potensi penyesuaian jadwal.',
      ekstrem: 'Cek ulang status keberangkatan resmi dan siapkan perlengkapan darurat di tas.',
    },
    pesawat: {
      aman: 'Kondisi atmosfer relatif stabil. Tiba minimal 2 jam lebih awal untuk kepadatan Nataru.',
      waspada: 'Ada peluang turbulensi ringan atau antrean lepas landas. Pantau papan jadwal.',
      siaga: 'Waspada potensi penundaan akibat cuaca buruk di area bandara atau jalur penerbangan.',
      ekstrem: 'Potensi delay tinggi atau pengalihan rute. Pastikan notifikasi maskapai aktif.',
    },
    kapal: {
      aman: 'Tetap patuhi arahan kru dan siapkan obat anti-mabuk laut serta jaket tipis.',
      waspada: 'Perhatikan informasi tinggi gelombang pelabuhan sebelum menyeberang.',
      siaga: 'Ada risiko penundaan buka-tutup dermaga saat angin kencang & hujan deras.',
      ekstrem: 'Berisiko tinggi penundaan pelayaran. Pantau info resmi ASDP & BMKG maritim.',
    },
  };

  return {
    level,
    label: meta.label,
    headline: headlineMap[level],
    advice: adviceByMode[mode][level],
    textClass: meta.textClass,
    surfaceClass: meta.surfaceClass,
    borderClass: meta.borderClass,
    reasons: reasons.length > 0 ? reasons : ['Tidak ada peringatan cuaca berat terdeteksi'],
  };
}

/**
 * Assess current real-time travel risk using current weather + today's daily forecast.
 */
export function assessCurrentTravelRisk(
  data: WeatherDataset,
  mode: TravelMode
): TravelRiskAssessment {
  const today = data.daily[0];
  if (!today) {
    const meta = RISK_META.aman;
    return {
      level: 'aman',
      label: meta.label,
      headline: 'Data harian belum tersedia',
      advice: 'Tetap pantau radar hujan sebelum berangkat.',
      textClass: meta.textClass,
      surfaceClass: meta.surfaceClass,
      borderClass: meta.borderClass,
      reasons: ['Memuat prakiraan perjalanan'],
    };
  }
  const mergedDay: DailyPoint = {
    ...today,
    weatherCode:
      isThunderstormCode(data.current.weatherCode) || isHeavyRainCode(data.current.weatherCode)
        ? data.current.weatherCode
        : today.weatherCode,
    windSpeedMax: Math.max(today.windSpeedMax, data.current.windGusts * 0.85, data.current.windSpeed),
  };
  return assessDailyTravelRisk(mergedDay, mode, data.current.visibility);
}

export interface BestWindowResult {
  startEpochMs: number;
  endEpochMs: number;
  avgRainProb: number;
  maxWind: number;
  avgTemp: number;
  verdict: string;
}

/**
 * Find the safest, driest 3-hour departure window in the next 36 hours from real hourly data.
 */
export function findBestDepartureWindow(
  hourly: HourlyPoint[],
  nowEpochMs: number
): BestWindowResult | null {
  const future = hourly.filter(
    (h) => h.epochMs >= nowEpochMs && h.epochMs <= nowEpochMs + 36 * 3600 * 1000
  );
  if (future.length < 3) return null;

  let bestIdx = 0;
  let bestScore = Infinity;

  for (let i = 0; i <= future.length - 3; i++) {
    const slice = future.slice(i, i + 3);
    const rainProb = slice.reduce((s, h) => s + h.precipitationProbability, 0) / 3;
    const rainMm = slice.reduce((s, h) => s + h.precipitation, 0);
    const wind = Math.max(...slice.map((h) => h.windSpeed));
    const thunderPenalty = slice.some((h) => isThunderstormCode(h.weatherCode)) ? 100 : 0;
    const score = rainProb * 1.4 + rainMm * 18 + wind * 0.8 + thunderPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  const chosen = future.slice(bestIdx, bestIdx + 3);
  const avgRainProb = Math.round(
    chosen.reduce((s, h) => s + h.precipitationProbability, 0) / 3
  );
  const maxWind = Math.round(Math.max(...chosen.map((h) => h.windSpeed)));
  const avgTemp = Math.round(chosen.reduce((s, h) => s + h.temperature, 0) / 3);

  const verdict =
    avgRainProb <= 20
      ? 'Paling cerah & kering untuk berangkat'
      : avgRainProb <= 45
      ? 'Relatif lebih tenang dibanding jam lainnya'
      : 'Peluang hujan terendah — tetap sedia perlengkapan hujan';

  return {
    startEpochMs: chosen[0].epochMs,
    endEpochMs: chosen[2].epochMs + 3600 * 1000,
    avgRainProb,
    maxWind,
    avgTemp,
    verdict,
  };
}

/**
 * Label Nataru & New Year milestone dates (2026–2027) for the daily calendar.
 */
export function getNataruDateTag(dateIso: string): string | null {
  switch (dateIso) {
    case '2026-12-23':
      return 'Arus Awal';
    case '2026-12-24':
      return 'Malam Natal';
    case '2026-12-25':
      return 'Hari Natal';
    case '2026-12-26':
    case '2026-12-27':
    case '2026-12-28':
      return 'Libur Nataru';
    case '2026-12-29':
    case '2026-12-30':
      return 'Menuju Thn Baru';
    case '2026-12-31':
      return 'Malam Thn Baru';
    case '2027-01-01':
      return 'Tahun Baru 2027';
    case '2027-01-02':
    case '2027-01-03':
      return 'Arus Balik';
    default:
      return null;
  }
}

export interface EmergencyContact {
  label: string;
  number: string;
  note: string;
}

export const INDONESIA_EMERGENCY_CONTACTS: EmergencyContact[] = [
  { label: 'Darurat Nasional', number: '112', note: 'Gratis 24 jam bebas pulsa' },
  { label: 'Info Jalan Tol (Jasa Marga)', number: '14080', note: 'Kondisi tol & derek resmi' },
  { label: 'Polisi (Polri)', number: '110', note: 'Kecelakaan & keamanan jalan' },
  { label: 'Ambulans / Kemenkes', number: '119', note: 'Darurat medis & P3K' },
  { label: 'Basarnas (SAR)', number: '115', note: 'Evakuasi banjir, laut & gunung' },
  { label: 'Pemadam Kebakaran', number: '113', note: 'Kebakaran & pohon tumbang' },
];

export interface TravelChecklistItem {
  id: string;
  label: string;
  modes: TravelMode[] | 'all';
}

export const DEFAULT_TRAVEL_CHECKLIST: TravelChecklistItem[] = [
  { id: 'obat', label: 'Kotak P3K & obat pribadi (anti-mabuk, demam)', modes: 'all' },
  { id: 'powerbank', label: 'Powerbank penuh & kabel charger cadangan', modes: 'all' },
  { id: 'air', label: 'Air minum & camilan tahan lama untuk macet', modes: 'all' },
  { id: 'dokumen', label: 'KTP, SIM/tiket digital & kontak darurat keluarga', modes: 'all' },
  { id: 'hujan_umum', label: 'Payung / jaket tahan air untuk antisipasi hujan', modes: 'all' },
  { id: 'mobil_cek', label: 'Cek rem, tekanan ban, wiper & air radiator', modes: ['mobil'] },
  { id: 'etoll', label: 'Saldo e-Toll / e-Money lebih dari cukup', modes: ['mobil'] },
  { id: 'segitiga', label: 'Dongkrak, senter & segitiga pengaman di bagasi', modes: ['mobil'] },
  { id: 'jas_hujan', label: 'Jas hujan setelan (bukan ponco) & sandal ganti', modes: ['motor'] },
  { id: 'motor_cek', label: 'Cek lampu depan/rem, rantai & kembang ban motor', modes: ['motor'] },
  { id: 'kantong_hp', label: 'Kantong anti-air untuk HP & dompet', modes: ['motor', 'kapal'] },
  { id: 'tiket_awal', label: 'Check-in lebih awal & aktifkan notifikasi jadwal', modes: ['kereta', 'pesawat'] },
  { id: 'jaket_dingin', label: 'Jaket hangat & kaos kaki untuk kabin / malam', modes: ['kereta', 'pesawat', 'kapal'] },
];

export interface NataruCorridor {
  id: string;
  label: string;
  fromId: string;
  toId: string;
}

export const POPULAR_NATARU_CORRIDORS: NataruCorridor[] = [
  { id: 'jkt-bdg', label: 'Jakarta → Bandung', fromId: 'jakarta', toId: 'bandung' },
  { id: 'jkt-yog', label: 'Jakarta → Yogyakarta', fromId: 'jakarta', toId: 'yogyakarta' },
  { id: 'jkt-sub', label: 'Jakarta → Surabaya', fromId: 'jakarta', toId: 'surabaya' },
  { id: 'sub-dps', label: 'Surabaya → Denpasar', fromId: 'surabaya', toId: 'denpasar' },
  { id: 'bdg-yog', label: 'Bandung → Yogyakarta', fromId: 'bandung', toId: 'yogyakarta' },
];

export function formatCountdownParts(targetMs: number, nowMs: number) {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return {
    diffSec,
    done: diffSec === 0,
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}
