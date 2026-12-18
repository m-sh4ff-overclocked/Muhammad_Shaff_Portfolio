import { STORY_CONTENT } from '../data/portfolioData';
import { CastleCornerBrackets } from './CastleCornerBrackets';

export function StorySection() {
  return (
    <section
      id="story"
      className="relative z-10 max-w-6xl mx-auto px-6 py-16 md:py-24 border-t border-amber-600/25 dark:border-amber-400/30"
    >
      <div className="relative max-w-3xl rounded-2xl p-6 sm:p-9 backdrop-blur-md bg-white/60 dark:bg-[#0c0915]/68 border border-amber-600/35 dark:border-amber-400/40 shadow-[0_4px_28px_rgba(0,0,0,0.06),0_0_18px_rgba(245,158,11,0.09)] dark:shadow-[0_4px_34px_rgba(0,0,0,0.7),0_0_22px_rgba(245,158,11,0.14)] overflow-hidden">
        <CastleCornerBrackets />
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141416] dark:text-[#F4F4F6] text-balance">
          {STORY_CONTENT.heading}
        </h2>

        <div className="mt-6 space-y-5 text-sm sm:text-base text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
          {STORY_CONTENT.paragraphs.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </div>
      </div>
    </section>
  );
}
