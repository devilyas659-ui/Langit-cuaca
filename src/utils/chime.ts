/**
 * Synthesize a soft iOS-inspired chime using Web Audio API (no external audio files).
 */
export function playGentleChime(repeat = 2): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const notes = [587.33, 880, 1174.66]; // D5, A5, D6 calm triad
    const now = ctx.currentTime;

    for (let r = 0; r < repeat; r++) {
      const cycleStart = now + r * 1.15;
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, cycleStart + idx * 0.14);

        gain.gain.setValueAtTime(0.0001, cycleStart + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(
          0.14,
          cycleStart + idx * 0.14 + 0.04
        );
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          cycleStart + idx * 0.14 + 0.85
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(cycleStart + idx * 0.14);
        osc.stop(cycleStart + idx * 0.14 + 0.9);
      });
    }

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, repeat * 1300 + 1000);
  } catch {
    // Ignore autoplay restrictions gracefully
  }
}
