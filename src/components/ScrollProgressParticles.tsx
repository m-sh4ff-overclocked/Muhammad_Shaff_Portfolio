import { useEffect, useRef } from 'react';

interface ScrollProgressParticlesProps {
  accentHex: string;
  isDark: boolean;
}

interface Fragment {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
}

export function ScrollProgressParticles({ accentHex, isDark }: ScrollProgressParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const accentRef = useRef(accentHex);
  const darkRef = useRef(isDark);
  const draggingRef = useRef(false);

  useEffect(() => {
    accentRef.current = accentHex;
  }, [accentHex]);

  useEffect(() => {
    darkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    const height = 28;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let lastScrollY = window.scrollY;
    let scrollVelocity = 0;
    const fragments: Fragment[] = [];

    const onScroll = () => {
      const currentY = window.scrollY;
      const delta = Math.abs(currentY - lastScrollY);
      lastScrollY = currentY;
      scrollVelocity = Math.min(36, scrollVelocity + delta * 0.45);

      if (!prefersReducedMotion && delta > 1.5) {
        const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const progress = Math.min(1, Math.max(0, currentY / docHeight));
        const headX = progress * width;
        const burstCount = Math.min(7, Math.ceil(delta / 8));
        for (let i = 0; i < burstCount; i++) {
          fragments.push({
            x: headX - Math.random() * 28,
            y: 2 + Math.random() * 3,
            vx: (Math.random() - 0.5) * 2.6,
            vy: 0.45 + Math.random() * 1.4,
            size: 2 + Math.floor(Math.random() * 3),
            life: 1,
          });
        }
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('scroll', onScroll, { passive: true });

    let rafId = 0;

    const draw = () => {
      scrollVelocity *= 0.88;
      const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / docHeight));
      const fillWidth = progress * width;

      ctx.clearRect(0, 0, width, height);

      // Subtle background track
      ctx.fillStyle = darkRef.current ? 'rgba(255,255,255,0.08)' : 'rgba(20,20,22,0.08)';
      ctx.fillRect(0, 0, width, 2);

      // Fragmenting active progress bar: splits into spaced blocks when scrolling fast, solid at rest
      ctx.fillStyle = accentRef.current;
      if (scrollVelocity > 3 && !prefersReducedMotion) {
        const blockW = 8;
        const gap = Math.min(6, scrollVelocity * 0.16);
        for (let x = 0; x < fillWidth; x += blockW + gap) {
          const jitterY = Math.random() * Math.min(2.5, scrollVelocity * 0.08);
          ctx.fillRect(x, jitterY, Math.min(blockW, fillWidth - x), 2.5);
        }
      } else {
        ctx.fillRect(0, 0, fillWidth, 2.5);
      }

      // Drifting particle fragments
      for (let i = fragments.length - 1; i >= 0; i--) {
        const f = fragments[i];
        f.x += f.vx;
        f.y += f.vy;
        f.life -= 0.035;
        if (f.life <= 0 || f.y > height) {
          fragments.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, f.life * 0.9);
        ctx.fillStyle = accentRef.current;
        ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
        ctx.globalAlpha = 1;
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const scrubTo = (clientX: number) => {
    const ratio = Math.min(1, Math.max(0, clientX / window.innerWidth));
    const docHeight = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: ratio * docHeight, behavior: 'auto' });
  };

  return (
    <div
      className="fixed top-0 left-0 right-0 z-50 h-7 cursor-ew-resize select-none"
      role="slider"
      aria-label="Reading progress scrubber"
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0}
      onPointerDown={(e) => {
        draggingRef.current = true;
        scrubTo(e.clientX);
      }}
      onPointerMove={(e) => {
        if (draggingRef.current) scrubTo(e.clientX);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
      onKeyDown={(e) => {
        const step = window.innerHeight * 0.4;
        if (e.key === 'ArrowRight') window.scrollBy({ top: step, behavior: 'smooth' });
        if (e.key === 'ArrowLeft') window.scrollBy({ top: -step, behavior: 'smooth' });
      }}
    >
      <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />
    </div>
  );
}
