import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Clock, CloudRain, Loader2, Radar, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { formatClockParts, formatCityDate } from '../utils/weatherCodes';
import { useNow } from '../hooks/useNow';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  isAdminMode?: boolean;
  externalNotice?: string | null;
  onCancelAdminMode?: () => void;
  onContinueAsGuest?: () => void;
}

export function LoginScreen({
  isAdminMode = false,
  externalNotice = null,
  onCancelAdminMode,
  onContinueAsGuest,
}: LoginScreenProps) {
  const nowEpochMs = useNow();
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const parts = formatClockParts(nowEpochMs, localTz, true);
  const dateText = formatCityDate(nowEpochMs, localTz);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    const attemptSignIn = () => signInWithPopup(auth, googleProvider);
    try {
      try {
        await attemptSignIn();
      } catch (firstErr) {
        const firstCode = (firstErr as { code?: string })?.code ?? '';
        if (firstCode === 'auth/network-request-failed') {
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          await attemptSignIn();
        } else {
          throw firstErr;
        }
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      console.error('Google Sign-In error:', code, err);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Login dibatalkan. Silakan coba lagi untuk masuk.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Popup login diblokir browser. Izinkan popup lalu klik Masuk kembali.');
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg(
          `Domain belum diizinkan di Firebase (${host}). Tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg(
          'Koneksi ke server Google terputus (auth/network-request-failed). Periksa internet, matikan ad-blocker/VPN sementara, lalu coba klik Masuk lagi.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMsg('Login Google belum diaktifkan di Firebase Authentication.');
      } else {
        setErrorMsg(
          code
            ? `Gagal masuk dengan Google (${code}).`
            : 'Gagal masuk dengan Google. Periksa koneksi lalu coba lagi.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#050816] px-4 py-10 text-white">
      {/* Vivid animated neon aurora background */}
      <div
        className="animate-aurora-a pointer-events-none absolute -left-24 -top-16 h-[28rem] w-[28rem] rounded-full opacity-55 blur-[110px]"
        style={{ background: 'radial-gradient(circle, #06b6d4 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="animate-aurora-b pointer-events-none absolute -right-24 top-1/4 h-[30rem] w-[30rem] rounded-full opacity-50 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #ec4899 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="animate-aurora-a pointer-events-none absolute bottom-0 left-1/3 h-[26rem] w-[26rem] rounded-full opacity-45 blur-[110px]"
        style={{ background: 'radial-gradient(circle, #8b5cf6 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="animate-aurora-b pointer-events-none absolute -bottom-16 right-1/4 h-72 w-72 rounded-full opacity-35 blur-[95px]"
        style={{ background: 'radial-gradient(circle, #10b981 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      {/* Animated neon border wrapper */}
      <div className="animate-fade-up relative w-full max-w-md rounded-[2.2rem] p-[1.5px] animate-neon-bg shadow-[0_0_60px_-14px_rgba(139,92,246,0.65)]">
        <div className="flex flex-col items-center rounded-[2.1rem] bg-[#080d1e]/88 px-7 py-9 text-center backdrop-blur-3xl sm:px-9">
          {/* Live Neon Floating App Logo */}
          <div className="animate-float relative h-24 w-24 overflow-hidden rounded-3xl border border-cyan-200/35 bg-[#081125] shadow-[0_0_38px_rgba(56,189,248,0.5)]">
            <img
              src={`${import.meta.env.BASE_URL}icon-logo.png`}
              alt="Logo Langit"
              className="h-full w-full object-cover"
            />
          </div>

          {/* Live ticking preview clock */}
          <p className="mt-5 font-mono text-4xl font-semibold tracking-tight text-white neon-glow-text tabular-nums">
            {parts.hour}:{parts.minute}
            <span className="ml-1 text-lg text-cyan-200/80">{parts.second}</span>
          </p>
          <p className="mt-1 text-xs text-white/65">{dateText}</p>

          <h1 className="animate-neon-text mt-5 font-display text-3xl font-bold tracking-tight">
            {isAdminMode ? 'Login Admin Langit' : 'Masuk ke Langit'}
          </h1>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/75">
            {isAdminMode
              ? 'Masuk dengan akun Google pemilik atau admin terdaftar untuk membuka kontrol penggunaan, pengguna, dan mode standby.'
              : 'Login aman dengan akun Google untuk menyinkronkan kota favorit, jam digital StandBy, alarm, dan prediksi hujan Anda.'}
          </p>

          {/* Compact feature highlights */}
          <div className="mt-6 grid w-full grid-cols-3 gap-2 text-center text-[11px] text-white/80">
            <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/6 py-3 px-2 border border-white/10">
              <CloudRain className="h-4 w-4 text-cyan-300" />
              <span>Hitung Mundur</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/6 py-3 px-2 border border-white/10">
              <Radar className="h-4 w-4 text-fuchsia-300" />
              <span>Radar Live</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/6 py-3 px-2 border border-white/10">
              <Clock className="h-4 w-4 text-amber-300" />
              <span>Jam StandBy</span>
            </div>
          </div>

          {/* Primary Google Sign-In button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={signingIn}
            className="animate-neon-bg mt-7 flex min-h-[50px] w-full items-center justify-center gap-3 rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-[0_0_28px_-6px_rgba(236,72,153,0.7)] transition hover:scale-[1.015] active:scale-[0.985] disabled:opacity-65"
          >
            {signingIn ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Memverifikasi akun...</span>
              </>
            ) : (
              <>
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                  <path
                    fill="#FFFFFF"
                    d="M21.35 11.1H12v3.2h5.35c-.25 1.4-1.6 4.1-5.35 4.1-3.22 0-5.85-2.66-5.85-5.95S8.78 6.5 12 6.5c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.96 14.55 3 12 3 7.03 3 3 7.03 3 12s4.03 9 9 9c5.2 0 8.65-3.65 8.65-8.8 0-.59-.06-1.04-.15-1.1z"
                  />
                </svg>
                <span>Masuk dengan Google</span>
              </>
            )}
          </button>

          {(errorMsg || externalNotice) && (
            <p
              className="mt-3 w-full break-words rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs leading-relaxed text-rose-200"
              role="alert"
            >
              {errorMsg || externalNotice}
            </p>
          )}

          {!isAdminMode && onContinueAsGuest && (
            <button
              type="button"
              onClick={onContinueAsGuest}
              className="mt-3 flex min-h-[44px] w-full items-center justify-center rounded-2xl border border-white/18 bg-white/8 px-4 text-xs font-semibold text-white/90 transition hover:bg-white/15"
            >
              Lanjut tanpa Login (Mode Tamu)
            </button>
          )}

          {isAdminMode && onCancelAdminMode && (
            <button
              type="button"
              onClick={onCancelAdminMode}
              className="mt-3 inline-flex min-h-[38px] items-center justify-center text-xs text-white/65 transition hover:text-white"
            >
              Kembali ke layar standby
            </button>
          )}

          <div className="mt-4 flex w-full justify-center">
            <PWAInstallButton />
          </div>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-white/55">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
            <span>Akses aman dengan autentikasi Google</span>
          </div>
          <p className="mt-2 text-[11px] text-white/45">
            by <span className="font-semibold text-cyan-200/85">devafanky</span>
          </p>
        </div>
      </div>
    </div>
  );
}
