import { ArrowLeft, ArrowRight, ArrowUpRight, Award } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CERTIFICATES } from '../data/portfolioData';

export function CertificationsSolitaire() {
  const total = CERTIFICATES.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);

  const deckRef = useRef<HTMLDivElement | null>(null);
  const lastStepTimeRef = useRef(0);
  const dragStartRef = useRef<{ x: number; active: boolean; moved: boolean }>({
    x: 0,
    active: false,
    moved: false,
  });

  const stepBy = useCallback(
    (delta: number) => {
      const now = Date.now();
      if (now - lastStepTimeRef.current < 170) return;
      lastStepTimeRef.current = now;
      setActiveIndex((prev) => (prev + delta + total) % total);
    },
    [total]
  );

  useEffect(() => {
    const el = deckRef.current;
    if (!el) return;

    let wheelAccum = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(primaryDelta) < 2) return;

      e.preventDefault();
      wheelAccum += primaryDelta;

      if (Math.abs(wheelAccum) >= 38) {
        stepBy(wheelAccum > 0 ? 1 : -1);
        wheelAccum = 0;
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [stepBy]);

  const half = Math.floor(total / 2);
  const activeCert = CERTIFICATES[activeIndex];

  return (
    <section
      id="credentials"
      className="relative z-10 max-w-6xl mx-auto px-6 py-20 md:py-28 border-t border-black/8 dark:border-white/8"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl rounded-2xl p-5 sm:p-6 bg-white/75 dark:bg-[#0B0C0F]/75 border border-black/8 dark:border-white/10">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141416] dark:text-[#F4F4F6] text-balance">
            Certifications
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
            Certificates I&apos;ve earned so far. Scroll or swipe through them, and click one to verify it.
          </p>
        </div>

        {/* Minimal Corner Arrow Controls (Counter removed) */}
        <div className="flex items-center gap-2 shrink-0 self-end">
          <button
            type="button"
            onClick={() => stepBy(-1)}
            aria-label="Deal card left"
            className="inline-flex items-center justify-center w-10 h-10 rounded-md border border-black/12 dark:border-white/15 bg-white/90 dark:bg-[#111215] text-[#141416] dark:text-[#F4F4F6] hover:border-[#3B82F6] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => stepBy(1)}
            aria-label="Deal card right"
            className="inline-flex items-center justify-center w-10 h-10 rounded-md border border-black/12 dark:border-white/15 bg-white/90 dark:bg-[#111215] text-[#141416] dark:text-[#F4F4F6] hover:border-[#3B82F6] transition-colors"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Continuous Unified Solitaire Cascade (strictly 3 visible cards) */}
      <div
        ref={deckRef}
        tabIndex={0}
        aria-label="Swappable certifications deck"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            stepBy(1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            stepBy(-1);
          }
        }}
        onPointerDown={(e) => {
          dragStartRef.current = { x: e.clientX, active: true, moved: false };
        }}
        onPointerMove={(e) => {
          if (!dragStartRef.current.active) return;
          const dx = e.clientX - dragStartRef.current.x;
          if (Math.abs(dx) > 8) dragStartRef.current.moved = true;
          setDragOffset(Math.max(-130, Math.min(130, dx * 0.55)));
        }}
        onPointerUp={(e) => {
          if (!dragStartRef.current.active) return;
          const dx = e.clientX - dragStartRef.current.x;
          dragStartRef.current.active = false;
          setDragOffset(0);
          if (dx <= -40) stepBy(1);
          else if (dx >= 40) stepBy(-1);
        }}
        onPointerCancel={() => {
          dragStartRef.current.active = false;
          setDragOffset(0);
        }}
        style={{ touchAction: 'pan-y', perspective: '1200px' }}
        className="relative h-[420px] sm:h-[465px] flex items-center justify-center overflow-hidden select-none rounded-2xl border border-black/8 dark:border-white/10 bg-[#EFECE6]/45 dark:bg-[#090A0D]/70 px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
      >
        {CERTIFICATES.map((cert, idx) => {
          const raw = (idx - activeIndex + total) % total;
          const offset = raw > half ? raw - total : raw;
          const absOffset = Math.abs(offset);
          const isCenter = offset === 0;
          const isVisible = absOffset <= 1;

          const x = offset * 265 + dragOffset * (isCenter ? 1 : 0.65);
          const y = absOffset === 0 ? -Math.abs(dragOffset) * 0.08 : 14;
          const scale = absOffset === 0 ? 1 : absOffset === 1 ? 0.85 : 0.72;
          const rotateZ = isCenter ? dragOffset * 0.03 : offset * 4.5;
          const rotateY = isCenter ? 0 : offset * -7;
          const opacity = absOffset === 0 ? 1 : absOffset === 1 ? 0.82 : 0;
          const zIndex = isCenter ? 30 : absOffset === 1 ? 20 : 0;

          return (
            <motion.div
              key={cert.id}
              initial={false}
              animate={{
                x,
                y,
                scale,
                rotateZ,
                rotateY,
                opacity,
              }}
              transition={{
                type: 'spring',
                stiffness: 185,
                damping: 25,
                mass: 1.0,
              }}
              style={{
                zIndex,
                pointerEvents: isVisible ? 'auto' : 'none',
              }}
              className="absolute w-[86%] max-w-[445px] h-[345px] sm:h-[385px]"
            >
              {isCenter ? (
                <a
                  href={cert.verifyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (dragStartRef.current.moved) {
                      e.preventDefault();
                      dragStartRef.current.moved = false;
                    }
                  }}
                  className="group w-full h-full rounded-2xl border bg-white dark:bg-[#111319] shadow-2xl dark:shadow-black/80 overflow-hidden flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
                  style={{ borderColor: cert.accentHex }}
                >
                  {cert.imageSrc ? (
                    <>
                      <div className="relative flex-1 overflow-hidden bg-white flex items-center justify-center p-2">
                        <img
                          src={cert.imageSrc}
                          alt={`${cert.title} — ${cert.issuer}`}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-full h-full object-contain pointer-events-none"
                        />
                      </div>
                      <div className="px-5 py-3.5 border-t border-black/8 dark:border-white/10 bg-white dark:bg-[#111319] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-[#141416] dark:text-[#F4F4F6] truncate">
                            {cert.title}
                          </p>
                          <p className="text-[11px] text-[#52525B] dark:text-[#A1A1AA] truncate">
                            {cert.issuer}
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            {cert.category}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] group-hover:translate-x-0.5 transition-transform shrink-0 whitespace-nowrap">
                          <span>See Credentials</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="p-6 sm:p-7 h-full flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-4">
                          <span
                            className="h-1 w-12 rounded-full"
                            style={{ backgroundColor: cert.accentHex }}
                          />
                          <Award
                            className="w-4 h-4 text-[#52525B] dark:text-[#A1A1AA]"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-5 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
                          {cert.issuer}
                          <span aria-hidden="true" className="mx-2">·</span>
                          {cert.category}
                        </p>
                        <h3 className="mt-2 font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#141416] dark:text-[#F4F4F6]">
                          {cert.title}
                        </h3>
                        <p className="mt-3 text-xs font-mono-tabular text-[#52525B] dark:text-[#A1A1AA] break-all">
                          ID: {cert.credentialCode}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
                        <span className="text-xs text-[#52525B] dark:text-[#A1A1AA]">
                          Official Record
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap">
                          <span>See Credentials</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  )}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => stepBy(offset)}
                  aria-label={`Bring ${cert.title} into focus`}
                  className="w-full h-full text-left rounded-2xl border border-black/12 dark:border-white/12 bg-white/90 dark:bg-[#111319]/92 shadow-lg dark:shadow-black/60 overflow-hidden flex flex-col justify-between cursor-pointer hover:border-[#3B82F6]/60 transition-colors"
                >
                  {cert.imageSrc && (
                    <div className="flex-1 w-full bg-white overflow-hidden flex items-center justify-center p-2">
                      <img
                        src={cert.imageSrc}
                        alt=""
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="w-full h-full object-contain pointer-events-none opacity-90"
                      />
                    </div>
                  )}
                  <div className="px-4 py-3 border-t border-black/8 dark:border-white/10">
                    <span className="block text-[11px] font-medium text-[#52525B] dark:text-[#A1A1AA] truncate">
                      {cert.issuer}
                    </span>
                    <span className="block mt-0.5 font-display text-sm font-semibold text-[#141416] dark:text-[#F4F4F6] truncate">
                      {cert.title}
                    </span>
                  </div>
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Distinct Editorial Takeaway for the Currently Displayed Certificate + Casual In-Progress Line */}
      <div className="mt-6 rounded-2xl p-5 sm:p-6 bg-white/75 dark:bg-[#0B0C0F]/75 border border-black/8 dark:border-white/10">
        <AnimatePresence mode="wait">
          <motion.p
            key={activeCert.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="font-editorial text-lg sm:text-xl leading-relaxed text-[#141416] dark:text-[#F4F4F6] min-h-[168px] sm:min-h-0 whitespace-pre-line"
          >
            {activeCert.takeaway}
          </motion.p>
        </AnimatePresence>

        <p className="mt-4 pt-4 border-t border-black/8 dark:border-white/10 text-xs sm:text-sm text-[#52525B] dark:text-[#A1A1AA]">
          Currently working through a LangChain course and two security ones.
        </p>
      </div>
    </section>
  );
}
