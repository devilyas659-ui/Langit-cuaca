import type { CityLocation } from '../types/weather';

export interface EnsoSeasonPoint {
  code: string;
  label: string;
  laNinaProb: number; // Official NOAA CPC Dec 2026 probability (%)
  phaseSummary: 'El Niño Kuat' | 'Transisi Netral' | 'Peluang La Niña';
  note: string;
}

/**
 * Verified from NOAA CPC / IRI ENSO Diagnostic Discussion (December 2026)
 * La Niña percentage probability across overlapping 3-month seasons.
 */
export const NOAA_2027_LA_NINA_OUTLOOK: EnsoSeasonPoint[] = [
  {
    code: 'DJF 26/27',
    label: 'Des–Feb',
    laNinaProb: 0,
    phaseSummary: 'El Niño Kuat',
    note: 'El Niño kuat–sangat kuat aktif penuh di Pasifik ekuator.',
  },
  {
    code: 'JFM 2027',
    label: 'Jan–Mar',
    laNinaProb: 0,
    phaseSummary: 'El Niño Kuat',
    note: 'Lebih dari 81% peluang El Niño bertahan hingga awal 2027.',
  },
  {
    code: 'FMA 2027',
    label: 'Feb–Apr',
    laNinaProb: 0,
    phaseSummary: 'El Niño Kuat',
    note: 'Suhu muka laut mulai menunjukkan tren meluruh perlahan.',
  },
  {
    code: 'MAM 2027',
    label: 'Mar–Mei',
    laNinaProb: 0,
    phaseSummary: 'Transisi Netral',
    note: 'Pelemahan El Niño berlangsung sepanjang musim semi.',
  },
  {
    code: 'AMJ 2027',
    label: 'Apr–Jun',
    laNinaProb: 1,
    phaseSummary: 'Transisi Netral',
    note: 'Mayoritas model mengarah ke fase ENSO Netral.',
  },
  {
    code: 'MJJ 2027',
    label: 'Mei–Jul',
    laNinaProb: 12,
    phaseSummary: 'Transisi Netral',
    note: 'Fase Netral mendominasi; sinyal pendinginan mulai terlihat.',
  },
  {
    code: 'JJA 2027',
    label: 'Jun–Agu',
    laNinaProb: 35,
    phaseSummary: 'Peluang La Niña',
    note: 'Peluang La Niña meningkat tajam mendekati sepertiga lebih.',
  },
  {
    code: 'JAS 2027',
    label: 'Jul–Sep',
    laNinaProb: 51,
    phaseSummary: 'Peluang La Niña',
    note: 'Peluang La Niña melewati 50% (ambang mayoritas).',
  },
];

export interface WetSeasonTimelineItem {
  period: string;
  title: string;
  rainfallCategory: 'Normal' | 'Normal–Bawah' | 'Atas Normal';
  description: string;
}

/**
 * Verified from BMKG Climate Outlook 2027 & Prakiraan Musim Hujan 2026/2027
 */
export const INDONESIA_2027_WET_SEASON: WetSeasonTimelineItem[] = [
  {
    period: 'Des 2026 – Feb 2027',
    title: 'Puncak Musim Hujan 2026/2027',
    rainfallCategory: 'Normal',
    description:
      'Puncak hujan bertahap di sebagian besar Sumatera, Jawa, Kalimantan, Sulawesi, Maluku, dan Papua. Awal musim mundur di 61% Zona Musim akibat sisa El Niño.',
  },
  {
    period: 'Mar – Apr 2027',
    title: 'Masa Peralihan (Pancaroba)',
    rainfallCategory: 'Normal',
    description:
      'Intensitas hujan mulai berkurang di banyak wilayah selatan ekuator seiring pelemahan El Niño menuju fase Netral.',
  },
  {
    period: 'Mei – Jul 2027',
    title: 'Fase Netral & Awal Kemarau',
    rainfallCategory: 'Normal–Bawah',
    description:
      'ENSO diproyeksikan netral. Sebagian wilayah memasuki kemarau, namun potensi hujan lokal masih perlu dipantau menjelang Juli.',
  },
  {
    period: 'Jul – Des 2027',
    title: 'Paruh Kedua Lebih Basah (Peluang La Niña)',
    rainfallCategory: 'Atas Normal',
    description:
      'Jika La Niña terbentuk mulai Juli–September 2027, BMKG memproyeksikan hampir separuh wilayah Indonesia mengalami curah hujan di atas normal.',
  },
];

export interface LaNinaStrengthTier {
  label: string;
  range: string;
  impact: string;
  statusText: string;
}

export const LA_NINA_STRENGTH_TIERS: LaNinaStrengthTier[] = [
  {
    label: 'Lemah',
    range: '-0,5°C s/d -0,9°C',
    impact: 'Peningkatan hujan ringan–sedang di sebagian wilayah Indonesia timur & tengah.',
    statusText: 'Mungkin terjadi',
  },
  {
    label: 'Sedang',
    range: '-1,0°C s/d -1,4°C',
    impact: 'Musim basah datang lebih cepat dan potensi curah hujan di atas normal meluas.',
    statusText: 'Perlu dipantau',
  },
  {
    label: 'Kuat',
    range: '≤ -1,5°C',
    impact: 'Risiko banjir, longsor, dan cuaca ekstrem meningkat signifikan sepanjang semester II.',
    statusText: 'Belum terkonfirmasi',
  },
];

export interface MonthlyRainBar {
  monthIndex: number; // 0-11
  monthShort: string;
  totalMm: number;
  source: 'seasonal-2027' | 'climatology';
}

const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

/**
 * Fetch real monthly precipitation totals for the selected city:
 * 1. Tries Open-Meteo Seasonal Forecast API for actual 2027 months available.
 * 2. Augments missing months (if any) using Open-Meteo Historical Archive (2025 full year)
 *    for the exact city coordinates so the user gets a grounded 12-month wet-season baseline.
 */
export async function fetchCity2027RainProfile(city: CityLocation): Promise<{
  bars: MonthlyRainBar[];
  hasSeasonalForecast: boolean;
  seasonalMonthsCount: number;
}> {
  const seasonalByMonth = new Map<number, number>();

  // Try Open-Meteo Seasonal Forecast (ECMWF SEAS5 ~7 months ahead into 2027)
  try {
    const seasonalUrl = new URL('https://seasonal-api.open-meteo.com/v1/seasonal');
    seasonalUrl.searchParams.set('latitude', String(city.latitude));
    seasonalUrl.searchParams.set('longitude', String(city.longitude));
    seasonalUrl.searchParams.set('daily', 'precipitation_sum');
    seasonalUrl.searchParams.set('timezone', 'auto');

    const res = await fetch(seasonalUrl.toString());
    if (res.ok) {
      const json = await res.json();
      const times: string[] = json?.daily?.time ?? [];
      // Open-Meteo seasonal may return precipitation_sum or precipitation_sum_member01...
      let values: (number | null)[] | null = null;
      if (Array.isArray(json?.daily?.precipitation_sum)) {
        values = json.daily.precipitation_sum;
      } else if (json?.daily) {
        const memberKey = Object.keys(json.daily).find(
          (k) => k.startsWith('precipitation_sum') && Array.isArray(json.daily[k])
        );
        if (memberKey) {
          values = json.daily[memberKey];
        }
      }

      if (values) {
        const sums = new Map<number, number>();
        const counts = new Map<number, number>();
        for (let i = 0; i < times.length; i++) {
          const t = times[i];
          if (!t.startsWith('2027-')) continue;
          const m = parseInt(t.slice(5, 7), 10) - 1;
          const v = values[i];
          if (typeof v === 'number' && !Number.isNaN(v)) {
            sums.set(m, (sums.get(m) ?? 0) + v);
            counts.set(m, (counts.get(m) ?? 0) + 1);
          }
        }
        sums.forEach((total, m) => {
          // Only include months with at least 20 days of forecast coverage
          if ((counts.get(m) ?? 0) >= 20) {
            seasonalByMonth.set(m, Math.round(total));
          }
        });
      }
    }
  } catch {
    // Graceful fallback to archive baseline below
  }

  // Fetch 2025 full-year ERA5 archive baseline for the exact city coordinates
  const archiveByMonth = new Map<number, number>();
  try {
    const archiveUrl = new URL('https://archive-api.open-meteo.com/v1/archive');
    archiveUrl.searchParams.set('latitude', String(city.latitude));
    archiveUrl.searchParams.set('longitude', String(city.longitude));
    archiveUrl.searchParams.set('start_date', '2025-01-01');
    archiveUrl.searchParams.set('end_date', '2025-12-31');
    archiveUrl.searchParams.set('daily', 'precipitation_sum');
    archiveUrl.searchParams.set('timezone', 'auto');

    const res = await fetch(archiveUrl.toString());
    if (res.ok) {
      const json = await res.json();
      const times: string[] = json?.daily?.time ?? [];
      const vals: (number | null)[] = json?.daily?.precipitation_sum ?? [];
      for (let i = 0; i < times.length; i++) {
        const m = parseInt(times[i].slice(5, 7), 10) - 1;
        const v = vals[i];
        if (typeof v === 'number' && !Number.isNaN(v)) {
          archiveByMonth.set(m, (archiveByMonth.get(m) ?? 0) + v);
        }
      }
    }
  } catch {
    // leave empty if offline
  }

  const bars: MonthlyRainBar[] = [];
  for (let m = 0; m < 12; m++) {
    if (seasonalByMonth.has(m)) {
      bars.push({
        monthIndex: m,
        monthShort: MONTH_NAMES_ID[m],
        totalMm: seasonalByMonth.get(m)!,
        source: 'seasonal-2027',
      });
    } else if (archiveByMonth.has(m)) {
      bars.push({
        monthIndex: m,
        monthShort: MONTH_NAMES_ID[m],
        totalMm: Math.round(archiveByMonth.get(m)!),
        source: 'climatology',
      });
    }
  }

  return {
    bars,
    hasSeasonalForecast: seasonalByMonth.size > 0,
    seasonalMonthsCount: seasonalByMonth.size,
  };
}
