import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CloudRain,
  Droplets,
  Info,
  Loader2,
  Waves,
} from 'lucide-react';
import type { CityLocation } from '../types/weather';
import {
  fetchCity2027RainProfile,
  INDONESIA_2027_WET_SEASON,
  LA_NINA_STRENGTH_TIERS,
  NOAA_2027_LA_NINA_OUTLOOK,
  type MonthlyRainBar,
} from '../services/climate2027';

interface Outlook2027ViewProps {
  city: CityLocation;
  onOpenNataru?: () => void;
}

export function Outlook2027View({ city, onOpenNataru }: Outlook2027ViewProps) {
  const [selectedSeasonIdx, setSelectedSeasonIdx] = useState(
    NOAA_2027_LA_NINA_OUTLOOK.length - 1
  );
  const [rainBars, setRainBars] = useState<MonthlyRainBar[]>([]);
  const [hasSeasonal, setHasSeasonal] = useState(false);
  const [seasonalCount, setSeasonalCount] = useState(0);
  const [loadingRain, setLoadingRain] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoadingRain(true);
    fetchCity2027RainProfile(city)
      .then((res) => {
        if (cancelled) return;
        setRainBars(res.bars);
        setHasSeasonal(res.hasSeasonalForecast);
        setSeasonalCount(res.seasonalMonthsCount);
      })
      .finally(() => {
        if (!cancelled) setLoadingRain(false);
      });
    return () => {
      cancelled = true;
    };
  }, [city.id, city.latitude, city.longitude]);

  const activeSeason = NOAA_2027_LA_NINA_OUTLOOK[selectedSeasonIdx];
  const maxBarMm = Math.max(100, ...rainBars.map((b) => b.totalMm));
  const wettestMonth =
    rainBars.length > 0
      ? rainBars.reduce((best, cur) => (cur.totalMm > best.totalMm ? cur : best))
      : null;
  const totalAnnualMm = rainBars.reduce((sum, b) => sum + b.totalMm, 0);

  return (
    <div className="space-y-6">
      {onOpenNataru && (
        <button
          type="button"
          onClick={onOpenNataru}
          className="ios-glass group flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-300/30 bg-amber-500/12 px-5 py-3.5 text-left transition hover:bg-amber-500/18"
        >
          <span className="flex items-center gap-2.5 text-xs font-medium text-amber-100">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>Waspada Perjalanan Nataru 2026/2027 & Hitung Mundur Tahun Baru</span>
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-white whitespace-nowrap shrink-0">
            <span>Buka</span>
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </span>
        </button>
      )}
      {/* Hero Summary answering all 3 questions immediately */}
      <section className="ios-glass rounded-3xl p-6 sm:p-8">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-sky-200">
            Proyeksi Iklim 2027 · {city.name}
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl text-balance">
            Ya, 2027 tetap akan hujan dengan puncak awal tahun normal dan potensi lebih basah mulai Juli 2027
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-white/80">
            Berdasarkan rilis resmi Desember 2026, awal 2027 masih didominasi El Niño kuat yang mulai meluruh menuju Netral pada Mei–Juli 2027. Setelah itu, peluang La Niña meningkat tajam hingga melewati 50% pada Juli–September 2027 dan dapat memperpanjang atau memperkuat musim basah.
          </p>
        </div>

        <div className="mt-6 grid gap-5 border-t border-white/12 pt-5 sm:grid-cols-3">
          <div>
            <span className="text-xs text-white/60">Peluang La Niña (Jul–Sep 2027)</span>
            <p className="mt-1 font-mono text-3xl font-semibold text-sky-200 tabular-nums">
              51%
            </p>
            <span className="text-xs text-white/65">Naik dari 0% di Jan–Mei 2027</span>
          </div>

          <div>
            <span className="text-xs text-white/60">Status Kekuatan La Niña</span>
            <p className="mt-1 font-display text-xl font-semibold text-white">
              Belum Terkunci
            </p>
            <span className="text-xs text-white/65">
              Akurasi skala lemah–kuat jelas pertengahan 2027
            </span>
          </div>

          <div>
            <span className="text-xs text-white/60">Puncak Musim Basah Terdekat</span>
            <p className="mt-1 font-display text-xl font-semibold text-white">
              Des 2026 – Feb 2027
            </p>
            <span className="text-xs text-white/65">
              Kategori normal, lalu berpotensi lebih basah di sem. II
            </span>
          </div>
        </div>
      </section>

      {/* NOAA La Niña Probability Progression Chart */}
      <section className="ios-glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/12 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Waves className="h-4 w-4 text-sky-200" />
              <h2 className="font-display text-base font-semibold text-white">
                Peluang Kemunculan La Niña Sepanjang 2027
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-white/65">
              Pilih periode 3-bulanan untuk melihat rincian fase ENSO (NOAA CPC / IRI, rilis Desember 2026)
            </p>
          </div>
          <span className="text-xs text-white/60">
            Garis 50% menandai ambang mayoritas
          </span>
        </div>

        <div className="relative mt-6">
          {/* 50% reference line */}
          <div
            className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-sky-200/35"
            style={{ bottom: 'calc(2.5rem + 50% * (100% - 2.5rem) / 100)' }}
            aria-hidden="true"
          />

          <div className="grid h-52 grid-cols-4 items-end gap-2.5 sm:grid-cols-8">
            {NOAA_2027_LA_NINA_OUTLOOK.map((pt, idx) => {
              const active = idx === selectedSeasonIdx;
              const barPct = pt.laNinaProb === 0 ? 4 : Math.max(8, pt.laNinaProb);
              const colorClass =
                pt.phaseSummary === 'Peluang La Niña'
                  ? 'bg-sky-300'
                  : pt.phaseSummary === 'Transisi Netral'
                  ? 'bg-white/45'
                  : 'bg-amber-300/65';

              return (
                <button
                  key={pt.code}
                  type="button"
                  onClick={() => setSelectedSeasonIdx(idx)}
                  className={`group flex h-full flex-col items-center justify-end gap-2 rounded-2xl p-1.5 transition focus-visible:outline-2 focus-visible:outline-white ${
                    active ? 'bg-white/12' : 'hover:bg-white/6'
                  }`}
                >
                  <span className="font-mono text-xs font-semibold text-white tabular-nums">
                    {pt.laNinaProb}%
                  </span>
                  <div className="flex h-32 w-full items-end">
                    <div
                      className={`w-full rounded-t-xl transition-all duration-300 ${colorClass} ${
                        active ? 'opacity-100' : 'opacity-75 group-hover:opacity-95'
                      }`}
                      style={{ height: `${barPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-white/80 whitespace-nowrap">
                    {pt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Season Details */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-4">
          <div>
            <p className="text-xs text-white/60">
              {activeSeason.code} · {activeSeason.phaseSummary}
            </p>
            <p className="mt-1 text-sm text-white/90">{activeSeason.note}</p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-white/70">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-300/75" />
              El Niño Kuat
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-white/50" />
              Transisi Netral
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-300" />
              Peluang La Niña
            </span>
          </div>
        </div>
      </section>

      {/* City-Specific 12-Month Rainfall Projection (Open-Meteo Seasonal + Archive Baseline) */}
      <section className="ios-glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/12 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <CloudRain className="h-4 w-4 text-sky-200" />
              <h2 className="font-display text-base font-semibold text-white">
                Pola Curah Hujan Bulanan · {city.name}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-white/65">
              {hasSeasonal
                ? `Menggabungkan prakiraan musiman 2027 (${seasonalCount} bulan tersedia dari Open-Meteo Seasonal) dan pola historis lokal.`
                : `Menampilkan acuan curah hujan bulanan lokal (arsip ERA5 2025) untuk membantu memetakan bulan paling basah di ${city.name}.`}
            </p>
          </div>

          {wettestMonth && (
            <div className="text-right text-xs text-white/75 tabular-nums">
              <span className="block text-white/55">Bulan Terbasah</span>
              <span className="font-mono font-semibold text-white">
                {wettestMonth.monthShort} ({wettestMonth.totalMm} mm) · Total {totalAnnualMm.toLocaleString('id-ID')} mm/thn
              </span>
            </div>
          )}
        </div>

        {loadingRain ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-white/70">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Memuat pola curah hujan {city.name}...</span>
          </div>
        ) : rainBars.length === 0 ? (
          <p className="py-12 text-center text-sm text-white/65">
            Data curah hujan musiman untuk lokasi ini sedang tidak dapat diakses.
          </p>
        ) : (
          <>
            <div className="mt-6 grid h-48 grid-cols-6 items-end gap-2 sm:grid-cols-12">
              {rainBars.map((b) => {
                const heightPct = Math.max(8, (b.totalMm / maxBarMm) * 100);
                const isSeasonal = b.source === 'seasonal-2027';
                return (
                  <div
                    key={b.monthIndex}
                    className="flex h-full flex-col items-center justify-end gap-1.5"
                    title={`${b.monthShort}: ${b.totalMm} mm (${isSeasonal ? 'Prakiraan 2027' : 'Acuan Historis 2025'})`}
                  >
                    <span className="font-mono text-[10px] text-white/75 tabular-nums">
                      {b.totalMm}
                    </span>
                    <div className="flex h-32 w-full items-end">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-300 ${
                          isSeasonal ? 'bg-sky-300' : 'bg-white/28'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-white/80">{b.monthShort}</span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/65">
              <div className="flex items-center gap-4">
                {hasSeasonal && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-sky-300" />
                    Prakiraan Musiman 2027 (mm)
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-white/30" />
                  Acuan Historis 2025 (mm)
                </span>
              </div>
              <span>Catatan: angka dalam milimeter (mm) per bulan</span>
            </div>
          </>
        )}
      </section>

      {/* Bottom Split: Strength Classification + Wet Season Timeline */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* How Strong is La Niña? */}
        <section className="ios-glass rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-white/12 pb-3">
            <Droplets className="h-4 w-4 text-sky-200" />
            <h2 className="font-display text-base font-semibold text-white">
              Skala Kekuatan La Niña
            </h2>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-white/75">
            Saat ini (Desember 2026) belum ada angka resmi final untuk seberapa kuat La Niña 2027 karena model iklim melewati masa ketidakpastian musim semi (<em className="italic">spring predictability barrier</em>). Berikut klasifikasi dampaknya berdasarkan anomali suhu muka laut Pasifik (indeks ONI/RONI):
          </p>

          <div className="mt-4 divide-y divide-white/10">
            {LA_NINA_STRENGTH_TIERS.map((tier) => (
              <div key={tier.label} className="py-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-display text-base font-semibold text-white">
                    {tier.label}
                  </p>
                  <span className="font-mono text-xs text-sky-200 tabular-nums">
                    {tier.range}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-white/75">
                  {tier.impact}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-white/8 p-3.5 text-xs text-white/75">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-200" />
            <p>
              Untuk pemantauan lokal, puncak musim hujan awal 2027 tetap berlangsung normal meski ada sisa El Niño kuat (peluang 1 banding 4 mencapai tier ekstrem di awal musim dingin).
            </p>
          </div>
        </section>

        {/* Wet Season 2026/2027 Timeline */}
        <section className="ios-glass rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-white/12 pb-3">
            <Calendar className="h-4 w-4 text-sky-200" />
            <h2 className="font-display text-base font-semibold text-white">
              Linimasa Musim Basah Indonesia 2026–2027
            </h2>
          </div>

          <div className="mt-2 divide-y divide-white/10">
            {INDONESIA_2027_WET_SEASON.map((item) => (
              <div key={item.period} className="py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white">
                    {item.title}
                  </h3>
                  <span className="text-xs text-sky-200 whitespace-nowrap">
                    {item.period} · {item.rainfallCategory}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-white/75">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-3 border-t border-white/10 pt-3 text-[11px] text-white/55">
            Sumber rujukan: NOAA Climate Prediction Center (ENSO Diagnostic Discussion, Desember 2026), BMKG Climate Outlook 2027, dan Open-Meteo Seasonal/ERA5 API.
          </p>
        </section>
      </div>
    </div>
  );
}
