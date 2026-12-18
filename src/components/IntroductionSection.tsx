import { ArrowUpRight, Moon, Sun } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';
import { CastleCornerBrackets } from './CastleCornerBrackets';
import { MonogramMark } from './MonogramMark';

interface IntroductionSectionProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export function IntroductionSection({ isDark, onToggleTheme }: IntroductionSectionProps) {
  return (
    <section
      id="introduction"
      className="relative z-10 max-w-6xl mx-auto px-6 pt-20 pb-20 md:pt-28 md:pb-24"
    >
      <div className="relative max-w-3xl rounded-2xl p-6 sm:p-9 backdrop-blur-md bg-white/60 dark:bg-[#0c0915]/68 border border-amber-600/35 dark:border-amber-400/40 shadow-[0_4px_28px_rgba(0,0,0,0.06),0_0_18px_rgba(245,158,11,0.09)] dark:shadow-[0_4px_34px_rgba(0,0,0,0.7),0_0_22px_rgba(245,158,11,0.14)] overflow-hidden">
        <CastleCornerBrackets />
        <div className="flex items-center gap-3 mb-6">
          <MonogramMark className="w-8 h-8 text-[#141416] dark:text-[#F4F4F6]" accentColor="#3B82F6" />
          <p className="text-xs font-medium tracking-wide text-[#52525B] dark:text-[#A1A1AA]">
            {PROFILE.handle}
          </p>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl md:text-[3.5rem] font-semibold tracking-tight leading-[1.06] text-[#141416] dark:text-[#F4F4F6]">
          {PROFILE.introHeadline}
        </h1>

        <p className="mt-4 text-base sm:text-xl leading-relaxed text-[#52525B] dark:text-[#A1A1AA] max-w-[54ch]">
          {PROFILE.introSubline}
        </p>

        <div className="mt-8 flex flex-nowrap items-center gap-2.5 sm:gap-5">
          <a
            href={PROFILE.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#141416] dark:text-[#F4F4F6] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span>GitHub</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </a>

          <a
            href={PROFILE.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#141416] dark:text-[#F4F4F6] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span>LinkedIn</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mint surface' : 'Switch to dark magma surface'}
            className={`inline-flex items-center justify-center min-w-[82px] ${
              isDark ? 'gap-2' : 'gap-0.5'
            } px-2.5 sm:px-3 py-2 text-xs font-medium rounded-md border border-amber-600/35 dark:border-amber-400/40 text-[#52525B] dark:text-[#A1A1AA] hover:text-[#141416] dark:hover:text-[#F4F4F6] bg-white/80 dark:bg-[#14161B]/90 transition-colors duration-150 whitespace-nowrap shrink-0 shadow-sm`}
          >
            {isDark ? <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            <span>{isDark ? 'Mint' : 'Magma'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
