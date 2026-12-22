import type { SkyTheme } from '../types/weather';

export interface WeatherCodeInfo {
  label: string;
  shortLabel: string;
  kind:
    | 'clear'
    | 'partly-cloudy'
    | 'cloudy'
    | 'fog'
    | 'drizzle'
    | 'rain'
    | 'heavy-rain'
    | 'thunderstorm'
    | 'snow';
  isRain: boolean;
}

export function getWeatherInfo(code: number): WeatherCodeInfo {
  switch (code) {
    case 0:
      return { label: 'Cerah', shortLabel: 'Cerah', kind: 'clear', isRain: false };
    case 1:
      return {
        label: 'Sebagian Besar Cerah',
        shortLabel: 'Cerah',
        kind: 'clear',
        isRain: false,
      };
    case 2:
      return {
        label: 'Berawan Sebagian',
        shortLabel: 'Berawan',
        kind: 'partly-cloudy',
        isRain: false,
      };
    case 3:
      return {
        label: 'Mendung',
        shortLabel: 'Mendung',
        kind: 'cloudy',
        isRain: false,
      };
    case 45:
    case 48:
      return { label: 'Berkabut', shortLabel: 'Kabut', kind: 'fog', isRain: false };
    case 51:
      return {
        label: 'Gerimis Ringan',
        shortLabel: 'Gerimis',
        kind: 'drizzle',
        isRain: true,
      };
    case 53:
      return {
        label: 'Gerimis Sedang',
        shortLabel: 'Gerimis',
        kind: 'drizzle',
        isRain: true,
      };
    case 55:
    case 56:
    case 57:
      return {
        label: 'Gerimis Lebat',
        shortLabel: 'Gerimis',
        kind: 'drizzle',
        isRain: true,
      };
    case 61:
      return {
        label: 'Hujan Ringan',
        shortLabel: 'Hujan',
        kind: 'rain',
        isRain: true,
      };
    case 63:
      return {
        label: 'Hujan Sedang',
        shortLabel: 'Hujan',
        kind: 'rain',
        isRain: true,
      };
    case 65:
    case 66:
    case 67:
      return {
        label: 'Hujan Lebat',
        shortLabel: 'Lebat',
        kind: 'heavy-rain',
        isRain: true,
      };
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return { label: 'Salju', shortLabel: 'Salju', kind: 'snow', isRain: false };
    case 80:
      return {
        label: 'Hujan Lokal Ringan',
        shortLabel: 'Hujan',
        kind: 'rain',
        isRain: true,
      };
    case 81:
      return {
        label: 'Hujan Deras Lokal',
        shortLabel: 'Hujan',
        kind: 'rain',
        isRain: true,
      };
    case 82:
      return {
        label: 'Hujan Sangat Lebat',
        shortLabel: 'Lebat',
        kind: 'heavy-rain',
        isRain: true,
      };
    case 95:
      return {
        label: 'Badai Petir',
        shortLabel: 'Petir',
        kind: 'thunderstorm',
        isRain: true,
      };
    case 96:
    case 99:
      return {
        label: 'Badai Petir & Hujan Es',
        shortLabel: 'Badai',
        kind: 'thunderstorm',
        isRain: true,
      };
    default:
      return {
        label: 'Berawan',
        shortLabel: 'Berawan',
        kind: 'cloudy',
        isRain: false,
      };
  }
}

export function isRainWeatherCode(code: number): boolean {
  return getWeatherInfo(code).isRain;
}

export function getRainIntensityLabel(mmPerHr: number): string {
  if (mmPerHr <= 0.1) return 'Berpotensi';
  if (mmPerHr < 1.0) return 'Gerimis';
  if (mmPerHr < 2.8) return 'Ringan';
  if (mmPerHr < 7.6) return 'Sedang';
  if (mmPerHr < 20) return 'Lebat';
  return 'Sangat Lebat';
}

export function resolveSkyTheme(
  weatherCode: number,
  isDay: boolean,
  currentHourInCity: number
): SkyTheme {
  const info = getWeatherInfo(weatherCode);
  if (info.kind === 'thunderstorm') return 'thunderstorm';
  if (info.kind === 'drizzle' || info.kind === 'rain' || info.kind === 'heavy-rain') {
    return isDay ? 'rain-day' : 'rain-night';
  }
  if ((currentHourInCity === 17 || currentHourInCity === 18) && info.kind !== 'cloudy') {
    return 'dusk';
  }
  if (info.kind === 'cloudy' || info.kind === 'fog') {
    return isDay ? 'cloudy-day' : 'cloudy-night';
  }
  if (info.kind === 'partly-cloudy') {
    return isDay ? 'partly-cloudy-day' : 'partly-cloudy-night';
  }
  return isDay ? 'clear-day' : 'clear-night';
}

export function getUvCategory(uv: number): { label: string; advice: string } {
  if (uv < 3) return { label: 'Rendah', advice: 'Aman beraktivitas di luar ruangan.' };
  if (uv < 6) return { label: 'Sedang', advice: 'Gunakan kacamata hitam dan tabir surya.' };
  if (uv < 8) return { label: 'Tinggi', advice: 'Kurangi paparan langsung pukul 11.00–15.00.' };
  if (uv < 11) return { label: 'Sangat Tinggi', advice: 'Wajib pelindung kulit & cari tempat teduh.' };
  return { label: 'Ekstrem', advice: 'Hindari sinar matahari langsung sebisa mungkin.' };
}

export function getAqiCategory(aqi: number): {
  label: string;
  advice: string;
  percent: number;
} {
  const percent = Math.min(100, Math.max(0, (aqi / 200) * 100));
  if (aqi <= 50) return { label: 'Baik', advice: 'Udara bersih, nyaman untuk olahraga luar ruang.', percent };
  if (aqi <= 100) return { label: 'Sedang', advice: 'Kualitas udara cukup baik untuk sebagian besar orang.', percent };
  if (aqi <= 150) return { label: 'Sensitif', advice: 'Kelompok sensitif sebaiknya kurangi aktivitas berat di luar.', percent };
  if (aqi <= 200) return { label: 'Tidak Sehat', advice: 'Gunakan masker saat beraktivitas di luar ruangan.', percent };
  return { label: 'Sangat Buruk', advice: 'Batasi keluar rumah dan tutup ventilasi.', percent };
}

export function getWindDirectionLabel(deg: number): string {
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

export function formatCityTime(
  epochMs: number,
  timeZone: string,
  use24Hour = true,
  includeSeconds = false
): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: includeSeconds ? '2-digit' : undefined,
      hour12: !use24Hour,
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: !use24Hour,
    });
  }
}

export function formatCityDate(epochMs: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }
}

export function formatDayShort(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(d);
}

export function getCityHour24(epochMs: number, timeZone: string): number {
  try {
    const str = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      hour12: false,
    }).format(new Date(epochMs));
    const n = parseInt(str, 10);
    return Number.isNaN(n) ? 12 : n % 24;
  } catch {
    return new Date(epochMs).getHours();
  }
}

export function formatClockParts(
  epochMs: number,
  timeZone: string,
  use24Hour: boolean
): { hour: string; minute: string; second: string; period: string } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: !use24Hour,
    }).formatToParts(new Date(epochMs));
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    let h = get('hour');
    if (use24Hour && h === '24') h = '00';
    return {
      hour: h.padStart(2, '0'),
      minute: get('minute').padStart(2, '0'),
      second: get('second').padStart(2, '0'),
      period: get('dayPeriod').toUpperCase(),
    };
  } catch {
    const d = new Date(epochMs);
    let hours = d.getHours();
    let period = '';
    if (!use24Hour) {
      period = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
    }
    return {
      hour: String(hours).padStart(2, '0'),
      minute: String(d.getMinutes()).padStart(2, '0'),
      second: String(d.getSeconds()).padStart(2, '0'),
      period,
    };
  }
}

export function splitCountdown(targetEpochMs: number, nowEpochMs: number) {
  const diffSec = Math.max(0, Math.floor((targetEpochMs - nowEpochMs) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return {
    diffSec,
    hours,
    minutes,
    seconds,
    hh: String(hours).padStart(2, '0'),
    mm: String(minutes).padStart(2, '0'),
    ss: String(seconds).padStart(2, '0'),
  };
}
