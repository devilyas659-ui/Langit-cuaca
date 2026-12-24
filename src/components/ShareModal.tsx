import { useState } from 'react';
import { Check, Copy, Link2, MessageCircle, Share2, X } from 'lucide-react';
import type { CityLocation, RainCountdownInfo, WeatherDataset } from '../types/weather';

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

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  city: CityLocation;
  weather: WeatherDataset | null;
  countdown: RainCountdownInfo | null;
}

export function ShareModal({
  open,
  onClose,
  city,
  weather,
  countdown,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const shareUrl = `${getShareBaseUrl()}/?oleh=${CREATOR_NAME}&kota=${encodeURIComponent(city.id)}`;

  const tempText = weather ? `${Math.round(weather.current.temperature)}°C` : '';
  const rainText = countdown ? countdown.headline : 'Cek prediksi hujan akurat';
  const shareMessage = `Cek cuaca ${city.name} ${tempText ? `(${tempText})` : ''} · ${rainText} di aplikasi Langit by ${CREATOR_NAME}:`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(`${shareMessage}\n${shareUrl}`)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Langit by ${CREATOR_NAME}`,
          text: shareMessage,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    handleCopy();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Bagikan link aplikasi"
    >
      <div
        className="animate-fade-up relative w-full max-w-md rounded-t-3xl p-[1.5px] animate-neon-bg sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rounded-t-[1.45rem] bg-[#080d1e]/95 p-6 text-white sm:rounded-[1.45rem]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Link2 className="h-5 w-5 text-cyan-300" />
              <h2 className="font-display text-lg font-semibold text-white">
                Bagikan Link · {CREATOR_NAME}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
              aria-label="Tutup"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-white/70">
            Kirim tautan ini ke teman atau keluarga agar mereka bisa membuka cuaca {city.name}, hitung mundur hujan, dan jam digital StandBy buatan{' '}
            <span className="font-semibold text-cyan-200">{CREATOR_NAME}</span>.
          </p>

          {/* Share URL display */}
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-cyan-200/20 bg-white/6 p-2 pl-3.5">
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-cyan-100">
              {shareUrl}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-slate-900 transition hover:bg-white/90 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin</span>
                </>
              )}
            </button>
          </div>

          {/* Share action buttons */}
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-500/20 border border-emerald-400/35 px-4 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/30"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={handleNativeShare}
              className="animate-neon-bg inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold text-white transition hover:scale-[1.015]"
            >
              <Share2 className="h-4 w-4" />
              <span>Bagikan</span>
            </button>
          </div>

          <p className="mt-4 text-center text-[11px] text-white/50">
            Dibuat & dibagikan oleh {CREATOR_NAME}
          </p>
        </div>
      </div>
    </div>
  );
}
