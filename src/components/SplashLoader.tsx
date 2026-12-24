interface SplashLoaderProps {
  message?: string;
}

export function SplashLoader({ message = 'Menyiapkan cuaca & jam digital...' }: SplashLoaderProps) {
  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#050816] px-6 text-white"
      role="status"
      aria-live="polite"
    >
      {/* Drifting colorful neon aurora orbs */}
      <div
        className="animate-aurora-a pointer-events-none absolute -left-24 top-1/4 h-80 w-80 rounded-full opacity-55 blur-[90px]"
        style={{ background: 'radial-gradient(circle, #06b6d4 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="animate-aurora-b pointer-events-none absolute -right-20 bottom-1/4 h-96 w-96 rounded-full opacity-50 blur-[100px]"
        style={{ background: 'radial-gradient(circle, #ec4899 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="animate-aurora-a pointer-events-none absolute top-1/3 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full opacity-40 blur-[90px]"
        style={{ background: 'radial-gradient(circle, #8b5cf6 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      {/* Orbital neon rings around brand glyph */}
      <div className="relative flex h-32 w-32 items-center justify-center">
        <div
          className="animate-spin-slow absolute inset-0 rounded-full border-2 border-transparent"
          style={{
            borderTopColor: '#22d3ee',
            borderRightColor: '#a855f7',
            boxShadow: '0 0 28px rgba(34,211,238,0.45)',
          }}
        />
        <div
          className="animate-spin-reverse absolute inset-3 rounded-full border-2 border-transparent"
          style={{
            borderBottomColor: '#ec4899',
            borderLeftColor: '#fde047',
            boxShadow: '0 0 24px rgba(236,72,153,0.45)',
          }}
        />
        <div className="animate-float flex h-20 w-20 items-center justify-center overflow-hidden rounded-3xl border border-cyan-200/35 bg-[#081125] shadow-[0_0_32px_rgba(34,211,238,0.5)]">
          <img
            src={`${import.meta.env.BASE_URL}icon-logo.png`}
            alt="Logo Langit"
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      {/* Animated neon wordmark */}
      <h1 className="animate-neon-text mt-7 font-display text-4xl font-bold tracking-tight">
        Langit
      </h1>
      <p className="mt-2 text-sm text-white/75">{message}</p>

      {/* Smooth glowing loading progress bar */}
      <div className="relative mt-6 h-1.5 w-56 overflow-hidden rounded-full bg-white/12">
        <div className="animate-loading-bar animate-neon-bg absolute inset-y-0 w-1/2 rounded-full shadow-[0_0_18px_rgba(56,189,248,0.85)]" />
      </div>
      <p className="mt-4 text-xs font-medium tracking-wide text-white/55">
        by <span className="text-cyan-200">devafanky</span>
      </p>
    </div>
  );
}
