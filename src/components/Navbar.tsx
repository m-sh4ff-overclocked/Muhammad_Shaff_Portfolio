import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { PROFILE } from '../data/portfolioData';
import { MonogramMark } from './MonogramMark';

const NAV_ITEMS = [
  { label: 'Introduction', href: '#introduction' },
  { label: 'Story', href: '#story' },
  { label: 'Skills', href: '#skills' },
  { label: 'Certifications', href: '#credentials' },
  { label: 'Work', href: '#work' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-[#F8F8F6]/75 dark:bg-[#080610]/75 border-b border-amber-600/30 dark:border-amber-400/35 shadow-sm shadow-amber-500/5">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark + Custom Monogram */}
        <a
          href="#introduction"
          className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-[#141416] dark:text-[#F4F4F6] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-sm"
        >
          <MonogramMark className="w-6 h-6 shrink-0" accentColor="#3B82F6" />
          <span>{PROFILE.handle}</span>
        </a>

        {/* Zone 2: 4 Clean Single-Line Nav Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52525B] dark:text-[#A1A1AA]">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="hover:text-[#141416] dark:hover:text-[#F4F4F6] transition-colors duration-150 whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#profiles"
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-medium rounded-md bg-[#141416] text-white dark:bg-[#F4F4F6] dark:text-[#050505] hover:opacity-90 transition-opacity duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
          >
            Profiles
          </a>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#141416] dark:text-[#F4F4F6] border border-amber-600/35 dark:border-amber-400/40"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-amber-600/30 dark:border-amber-400/35 backdrop-blur-xl bg-[#F8F8F6]/95 dark:bg-[#0c0915]/95 px-6 py-4 flex flex-col gap-3">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="py-2 text-sm font-medium text-[#141416] dark:text-[#F4F4F6] whitespace-nowrap"
            >
              {item.label}
            </a>
          ))}
          <a
            href="#profiles"
            onClick={() => setMobileOpen(false)}
            className="mt-1 inline-flex items-center justify-center px-4 py-2.5 text-xs font-medium rounded-md bg-[#141416] text-white dark:bg-[#F4F4F6] dark:text-[#050505] whitespace-nowrap"
          >
            Profiles
          </a>
        </div>
      )}
    </header>
  );
}
