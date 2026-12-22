import { useEffect, useRef } from 'react';
import type { SkyTheme } from '../types/weather';

interface AtmosphericSkyProps {
  theme: SkyTheme;
  isRedNight?: boolean;
}

const SKY_GRADIENTS: Record<SkyTheme, string> = {
  'clear-day': 'linear-gradient(180deg, #1b5fa7 0%, #2d7ec8 42%, #59a2dc 100%)',
  'clear-night': 'linear-gradient(180deg, #070e1d 0%, #101e38 48%, #1d2f4f 100%)',
  'partly-cloudy-day': 'linear-gradient(180deg, #2b5482 0%, #4b7399 48%, #7393ad 100%)',
  'partly-cloudy-night': 'linear-gradient(180deg, #0c1424 0%, #1c273b 52%, #2f3e56 100%)',
  'cloudy-day': 'linear-gradient(180deg, #3c4d60 0%, #56697e 48%, #6d8094 100%)',
  'cloudy-night': 'linear-gradient(180deg, #0f1622 0%, #1f2937 52%, #313d4f 100%)',
  'rain-day': 'linear-gradient(180deg, #233345 0%, #33485e 48%, #475d72 100%)',
  'rain-night': 'linear-gradient(180deg, #0a121d 0%, #162233 48%, #223247 100%)',
  thunderstorm: 'linear-gradient(180deg, #111521 0%, #1f2638 45%, #2f384e 100%)',
  dusk: 'linear-gradient(180deg, #1e2a4a 0%, #524264 46%, #8e6163 100%)',
};

export function AtmosphericSky({ theme, isRedNight = false }: AtmosphericSkyProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const isRain =
      theme === 'rain-day' || theme === 'rain-night' || theme === 'thunderstorm';
    const isNight =
      theme === 'clear-night' ||
      theme === 'partly-cloudy-night' ||
      theme === 'rain-night' ||
      theme === 'cloudy-night';
    const isCloudy =
      theme === 'cloudy-day' ||
      theme === 'cloudy-night' ||
      theme === 'partly-cloudy-day' ||
      theme === 'partly-cloudy-night' ||
      isRain;

    const raindrops = isRain
      ? Array.from({ length: theme === 'thunderstorm' ? 115 : 78 }, () => ({
          x: Math.random() * (width + 120) - 60,
          y: Math.random() * height,
          len: 14 + Math.random() * 22,
          speed: 9 + Math.random() * 11,
          alpha: 0.14 + Math.random() * 0.24,
        }))
      : [];

    const stars = isNight
      ? Array.from({ length: 82 }, () => ({
          x: Math.random() * width,
          y: Math.random() * height * 0.72,
          r: 0.6 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          speed: 0.008 + Math.random() * 0.015,
        }))
      : [];

    const wisps = isCloudy
      ? Array.from({ length: 7 }, (_, i) => ({
          x: (i / 7) * width * 1.2 - width * 0.1,
          y: 60 + Math.random() * height * 0.45,
          rx: 180 + Math.random() * 260,
          ry: 65 + Math.random() * 75,
          speed: 0.12 + Math.random() * 0.18,
          alpha: isNight ? 0.045 : 0.085,
        }))
      : [];

    let flashAlpha = 0;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);

      if (isRedNight) {
        return;
      }

      // Soft celestial glow for clear day/dusk/night
      if (theme === 'clear-day' || theme === 'partly-cloudy-day') {
        const g = ctx.createRadialGradient(width * 0.82, height * 0.12, 10, width * 0.82, height * 0.12, width * 0.42);
        g.addColorStop(0, 'rgba(255, 244, 214, 0.34)');
        g.addColorStop(0.35, 'rgba(255, 232, 185, 0.12)');
        g.addColorStop(1, 'rgba(255, 232, 185, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      } else if (theme === 'dusk') {
        const g = ctx.createRadialGradient(width * 0.72, height * 0.42, 10, width * 0.72, height * 0.42, width * 0.48);
        g.addColorStop(0, 'rgba(255, 184, 130, 0.28)');
        g.addColorStop(1, 'rgba(255, 140, 100, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      } else if (theme === 'clear-night') {
        const g = ctx.createRadialGradient(width * 0.8, height * 0.15, 6, width * 0.8, height * 0.15, width * 0.28);
        g.addColorStop(0, 'rgba(219, 234, 254, 0.18)');
        g.addColorStop(1, 'rgba(219, 234, 254, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      // Twinkling stars
      for (const s of stars) {
        const twinkle = prefersReduced ? 0.65 : 0.35 + 0.65 * Math.sin(t * 0.002 * (s.speed * 60) + s.phase);
        ctx.fillStyle = `rgba(255, 255, 255, ${twinkle * 0.65})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft atmospheric cloud wisps
      for (const w of wisps) {
        if (!prefersReduced) {
          w.x += w.speed;
          if (w.x - w.rx > width) w.x = -w.rx;
        }
        const g = ctx.createRadialGradient(w.x, w.y, 12, w.x, w.y, w.rx);
        g.addColorStop(0, `rgba(255, 255, 255, ${w.alpha})`);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.scale(1, w.ry / w.rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, w.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Slanted rain streaks
      if (raindrops.length > 0) {
        ctx.lineCap = 'round';
        for (const r of raindrops) {
          if (!prefersReduced) {
            r.y += r.speed;
            r.x -= r.speed * 0.14;
            if (r.y > height + 30 || r.x < -60) {
              r.y = -30 - Math.random() * 80;
              r.x = Math.random() * (width + 140);
            }
          }
          ctx.strokeStyle = `rgba(219, 234, 254, ${r.alpha})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - r.len * 0.14, r.y + r.len);
          ctx.stroke();
        }
      }

      // Occasional subtle thunderstorm distant flash
      if (theme === 'thunderstorm' && !prefersReduced) {
        if (Math.random() < 0.0022 && flashAlpha <= 0.01) {
          flashAlpha = 0.16;
        }
        if (flashAlpha > 0.005) {
          ctx.fillStyle = `rgba(224, 242, 254, ${flashAlpha})`;
          ctx.fillRect(0, 0, width, height);
          flashAlpha *= 0.88;
        }
      }

      if (!prefersReduced) {
        animId = window.requestAnimationFrame(draw);
      }
    };

    animId = window.requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(animId);
    };
  }, [theme, isRedNight]);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden transition-colors duration-700"
      style={{
        background: isRedNight
          ? 'radial-gradient(circle at 50% 35%, #200404 0%, #070000 72%)'
          : SKY_GRADIENTS[theme],
      }}
      aria-hidden="true"
    >
      {/* Colorful animated neon aurora orbs */}
      {!isRedNight && (
        <>
          <div
            className="animate-aurora-a pointer-events-none absolute -left-24 top-12 h-[28rem] w-[28rem] rounded-full opacity-40 blur-[110px]"
            style={{ background: 'radial-gradient(circle, #22d3ee 0%, transparent 70%)' }}
          />
          <div
            className="animate-aurora-b pointer-events-none absolute -right-24 top-1/4 h-[30rem] w-[30rem] rounded-full opacity-35 blur-[115px]"
            style={{ background: 'radial-gradient(circle, #ec4899 0%, transparent 70%)' }}
          />
          <div
            className="animate-aurora-a pointer-events-none absolute bottom-0 left-1/3 h-[26rem] w-[26rem] rounded-full opacity-35 blur-[110px]"
            style={{ background: 'radial-gradient(circle, #8b5cf6 0%, transparent 70%)' }}
          />
          <div
            className="animate-aurora-b pointer-events-none absolute -bottom-16 right-1/4 h-72 w-72 rounded-full opacity-25 blur-[95px]"
            style={{ background: 'radial-gradient(circle, #34d399 0%, transparent 70%)' }}
          />
        </>
      )}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {/* Subtle measured scrim for crisp WCAG AA legibility on all skies */}
      {!isRedNight && (
        <div
          className="absolute inset-0"
          style={{
            background:
              theme === 'clear-day' || theme === 'partly-cloudy-day'
                ? 'linear-gradient(180deg, rgba(8,14,34,0.34) 0%, rgba(8,14,34,0.38) 55%, rgba(8,14,34,0.48) 100%)'
                : 'linear-gradient(180deg, rgba(4,8,20,0.2) 0%, rgba(4,8,20,0.34) 100%)',
          }}
        />
      )}
    </div>
  );
}
