import type {
  AirQualityData,
  CityLocation,
  HourlyPoint,
  MinutelyPoint,
  RadarManifest,
  RainCountdownInfo,
  RainWindow,
  WeatherDataset,
} from '../types/weather';
import {
  formatCityTime,
  formatDayShort,
  getRainIntensityLabel,
  isRainWeatherCode,
} from '../utils/weatherCodes';

export const PRESET_CITIES: CityLocation[] = [
  {
    id: 'jakarta',
    name: 'Jakarta',
    region: 'DKI Jakarta',
    country: 'Indonesia',
    latitude: -6.2088,
    longitude: 106.8456,
    timezone: 'Asia/Jakarta',
  },
  {
    id: 'bandung',
    name: 'Bandung',
    region: 'Jawa Barat',
    country: 'Indonesia',
    latitude: -6.9175,
    longitude: 107.6191,
    timezone: 'Asia/Jakarta',
  },
  {
    id: 'surabaya',
    name: 'Surabaya',
    region: 'Jawa Timur',
    country: 'Indonesia',
    latitude: -7.2575,
    longitude: 112.7521,
    timezone: 'Asia/Jakarta',
  },
  {
    id: 'denpasar',
    name: 'Denpasar',
    region: 'Bali',
    country: 'Indonesia',
    latitude: -8.6705,
    longitude: 115.2126,
    timezone: 'Asia/Makassar',
  },
  {
    id: 'yogyakarta',
    name: 'Yogyakarta',
    region: 'DI Yogyakarta',
    country: 'Indonesia',
    latitude: -7.7956,
    longitude: 110.3695,
    timezone: 'Asia/Jakarta',
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    region: 'Kanto',
    country: 'Jepang',
    latitude: 35.6762,
    longitude: 139.6503,
    timezone: 'Asia/Tokyo',
  },
  {
    id: 'london',
    name: 'London',
    region: 'Greater London',
    country: 'Inggris',
    latitude: 51.5072,
    longitude: -0.1276,
    timezone: 'Europe/London',
  },
];

/**
 * Convert an Open-Meteo local timestamp string ("2026-12-21T15:30") into UTC epoch ms
 * using the city's utcOffsetSeconds so countdowns are exact across any viewer timezone.
 */
function parseLocalIsoToEpoch(localIso: string, utcOffsetSeconds: number): number {
  const normalized = localIso.length === 10 ? `${localIso}T00:00:00Z` : `${localIso}:00Z`.replace(/:00:00Z$/, ':00Z');
  // Safer parsing: extract YYYY-MM-DDTHH:mm
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(localIso);
  if (!m) return Date.parse(normalized);
  const [, y, mo, d, h = '0', mi = '0'] = m;
  const asUtc = Date.UTC(
    parseInt(y, 10),
    parseInt(mo, 10) - 1,
    parseInt(d, 10),
    parseInt(h, 10),
    parseInt(mi, 10)
  );
  return asUtc - utcOffsetSeconds * 1000;
}

export async function searchCities(query: string): Promise<CityLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=8&language=id&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Gagal mencari kota');
  const json = await res.json();
  if (!json.results) return [];
  return json.results.map(
    (r: {
      id: number;
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
      timezone?: string;
    }) => ({
      id: `om-${r.id}`,
      name: r.name,
      region: r.admin1,
      country: r.country ?? '',
      latitude: r.latitude,
      longitude: r.longitude,
      timezone: r.timezone ?? 'Asia/Jakarta',
    })
  );
}

export async function reverseGeocodeName(
  latitude: number,
  longitude: number
): Promise<{ name: string; region?: string; country: string }> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=id`
    );
    if (!res.ok) throw new Error('reverse failed');
    const data = await res.json();
    return {
      name: data.city || data.locality || data.principalSubdivision || 'Lokasi Saat Ini',
      region: data.principalSubdivision,
      country: data.countryName || '',
    };
  } catch {
    return { name: 'Lokasi Saat Ini', country: '' };
  }
}

export async function fetchWeatherForCity(city: CityLocation): Promise<WeatherDataset> {
  const weatherParams = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m,dew_point_2m',
    minutely_15: 'precipitation,rain,weather_code',
    hourly:
      'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,uv_index,visibility,is_day',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
    timezone: 'auto',
    forecast_days: '10',
    forecast_minutely_15: '96',
  });

  const aqiParams = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    current: 'us_aqi,pm2_5,pm10,ozone',
    timezone: 'auto',
  });

  const [weatherRes, aqiRes] = await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?${weatherParams.toString()}`),
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${aqiParams.toString()}`).catch(
      () => null
    ),
  ]);

  if (!weatherRes.ok) {
    throw new Error('Tidak dapat memuat data cuaca saat ini.');
  }

  const w = await weatherRes.json();
  const utcOffsetSeconds: number = w.utc_offset_seconds ?? 0;
  const timezone: string = w.timezone ?? city.timezone;

  const hourly: HourlyPoint[] = (w.hourly?.time ?? []).map((t: string, i: number) => ({
    time: t,
    epochMs: parseLocalIsoToEpoch(t, utcOffsetSeconds),
    temperature: w.hourly.temperature_2m?.[i] ?? 0,
    apparentTemperature: w.hourly.apparent_temperature?.[i] ?? 0,
    humidity: w.hourly.relative_humidity_2m?.[i] ?? 0,
    precipitationProbability: w.hourly.precipitation_probability?.[i] ?? 0,
    precipitation: w.hourly.precipitation?.[i] ?? 0,
    weatherCode: w.hourly.weather_code?.[i] ?? 0,
    windSpeed: w.hourly.wind_speed_10m?.[i] ?? 0,
    windDirection: w.hourly.wind_direction_10m?.[i] ?? 0,
    uvIndex: w.hourly.uv_index?.[i] ?? 0,
    isDay: (w.hourly.is_day?.[i] ?? 1) === 1,
  }));

  const findHourlyProbAndUv = (epochMs: number) => {
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < Math.min(hourly.length, 48); i++) {
      const diff = Math.abs(hourly[i].epochMs - epochMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return {
      prob: hourly[bestIdx]?.precipitationProbability ?? 0,
      uv: hourly[bestIdx]?.uvIndex ?? 0,
      visibility: w.hourly?.visibility?.[bestIdx] ?? 10000,
    };
  };

  const minutely: MinutelyPoint[] = (w.minutely_15?.time ?? []).map((t: string, i: number) => {
    const epochMs = parseLocalIsoToEpoch(t, utcOffsetSeconds);
    const { prob } = findHourlyProbAndUv(epochMs);
    return {
      time: t,
      epochMs,
      precipitation: w.minutely_15.precipitation?.[i] ?? 0,
      rain: w.minutely_15.rain?.[i] ?? 0,
      weatherCode: w.minutely_15.weather_code?.[i] ?? 0,
      probability: prob,
    };
  });

  const currentEpochMs = parseLocalIsoToEpoch(w.current.time, utcOffsetSeconds);
  const currentMeta = findHourlyProbAndUv(currentEpochMs);

  let airQuality: AirQualityData | null = null;
  if (aqiRes && aqiRes.ok) {
    const aqiJson = await aqiRes.json();
    if (aqiJson?.current) {
      airQuality = {
        usAqi: Math.round(aqiJson.current.us_aqi ?? 0),
        pm25: Number((aqiJson.current.pm2_5 ?? 0).toFixed(1)),
        pm10: Number((aqiJson.current.pm10 ?? 0).toFixed(1)),
        ozone: Math.round(aqiJson.current.ozone ?? 0),
      };
    }
  }

  return {
    city: { ...city, timezone },
    timezone,
    utcOffsetSeconds,
    fetchedAt: Date.now(),
    current: {
      time: w.current.time,
      epochMs: currentEpochMs,
      temperature: w.current.temperature_2m ?? 0,
      apparentTemperature: w.current.apparent_temperature ?? 0,
      humidity: w.current.relative_humidity_2m ?? 0,
      dewPoint: w.current.dew_point_2m ?? 0,
      isDay: (w.current.is_day ?? 1) === 1,
      precipitation: w.current.precipitation ?? 0,
      rain: w.current.rain ?? 0,
      weatherCode: w.current.weather_code ?? 0,
      cloudCover: w.current.cloud_cover ?? 0,
      pressure: w.current.surface_pressure ?? 1013,
      windSpeed: w.current.wind_speed_10m ?? 0,
      windDirection: w.current.wind_direction_10m ?? 0,
      windGusts: w.current.wind_gusts_10m ?? 0,
      visibility: currentMeta.visibility,
      uvIndex: currentMeta.uv,
    },
    minutely,
    hourly,
    daily: (w.daily?.time ?? []).map((date: string, i: number) => ({
      date,
      weatherCode: w.daily.weather_code?.[i] ?? 0,
      tempMax: w.daily.temperature_2m_max?.[i] ?? 0,
      tempMin: w.daily.temperature_2m_min?.[i] ?? 0,
      sunrise: w.daily.sunrise?.[i] ?? '',
      sunset: w.daily.sunset?.[i] ?? '',
      uvIndexMax: w.daily.uv_index_max?.[i] ?? 0,
      precipitationSum: w.daily.precipitation_sum?.[i] ?? 0,
      precipitationProbabilityMax: w.daily.precipitation_probability_max?.[i] ?? 0,
      windSpeedMax: w.daily.wind_speed_10m_max?.[i] ?? 0,
    })),
    airQuality,
  };
}

export async function fetchRadarManifest(): Promise<RadarManifest> {
  const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
  if (!res.ok) throw new Error('Radar tidak tersedia sementara.');
  const json = await res.json();
  return {
    host: json.host || 'https://tilecache.rainviewer.com',
    generated: typeof json.generated === 'number' ? json.generated : undefined,
    past: json.radar?.past ?? [],
    nowcast: json.radar?.nowcast ?? [],
    satellite: json.satellite?.infrared ?? [],
  };
}

/**
 * Accurate rain start/stop countdown engine using 15-minute precipitation slots
 * (falling back to hourly probability when precipitation amount is trace).
 */
export function computeRainCountdown(
  data: WeatherDataset,
  nowEpochMs: number,
  use24Hour = true
): RainCountdownInfo {
  const tz = data.timezone;
  const isPointWet = (p: MinutelyPoint) =>
    p.precipitation >= 0.08 || p.rain >= 0.08 || isRainWeatherCode(p.weatherCode);

  const futureMinutely = data.minutely.filter((p) => p.epochMs >= nowEpochMs - 15 * 60 * 1000);
  const currentSlot = futureMinutely[0];

  // Collect upcoming distinct rain windows within the next 24h
  const upcomingWindows: RainWindow[] = [];
  let windowStart: MinutelyPoint | null = null;
  let windowEnd: MinutelyPoint | null = null;
  let peakMmPerHr = 0;
  let maxProb = 0;

  for (let i = 0; i < futureMinutely.length; i++) {
    const pt = futureMinutely[i];
    const wet = isPointWet(pt) || pt.probability >= 65;
    if (wet) {
      if (!windowStart) {
        windowStart = pt;
        peakMmPerHr = pt.precipitation * 4;
        maxProb = pt.probability;
      } else {
        peakMmPerHr = Math.max(peakMmPerHr, pt.precipitation * 4);
        maxProb = Math.max(maxProb, pt.probability);
      }
      windowEnd = pt;
    } else if (windowStart && windowEnd) {
      upcomingWindows.push({
        startEpochMs: windowStart.epochMs,
        endEpochMs: windowEnd.epochMs + 15 * 60 * 1000,
        startLabel: formatCityTime(windowStart.epochMs, tz, use24Hour),
        endLabel: formatCityTime(windowEnd.epochMs + 15 * 60 * 1000, tz, use24Hour),
        peakMmPerHr,
        maxProbability: maxProb,
        intensityLabel: getRainIntensityLabel(peakMmPerHr),
      });
      windowStart = null;
      windowEnd = null;
      peakMmPerHr = 0;
      maxProb = 0;
    }
  }
  if (windowStart && windowEnd) {
    upcomingWindows.push({
      startEpochMs: windowStart.epochMs,
      endEpochMs: windowEnd.epochMs + 15 * 60 * 1000,
      startLabel: formatCityTime(windowStart.epochMs, tz, use24Hour),
      endLabel: formatCityTime(windowEnd.epochMs + 15 * 60 * 1000, tz, use24Hour),
      peakMmPerHr,
      maxProbability: maxProb,
      intensityLabel: getRainIntensityLabel(peakMmPerHr),
    });
  }

  const currentlyRaining =
    data.current.precipitation >= 0.08 ||
    data.current.rain >= 0.08 ||
    isRainWeatherCode(data.current.weatherCode) ||
    (currentSlot ? isPointWet(currentSlot) : false);

  if (currentlyRaining) {
    // Find first dry slot after now
    const drySlot = futureMinutely.find(
      (p) => p.epochMs > nowEpochMs && !isPointWet(p)
    );
    const currentMmHr = Math.max(
      data.current.precipitation,
      (currentSlot?.precipitation ?? 0) * 4
    );
    const intensityLabel = getRainIntensityLabel(Math.max(currentMmHr, 0.5));
    const endEpochMs = drySlot?.epochMs ?? null;
    const endLabel = endEpochMs ? formatCityTime(endEpochMs, tz, use24Hour) : null;

    return {
      state: 'raining',
      headline: endLabel ? `Hujan reda sekitar ${endLabel}` : 'Hujan berlangsung cukup lama',
      subheadline: endLabel
        ? `Intensitas ${intensityLabel.toLowerCase()} · pantau perubahan hingga reda`
        : 'Tidak ada jeda kering terdeteksi dalam 24 jam ke depan',
      targetEpochMs: endEpochMs,
      targetTimeLabel: endLabel,
      endTimeLabel: endLabel,
      probability: Math.max(currentSlot?.probability ?? 85, 80),
      intensityLabel,
      mmPerHr: currentMmHr,
      confidenceLabel: 'Akurasi tinggi · data 15 menit',
      nextRainDayLabel: null,
      upcomingWindows: upcomingWindows.slice(0, 4),
    };
  }

  // Look for next definite wet minutely_15 slot
  let nextWet = futureMinutely.find((p) => p.epochMs > nowEpochMs && isPointWet(p));
  let isProbabilisticFallback = false;

  // If no explicit wet mm slot, check high-probability (>= 55%) hour
  if (!nextWet) {
    const highProbSlot = futureMinutely.find(
      (p) => p.epochMs > nowEpochMs && p.probability >= 55
    );
    if (highProbSlot) {
      nextWet = highProbSlot;
      isProbabilisticFallback = true;
    }
  }

  if (nextWet) {
    const diffMs = nextWet.epochMs - nowEpochMs;
    const startLabel = formatCityTime(nextWet.epochMs, tz, use24Hour);
    const matchingWindow = upcomingWindows.find(
      (w) => w.startEpochMs <= nextWet!.epochMs && w.endEpochMs >= nextWet!.epochMs
    );
    const mmPerHr = Math.max(nextWet.precipitation * 4, matchingWindow?.peakMmPerHr ?? 0);
    const intensityLabel = getRainIntensityLabel(mmPerHr);
    const prob = Math.max(nextWet.probability, isProbabilisticFallback ? 55 : 70);
    const isSoon = diffMs <= 2 * 3600 * 1000;

    return {
      state: isSoon ? 'starting-soon' : 'starting-later',
      headline: isProbabilisticFallback
        ? `Potensi hujan mulai ${startLabel}`
        : `Hujan mulai pukul ${startLabel}`,
      subheadline: matchingWindow
        ? `${intensityLabel} · peluang ${prob}% · perkiraan reda ${matchingWindow.endLabel}`
        : `${intensityLabel} · peluang ${prob}% pada slot ${startLabel}`,
      targetEpochMs: nextWet.epochMs,
      targetTimeLabel: startLabel,
      endTimeLabel: matchingWindow?.endLabel ?? null,
      probability: prob,
      intensityLabel,
      mmPerHr,
      confidenceLabel: isProbabilisticFallback
        ? 'Berbasis peluang jam-an'
        : 'Akurasi tinggi · interval 15 menit',
      nextRainDayLabel: null,
      upcomingWindows: upcomingWindows.slice(0, 4),
    };
  }

  // Clear for next 24h — find next rainy day from 10-day forecast
  const nextRainDay = data.daily.slice(1).find(
    (d) => isRainWeatherCode(d.weatherCode) || d.precipitationProbabilityMax >= 50 || d.precipitationSum >= 1
  );
  const nextRainDayLabel = nextRainDay
    ? `${formatDayShort(nextRainDay.date)} (${nextRainDay.precipitationProbabilityMax}%)`
    : null;

  return {
    state: 'clear-24h',
    headline: 'Tidak ada hujan 24 jam ke depan',
    subheadline: nextRainDayLabel
      ? `Peluang hujan berikutnya terpantau ${nextRainDayLabel}`
      : 'Langit relatif kering sepanjang hari ini',
    targetEpochMs: null,
    targetTimeLabel: null,
    endTimeLabel: null,
    probability: Math.max(...futureMinutely.slice(0, 8).map((p) => p.probability), 0),
    intensityLabel: 'Kering',
    mmPerHr: 0,
    confidenceLabel: 'Dipantau per 15 menit',
    nextRainDayLabel,
    upcomingWindows: [],
  };
}

export function getNextTwoHourSlots(
  data: WeatherDataset,
  nowEpochMs: number
): MinutelyPoint[] {
  const start = nowEpochMs - 15 * 60 * 1000;
  const slots = data.minutely.filter((p) => p.epochMs >= start).slice(0, 12);
  return slots;
}
