import { useState } from 'react';
import { AlertTriangle, Check, ChevronDown, Copy, Phone, Share2, ShieldCheck, Wrench } from 'lucide-react';
import { useNow } from '../hooks/useNow';
import { formatClockParts } from '../utils/weatherCodes';
import {
  formatCountdownParts,
  INDONESIA_EMERGENCY_CONTACTS,
  NEW_YEAR_2027_MS,
} from '../utils/nataruTravel';
import { PWAInstallButton } from './PWAInstallButton';

export const RELEASE_DATE_ISO = '2026-12-27T00:00:00+07:00';
const RELEASE_EPOCH_MS = Date.parse(RELEASE_DATE_ISO);
const CREATOR_NAME = 'devafanky';
const DEFAULT_PUBLIC_URL = 'https://devilyas659-ui.github.io/Langit-cuaca';

function getShareBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isInternal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.includes('ais-dev-') ||
      host.includes('ais-pre-');
    if (!isInternal) {
      const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
      return `${window.location.origin}${basePath}`;
    }
  }
  return DEFAULT_PUBLIC_URL;
}

interface MaintenanceScreenProps {
  onOwnerPreview: () => void;
  customMessage?: string;
}

export function MaintenanceScreen({ onOwnerPreview, customMessage }: MaintenanceScreenProps) {
  const nowEpochMs = useNow();
  const [copied, setCopied] = useState(false);
  const [showEmergency, setShowEmergency] = useState(false);

  const nyCountdown = formatCountdownParts(NEW_YEAR_2027_MS, nowEpochMs);
  const diffSec = Math.max(0, Math.floor((RELEASE_EPOCH_MS - nowEpochMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  const released = diffSec === 0;

  const jakartaNow = formatClockParts(nowEpochMs, 'Asia/Jakarta', true);

  const shareUrl = `${getShareBaseUrl()}/?oleh=${CREATOR_NAME}`;

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const handleShare = async () => {
    const text = `Langit by ${CREATOR_NAME} sedang dalam perbaikan server dan akan rilis resmi 27 Desember 2026!`;
    if (typeof navigator !== 'undefined' && navigator.share && shareUrl) {
      try {
        await navigator.share({
          title: `Langit by ${CREATOR_NAME}`,
          text,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    handleCopy();
  };

  const countdownUnits = [
    { label: 'Hari', value: String(days).padStart(2, '0') },
    { label: 'Jam', value: String(hours).padStart(2, '0') },
    { label: 'Menit', value: String(minutes).padStart(2, '0') },
    { label: 'Detik', value: String(seconds).padStart(2, '0') },
  ];

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#050816] px-4 py-10 text-white">
      {/* Animated colorful neon aurora background */}
      <div
        className="animate-aurora-a pointer-events-none absolute -left-24 -top-16 h-[28rem] w-[28rem] rounded-full opacity-50 blur-[110px]"
        style={{ background: 'radial-gradient(circle, #06b6d4 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="animate-aurora-b pointer-events-none absolute -right-24 top-1/4 h-[30rem] w-[30rem] rounded-full opacity-45 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #ec4899 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="animate-aurora-a pointer-events-none absolute bottom-0 left-1/3 h-[26rem] w-[26rem] rounded-full opacity-40 blur-[110px]"
        style={{ background: 'radial-gradient(circle, #8b5cf6 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      {/* Glowing Maintenance Card */}
      <div className="animate-fade-up relative w-full max-w-lg rounded-[2.2rem] p-[1.5px] animate-neon-bg shadow-[0_0_64px_-14px_rgba(139,92,246,0.65)]">
        <div className="flex flex-col items-center rounded-[2.1rem] bg-[#080d1e]/92 px-6 py-8 text-center backdrop-blur-3xl sm:px-9 sm:py-10">
          {/* App Logo */}
          <div className="animate-float relative h-24 w-24 overflow-hidden rounded-3xl border border-cyan-200/35 bg-[#081125] shadow-[0_0_38px_rgba(56,189,248,0.5)]">
            <img
              src={`${import.meta.env.BASE_URL}icon-logo.png`}
              alt="Logo Langit"
              className="h-full w-full object-cover"
            />
          </div>

          {/* Live Jakarta clock subtitle */}
          <p className="mt-4 text-xs text-white/60 tabular-nums">
            Standby · {jakartaNow.hour}:{jakartaNow.minute}:{jakartaNow.second} WIB
          </p>

          <h1 className="animate-neon-text mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl text-balance">
            {released ? 'Siap Dirilis!' : 'Server Sedang Diperbaiki'}
          </h1>

          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75">
            {customMessage?.trim() ? (
              customMessage
            ) : (
              <>
                Aplikasi <strong className="text-white">Langit</strong> sementara dalam mode{' '}
                <strong className="text-cyan-200">standby / off</strong> untuk perbaikan dan penyempurnaan server. Rilis resmi dijadwalkan pada{' '}
                <strong className="text-amber-200">27 Desember 2026</strong>.
              </>
            )}
          </p>

          {/* Maintenance notice row (unboxed) */}
          <div className="mt-4 inline-flex items-center gap-2 text-xs text-white/70">
            <Wrench className="h-3.5 w-3.5 text-amber-300" />
            <span>Pembaruan sistem cuaca, radar, & keamanan akun sedang berlangsung</span>
          </div>

          {/* Live Release Countdown */}
          <div className="mt-7 grid w-full grid-cols-4 gap-2.5 sm:gap-3">
            {countdownUnits.map((unit) => (
              <div
                key={unit.label}
                className="flex flex-col items-center justify-center rounded-2xl border border-cyan-200/18 bg-white/6 py-3.5 px-2"
              >
                <span className="font-mono text-2xl font-bold text-white neon-glow-text tabular-nums sm:text-4xl">
                  {unit.value}
                </span>
                <span className="mt-1 text-[11px] text-white/60">
                  {unit.label}
                </span>
              </div>
            ))}
          </div>

          <p className="mt-3 text-xs text-white/55">
            Hitung mundur menuju rilis 27 Desember 2026 · 00:00 WIB
          </p>

          {/* Compact Nataru & New Year 2027 travel caution strip */}
          <div className="mt-6 w-full rounded-2xl border border-amber-300/25 bg-amber-500/10 p-4 text-left">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-amber-100">
                  Waspada Perjalanan Nataru & Tahun Baru 2027
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/75">
                  Hati-hati di perjalanan saat puncak musim hujan (Des 2026–Jan 2027). Cek kondisi rem/wiper, sediakan jas hujan, dan hindari berteduh di bawah pohon saat petir.
                </p>
                <p className="mt-1.5 text-[11px] font-medium text-amber-200 tabular-nums">
                  {nyCountdown.done
                    ? 'Selamat Tahun Baru 2027!'
                    : `Menuju Tahun Baru 2027: ${nyCountdown.days}h ${nyCountdown.hours}j ${nyCountdown.minutes}m ${nyCountdown.seconds}d`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowEmergency((v) => !v)}
              className="mt-3 inline-flex min-h-[36px] w-full items-center justify-between rounded-xl bg-white/8 px-3 text-[11px] font-medium text-white/90 transition hover:bg-white/14"
            >
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-rose-200" />
                <span>Nomor Darurat Indonesia (112, 14080, 110)</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition ${showEmergency ? 'rotate-180' : ''}`}
              />
            </button>

            {showEmergency && (
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                {INDONESIA_EMERGENCY_CONTACTS.map((c) => (
                  <a
                    key={c.number}
                    href={`tel:${c.number}`}
                    className="flex min-h-[40px] items-center justify-between rounded-xl bg-white/6 px-2.5 py-1.5 text-[11px] text-white/85 transition hover:bg-white/14"
                  >
                    <span className="truncate pr-1">{c.label.split(' ')[0]}</span>
                    <span className="font-mono font-semibold text-rose-200 tabular-nums">
                      {c.number}
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="mt-6 flex w-full flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition hover:bg-white/90 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Link Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="animate-neon-bg inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:scale-[1.02] whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Bagikan</span>
            </button>

            <PWAInstallButton />
          </div>

          {/* Footer + discreet owner preview switch */}
          <div className="mt-7 flex w-full flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-white/50">
            <span>
              by <strong className="text-cyan-200/85">{CREATOR_NAME}</strong>
            </span>
            <button
              type="button"
              onClick={onOwnerPreview}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-cyan-200/80 transition hover:text-cyan-100"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Login Admin</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
