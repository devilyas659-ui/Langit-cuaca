import { useEffect, useState } from 'react';
import {
  AlarmClock,
  Flag,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  Watch,
} from 'lucide-react';
import type { AlarmItem } from '../types/weather';
import { playGentleChime } from '../utils/chime';

interface ClockUtilitiesPanelProps {
  alarms: AlarmItem[];
  onAddAlarm: (time: string, label: string) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  compact?: boolean;
}

type UtilityTab = 'alarm' | 'timer' | 'stopwatch';

const TIMER_PRESETS_MIN = [5, 10, 15, 25, 45, 60];

function formatDurationMs(ms: number, showCentis = false): string {
  const safe = Math.max(0, ms);
  const totalSec = Math.floor(safe / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const base =
    h > 0
      ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (!showCentis) return base;
  const cs = Math.floor((safe % 1000) / 10);
  return `${base}.${String(cs).padStart(2, '0')}`;
}

export function ClockUtilitiesPanel({
  alarms,
  onAddAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  compact = false,
}: ClockUtilitiesPanelProps) {
  const [tab, setTab] = useState<UtilityTab>('alarm');

  // Alarm draft state
  const [newTime, setNewTime] = useState('06:00');
  const [newLabel, setNewLabel] = useState('Bangun pagi');

  // Timer state
  const [timerDurationSec, setTimerDurationSec] = useState(25 * 60);
  const [timerRemainingMs, setTimerRemainingMs] = useState(25 * 60 * 1000);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerEndAt, setTimerEndAt] = useState<number | null>(null);
  const [timerDone, setTimerDone] = useState(false);

  // Stopwatch state
  const [swRunning, setSwRunning] = useState(false);
  const [swStartAt, setSwStartAt] = useState<number | null>(null);
  const [swElapsedBase, setSwElapsedBase] = useState(0);
  const [swDisplayMs, setSwDisplayMs] = useState(0);
  const [swLaps, setSwLaps] = useState<number[]>([]);

  // Timer ticker using absolute end timestamp (never drifts in background!)
  useEffect(() => {
    if (!timerRunning || timerEndAt === null) return;
    const id = window.setInterval(() => {
      const rem = timerEndAt - Date.now();
      if (rem <= 0) {
        setTimerRemainingMs(0);
        setTimerRunning(false);
        setTimerEndAt(null);
        setTimerDone(true);
        playGentleChime(3);
      } else {
        setTimerRemainingMs(rem);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [timerRunning, timerEndAt]);

  // Stopwatch ticker using absolute start timestamp
  useEffect(() => {
    if (!swRunning || swStartAt === null) return;
    const id = window.setInterval(() => {
      setSwDisplayMs(swElapsedBase + (Date.now() - swStartAt));
    }, 45);
    return () => window.clearInterval(id);
  }, [swRunning, swStartAt, swElapsedBase]);

  const handleStartTimer = () => {
    if (timerRemainingMs <= 0) {
      setTimerRemainingMs(timerDurationSec * 1000);
      setTimerEndAt(Date.now() + timerDurationSec * 1000);
    } else {
      setTimerEndAt(Date.now() + timerRemainingMs);
    }
    setTimerDone(false);
    setTimerRunning(true);
  };

  const handlePauseTimer = () => {
    if (timerEndAt !== null) {
      setTimerRemainingMs(Math.max(0, timerEndAt - Date.now()));
    }
    setTimerRunning(false);
    setTimerEndAt(null);
  };

  const handleResetTimer = (seconds = timerDurationSec) => {
    setTimerRunning(false);
    setTimerEndAt(null);
    setTimerDone(false);
    setTimerDurationSec(seconds);
    setTimerRemainingMs(seconds * 1000);
  };

  const handleSwToggle = () => {
    if (swRunning) {
      const total = swElapsedBase + (Date.now() - (swStartAt ?? Date.now()));
      setSwElapsedBase(total);
      setSwDisplayMs(total);
      setSwStartAt(null);
      setSwRunning(false);
    } else {
      setSwStartAt(Date.now());
      setSwRunning(true);
    }
  };

  const handleSwReset = () => {
    setSwRunning(false);
    setSwStartAt(null);
    setSwElapsedBase(0);
    setSwDisplayMs(0);
    setSwLaps([]);
  };

  const handleSwLap = () => {
    if (!swRunning) return;
    const current = swElapsedBase + (Date.now() - (swStartAt ?? Date.now()));
    setSwLaps((prev) => [current, ...prev].slice(0, 10));
  };

  const timerProgress =
    timerDurationSec > 0
      ? Math.max(0, Math.min(1, timerRemainingMs / (timerDurationSec * 1000)))
      : 0;

  return (
    <section
      className={`ios-glass rounded-3xl ${compact ? 'p-4' : 'p-5 sm:p-6'}`}
      aria-label="Alarm, Timer, dan Stopwatch"
    >
      {/* Header & segmented tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3.5">
        <h2 className="font-display text-base font-semibold text-white">
          Fitur Jam Lengkap
        </h2>

        <div className="flex items-center gap-1 rounded-xl bg-white/10 p-1">
          {[
            { id: 'alarm' as const, label: 'Alarm', icon: AlarmClock },
            { id: 'timer' as const, label: 'Timer', icon: Timer },
            { id: 'stopwatch' as const, label: 'Stopwatch', icon: Watch },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ALARM TAB */}
      {tab === 'alarm' && (
        <div className="mt-4 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTime) return;
              onAddAlarm(newTime, newLabel.trim() || 'Alarm');
              setNewLabel('');
            }}
            className="flex flex-wrap items-center gap-2.5"
          >
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              aria-label="Jam alarm"
              className="h-11 rounded-xl border border-white/15 bg-white/10 px-3 font-mono text-sm text-white outline-none focus:border-white/40 tabular-nums"
            />
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label alarm (mis. Berangkat kerja)"
              aria-label="Label alarm"
              className="h-11 min-w-[160px] flex-1 rounded-xl border border-white/15 bg-white/10 px-3.5 text-sm text-white placeholder-white/45 outline-none focus:border-white/40"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-semibold text-slate-900 transition hover:bg-white/90 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah</span>
            </button>
          </form>

          {alarms.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/60">
              Belum ada alarm aktif. Tambahkan jam alarm di atas untuk pengingat otomatis.
            </p>
          ) : (
            <div className="divide-y divide-white/10">
              {alarms.map((alarm) => (
                <div
                  key={alarm.id}
                  className="flex min-h-[60px] items-center justify-between gap-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p
                      className={`font-mono text-2xl font-semibold tabular-nums transition ${
                        alarm.enabled ? 'text-white' : 'text-white/40'
                      }`}
                    >
                      {alarm.time}
                    </p>
                    <p className="truncate text-xs text-white/65">
                      {alarm.label}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleAlarm(alarm.id)}
                      aria-label={alarm.enabled ? 'Matikan alarm' : 'Aktifkan alarm'}
                      aria-pressed={alarm.enabled}
                      className={`relative h-7 w-12 rounded-full transition-colors ${
                        alarm.enabled ? 'bg-emerald-400' : 'bg-white/20'
                      }`}
                    >
                      <span
                        className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          alarm.enabled ? 'left-6' : 'left-1'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAlarm(alarm.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-rose-200"
                      aria-label={`Hapus alarm ${alarm.time}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TIMER TAB */}
      {tab === 'timer' && (
        <div className="mt-5 flex flex-col items-center gap-5">
          <div className="relative flex items-center justify-center">
            <svg viewBox="0 0 180 180" className="h-44 w-44">
              <circle
                cx="90"
                cy="90"
                r="78"
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="7"
              />
              <circle
                cx="90"
                cy="90"
                r="78"
                fill="none"
                stroke={timerDone ? '#fde047' : '#7dd3fc'}
                strokeWidth="7"
                strokeLinecap="round"
                transform="rotate(-90 90 90)"
                strokeDasharray={2 * Math.PI * 78}
                strokeDashoffset={2 * Math.PI * 78 * (1 - timerProgress)}
                className="transition-all duration-150"
              />
            </svg>
            <div className="absolute text-center">
              <p className="font-mono text-3xl font-semibold text-white tabular-nums">
                {formatDurationMs(timerRemainingMs)}
              </p>
              <p className="mt-1 text-xs text-white/65">
                {timerDone
                  ? 'Waktu selesai!'
                  : timerRunning
                  ? 'Sedang berjalan'
                  : 'Siap dimulai'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {TIMER_PRESETS_MIN.map((m) => {
              const selected = timerDurationSec === m * 60 && !timerRunning;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleResetTimer(m * 60)}
                  className={`min-h-[38px] rounded-xl px-3.5 text-xs font-medium transition tabular-nums ${
                    selected
                      ? 'bg-white text-slate-900'
                      : 'bg-white/10 text-white/85 hover:bg-white/18'
                  }`}
                >
                  {m} mnt
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleResetTimer(timerDurationSec)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/12 px-4 text-xs font-medium text-white transition hover:bg-white/20"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Atur Ulang</span>
            </button>
            <button
              type="button"
              onClick={timerRunning ? handlePauseTimer : handleStartTimer}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-6 text-xs font-semibold text-slate-900 transition hover:bg-white/90"
            >
              {timerRunning ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>Jeda</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Mulai</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* STOPWATCH TAB */}
      {tab === 'stopwatch' && (
        <div className="mt-5 flex flex-col items-center gap-5">
          <p className="font-mono text-5xl font-semibold tracking-tight text-white tabular-nums sm:text-6xl">
            {formatDurationMs(swDisplayMs, true)}
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={swRunning ? handleSwLap : handleSwReset}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/12 px-4 text-xs font-medium text-white transition hover:bg-white/20"
            >
              {swRunning ? (
                <>
                  <Flag className="h-4 w-4" />
                  <span>Putaran</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4" />
                  <span>Atur Ulang</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleSwToggle}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-6 text-xs font-semibold text-slate-900 transition hover:bg-white/90"
            >
              {swRunning ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>Berhenti</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Mulai</span>
                </>
              )}
            </button>
          </div>

          {swLaps.length > 0 && (
            <div className="w-full max-w-sm divide-y divide-white/10 border-t border-white/12 pt-2">
              {swLaps.map((lapMs, idx) => (
                <div
                  key={`${lapMs}-${idx}`}
                  className="flex items-center justify-between py-2 text-xs"
                >
                  <span className="text-white/60">
                    Putaran {swLaps.length - idx}
                  </span>
                  <span className="font-mono font-medium text-white tabular-nums">
                    {formatDurationMs(lapMs, true)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
