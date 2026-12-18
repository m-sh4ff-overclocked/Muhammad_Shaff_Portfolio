import { ArrowUpRight } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';

export function FooterSection() {
  return (
    <footer
      id="profiles"
      className="relative z-10 max-w-6xl mx-auto px-6 py-14 border-t border-black/8 dark:border-white/8"
    >
      <div className="rounded-2xl p-6 bg-white/75 dark:bg-[#0B0C0F]/75 border border-black/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <p className="font-display text-lg font-semibold text-[#141416] dark:text-[#F4F4F6]">
            {PROFILE.name}
          </p>
          <p className="mt-1 text-xs text-[#52525B] dark:text-[#A1A1AA]">
            {PROFILE.handle} · {PROFILE.university} · {PROFILE.location}
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm font-medium">
          <a
            href={PROFILE.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#141416] dark:text-[#F4F4F6] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap"
          >
            <span>GitHub</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </a>

          <a
            href={PROFILE.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#141416] dark:text-[#F4F4F6] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap"
          >
            <span>LinkedIn</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
