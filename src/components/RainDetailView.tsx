import { useEffect, useState } from 'react';
import { Bell, BellRing, Check, CloudRain, Clock, Droplets } from 'lucide-react';
import type { RainCountdownInfo, WeatherDataset } from '../types/weather';
import {
  formatCityTime,
  getRainIntensityLabel,
  splitCountdown,
} from '../utils/weatherCodes';
import { WeatherGlyph } from './WeatherGlyph';

interface RainDetailViewProps {
  data: WeatherDataset;
  countdown: RainCountdownInfo;
  nowEpochMs: number;
  use24Hour: boolean;
}

export function RainDetailView({
  data,
  countdown,
  nowEpochMs,
  use24Hour,
}: RainDetailViewProps) {
  const { timezone, hourly, minutely, city } = data;
  const [alertEnabled, setAlertEnabled] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`langit_rain_alert_${city.id}`);
      setAlertEnabled(saved === 'true');
    } catch {
      // ignore storage errors
    }
  }, [city.id]);

  const handleToggleAlert = async () => {
    const next = !alertEnabled;
    if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore inside restricted iframe
      }
    }
    setAlertEnabled(next);
    try {
      window.localStorage.setItem(`langit_rain_alert_${city.id}`, String(next));
    } catch {
      // ignore
    }
    setAlertFeedback(
      next
        ? `Pengingat hujan aktif untuk ${city.name}.`
        : `Pengingat hujan dimatikan untuk ${city.name}.`
    );
    window.setTimeout(() => setAlertFeedback(null), 3200);
  };

  const parts = countdown.targetEpochMs
    ? splitCountdown(countdown.targetEpochMs, nowEpochMs)
    : null;

  // Next 3 hours (12 x 15-min slots)
  const slots15m = minutely
    .filter((p) => p.epochMs >= nowEpochMs - 15 * 60 * 1000)
    .slice(0, 16);
  const maxMm15 = Math.max(1.5, ...slots15m.map((s) => s.precipitation * 4));

  // Next 24 hours
  const next24h = hourly
    .filter((h) => h.epochMs >= nowEpochMs - 30 * 60 * 1000)
    .slice(0, 24);
  const maxHourlyMm = Math.max(2, ...next24h.map((h) => h.precipitation));

  const totalRain24h = next24h.reduce((sum, h) => sum + h.precipitation, 0);
  const peakProb24h = Math.max(0, ...next24h.map((h) => h.precipitationProbability));

  return (
    <div className="space-y-6">
      {/* Oversized Rain Countdown Hero */}
      <section className="ios-glass rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-white/70">
              Prediksi Waktu Mulai Hujan · {city.name}
            </p>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl text-balance">
              {countdown.headline}
            </h1>
            <p className="text-sm text-white/75">{countdown.subheadline}</p>
          </div>

          <button
            type="button"
            onClick={handleToggleAlert}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition whitespace-nowrap shrink-0 ${
              alertEnabled
                ? 'bg-white text-slate-900'
                : 'bg-white/14 text-white hover:bg-white/22'
            }`}
          >
            {alertEnabled ? (
              <BellRing className="h-4 w-4" />
            ) : (
              <Bell className="h-4 w-4" />
            )}
            <span>{alertEnabled ? 'Pengingat Aktif' : 'Ingatkan Saat Hujan'}</span>
          </button>
        </div>

        {alertFeedback && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-sky-100">
            <Check className="h-3.5 w-3.5" />
            {alertFeedback}
          </p>
        )}

        {/* Massive live countdown readout */}
        <div className="mt-7 grid gap-6 border-t border-white/12 pt-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            {parts ? (
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-5xl font-semibold tracking-tight text-white tabular-nums sm:text-7xl">
                    {parts.hh}
                  </span>
                  <span className="text-sm text-white/65">jam</span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-5xl font-semibold tracking-tight text-white tabular-nums sm:text-7xl">
                    {parts.mm}
                  </span>
                  <span className="text-sm text-white/65">menit</span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-4xl font-medium tracking-tight text-sky-200 tabular-nums sm:text-6xl">
                    {parts.ss}
                  </span>
                  <span className="text-sm text-white/65">detik</span>
                </div>
              </div>
            ) : (
              <p className="font-display text-4xl font-semibold text-white sm:text-5xl">
                {countdown.state === 'raining' ? 'Hujan Sedang Turun' : 'Cerah 24 Jam'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4 text-sm lg:col-span-5">
            <div>
              <span className="block text-xs text-white/60">Jam Mulai</span>
              <span className="mt-1 block font-mono text-lg font-semibold text-white tabular-nums">
                {countdown.targetTimeLabel ?? '—'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-white/60">Peluang Puncak</span>
              <span className="mt-1 block font-mono text-lg font-semibold text-white tabular-nums">
                {peakProb24h}%
              </span>
            </div>
            <div>
              <span className="block text-xs text-white/60">Total 24 Jam</span>
              <span className="mt-1 block font-mono text-lg font-semibold text-white tabular-nums">
                {totalRain24h.toFixed(1)} mm
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* High-Resolution 15-Min Precipitation Timeline (4 Hours) */}
      <section className="ios-glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-sky-200" />
            <h2 className="font-display text-base font-semibold text-white">
              Timeline Presipitasi per 15 Menit (4 Jam Ke Depan)
            </h2>
          </div>
          <span className="text-xs text-white/65">
            Gerimis · Ringan · Sedang · Lebat
          </span>
        </div>

        <div className="mt-5 grid h-40 grid-cols-8 items-end gap-2 sm:grid-cols-16">
          {slots15m.map((slot, idx) => {
            const mmHr = slot.precipitation * 4;
            const heightPct =
              mmHr >= 0.05
                ? Math.max(18, Math.min(100, (mmHr / maxMm15) * 100))
                : slot.probability >= 25
                ? Math.max(10, Math.min(44, (slot.probability / 100) * 44))
                : 6;
            const label = formatCityTime(slot.epochMs, timezone, use24Hour);
            return (
              <div
                key={slot.time}
                className="flex h-full flex-col items-center justify-end gap-2"
                title={`${label} — ${mmHr.toFixed(2)} mm/jam (${slot.probability}%)`}
              >
                <div className="flex h-full w-full items-end">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      mmHr >= 7.6
                        ? 'bg-sky-100'
                        : mmHr >= 0.08
                        ? 'bg-sky-300'
                        : slot.probability >= 45
                        ? 'bg-white/35'
                        : 'bg-white/14'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-[10px] text-white/65 tabular-nums whitespace-nowrap">
                  {idx % 2 === 0 ? label : ''}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Upcoming Rain Windows + 24h Rain Probability Chart */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        <section className="ios-glass rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-white/12 pb-3">
            <CloudRain className="h-4 w-4 text-sky-200" />
            <h2 className="font-display text-base font-semibold text-white">
              Jendela Hujan Berikutnya
            </h2>
          </div>

          {countdown.upcomingWindows.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-white">
                Belum ada periode hujan terdeteksi dalam 24 jam ke depan.
              </p>
              {countdown.nextRainDayLabel && (
                <p className="mt-1.5 text-xs text-white/65">
                  Peluang hujan terdekat: {countdown.nextRainDayLabel}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-2 divide-y divide-white/10">
              {countdown.upcomingWindows.map((w) => (
                <div
                  key={w.startEpochMs}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <div>
                    <p className="font-mono text-base font-semibold text-white tabular-nums">
                      {w.startLabel} – {w.endLabel}
                    </p>
                    <p className="mt-0.5 text-xs text-white/70">
                      {w.intensityLabel} · Puncak {w.peakMmPerHr.toFixed(1)} mm/jam
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-sky-200 tabular-nums">
                    {w.maxProbability}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 24h Rain Table */}
        <section className="ios-glass rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-white/12 pb-3">
            <Droplets className="h-4 w-4 text-sky-200" />
            <h2 className="font-display text-base font-semibold text-white">
              Rincian Peluang & Curah Hujan Per Jam
            </h2>
          </div>

          <div className="mt-2 overflow-x-auto soft-scroll">
            <table className="w-full min-w-[440px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-white/60">
                  <th className="py-2.5 font-medium">Waktu</th>
                  <th className="py-2.5 font-medium">Kondisi</th>
                  <th className="py-2.5 font-medium">Peluang</th>
                  <th className="py-2.5 text-right font-medium">Curah (mm)</th>
                  <th className="py-2.5 text-right font-medium">Intensitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {next24h.slice(0, 12).map((h) => (
                  <tr key={h.time} className="hover:bg-white/6">
                    <td className="py-2.5 font-mono text-white tabular-nums">
                      {formatCityTime(h.epochMs, timezone, use24Hour)}
                    </td>
                    <td className="py-2.5">
                      <WeatherGlyph code={h.weatherCode} isDay={h.isDay} className="h-5 w-5" />
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/15">
                          <div
                            className="h-full rounded-full bg-sky-300"
                            style={{ width: `${h.precipitationProbability}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs text-white/85 tabular-nums">
                          {h.precipitationProbability}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 text-right font-mono text-white/90 tabular-nums">
                      <span
                        className={
                          h.precipitation >= maxHourlyMm * 0.5
                            ? 'font-semibold text-sky-200'
                            : ''
                        }
                      >
                        {h.precipitation.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-xs text-white/75">
                      {h.precipitation >= 0.05
                        ? getRainIntensityLabel(h.precipitation)
                        : 'Kering'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
