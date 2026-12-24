import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex min-h-[36px] items-center gap-1.5 font-medium text-emerald-200 transition hover:text-white whitespace-nowrap shrink-0'
            : 'inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-cyan-200/25 bg-white/12 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20 whitespace-nowrap shrink-0'
        }
      >
        <Download className="h-3.5 w-3.5" />
        <span>{isInstallable ? 'Install Aplikasi' : 'Pasang di HP'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cara pasang aplikasi Langit"
        >
          <div
            className="animate-fade-up w-full max-w-sm rounded-3xl p-[1.5px] animate-neon-bg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rounded-[1.45rem] bg-[#080d1e]/95 p-6 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={`${import.meta.env.BASE_URL}icon-logo.png`}
                    alt="Logo Langit"
                    className="h-12 w-12 rounded-2xl border border-white/15 object-cover shadow-lg"
                  />
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">
                      Pasang Langit di HP
                    </h3>
                    <p className="text-xs text-white/60">
                      by devafanky
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white/65 hover:bg-white/10 hover:text-white"
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isIOS ? (
                <ol className="mt-4 space-y-2.5 text-sm text-white/85">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-cyan-200">1.</span>
                    <span>
                      Ketuk ikon <strong>Bagikan</strong>{' '}
                      <Share className="inline h-3.5 w-3.5 text-cyan-200" /> di bilah Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-cyan-200">2.</span>
                    <span>
                      Geser ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-cyan-200">3.</span>
                    <span>Ketuk <strong>Tambah</strong> — logo Langit akan muncul di beranda.</span>
                  </li>
                </ol>
              ) : (
                <ol className="mt-4 space-y-2.5 text-sm text-white/85">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-cyan-200">1.</span>
                    <span>
                      Buka menu titik tiga (<strong>⋮</strong>) di pojok kanan atas Chrome.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-cyan-200">2.</span>
                    <span>
                      Pilih <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-cyan-200">3.</span>
                    <span>
                      Konfirmasi <Smartphone className="inline h-3.5 w-3.5 text-emerald-300" /> — aplikasi berjalan layar penuh seperti APK asli!
                    </span>
                  </li>
                  <li className="pt-1 text-xs text-amber-200/90">
                    Catatan: kalau dibuka dari dalam WhatsApp atau aplikasi lain, ketuk <strong>⋮ → Buka di Chrome</strong> dulu supaya tombol <strong>Instal aplikasi</strong> muncul.
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-white text-xs font-semibold text-slate-900 transition hover:bg-white/90"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
