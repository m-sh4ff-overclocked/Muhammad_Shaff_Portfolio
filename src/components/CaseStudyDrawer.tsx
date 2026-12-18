import { ArrowUpRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ProjectEntry } from '../types/portfolio';

interface CaseStudyDrawerProps {
  project: ProjectEntry | null;
  onClose: () => void;
}

export function CaseStudyDrawer({ project, onClose }: CaseStudyDrawerProps) {
  const [selectedBenchIdx, setSelectedBenchIdx] = useState(0);

  useEffect(() => {
    setSelectedBenchIdx(0);
  }, [project?.id]);

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  const activeBenchmark = project.benchmarks?.[selectedBenchIdx];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-study-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-pixel-safe="true"
        className="relative w-full max-w-2xl h-full overflow-y-auto bg-[#F8F8F6] dark:bg-[#0B0C0F] text-[#141416] dark:text-[#F4F4F6] border-l border-black/10 dark:border-white/10 px-6 sm:px-10 py-10"
      >
        {/* Minimal Corner Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close case study"
          className="fixed top-6 right-6 z-10 inline-flex items-center justify-center w-10 h-10 rounded-md border border-black/12 dark:border-white/15 bg-white/90 dark:bg-[#16181D]/90 text-[#141416] dark:text-[#F4F4F6] hover:border-[#3B82F6] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="pr-12">
          <p className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
            {project.kind}
            <span aria-hidden="true" className="mx-2">·</span>
            {project.role}
          </p>

          <h2
            id="case-study-title"
            className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-balance"
          >
            {project.title}
          </h2>

          <p className="mt-3 text-xs sm:text-sm text-[#52525B] dark:text-[#A1A1AA]">
            {project.focus}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            {project.repoUrl && (
              <a
                href={project.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#141416] text-white dark:bg-[#F4F4F6] dark:text-[#050505] hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>View Repository</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#141416] text-white dark:bg-[#F4F4F6] dark:text-[#050505] hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>Open Live Demo</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-black/10 dark:border-white/10 space-y-8">
          <div>
            <h3 className="font-display text-lg font-semibold">Why Build It</h3>
            <p className="mt-2.5 text-sm sm:text-base text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
              {project.whyBuilt}
            </p>
          </div>

          {project.benchmarks && activeBenchmark && (
            <div className="p-5 rounded-xl border border-black/10 dark:border-white/10 bg-[#EFECE6]/60 dark:bg-[#111215]">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <h3 className="font-display text-base font-semibold">
                  Selector Regime Explorer
                </h3>
                <span className="text-xs font-mono-tabular text-[#52525B] dark:text-[#A1A1AA]">
                  Routed Path: {activeBenchmark.selectedAlgo}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-black/5 dark:bg-white/5 mb-5">
                {project.benchmarks.map((bench, idx) => (
                  <button
                    key={bench.label}
                    type="button"
                    onClick={() => setSelectedBenchIdx(idx)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      selectedBenchIdx === idx
                        ? 'bg-white dark:bg-[#1E222A] text-[#141416] dark:text-[#F4F4F6] shadow-sm'
                        : 'text-[#52525B] dark:text-[#A1A1AA] hover:text-[#141416] dark:hover:text-[#F4F4F6]'
                    }`}
                  >
                    {bench.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3 text-xs font-mono-tabular">
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Adaptive Hybrid Path</span>
                    <span>{activeBenchmark.hybridMs.toFixed(2)} ms</span>
                  </div>
                  <div className="h-2 rounded-sm bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#3B82F6] transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((activeBenchmark.hybridMs / activeBenchmark.baselineMs) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1 text-[#52525B] dark:text-[#A1A1AA]">
                    <span>Fixed Single-Algorithm Baseline</span>
                    <span>{activeBenchmark.baselineMs.toFixed(2)} ms</span>
                  </div>
                  <div className="h-2 rounded-sm bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div className="h-full bg-[#71717A] w-full" />
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap gap-x-6 gap-y-1 text-[#52525B] dark:text-[#A1A1AA]">
                  <span>Sample Size: {activeBenchmark.size.toLocaleString()} elements</span>
                  <span>Estimated Disorder: {activeBenchmark.disorder}%</span>
                </div>
              </div>
            </div>
          )}

          <div>
            <h3 className="font-display text-lg font-semibold">How It Works</h3>
            <ul className="mt-3 space-y-3 text-sm sm:text-base text-[#52525B] dark:text-[#A1A1AA]">
              {project.architectureNotes.map((note) => (
                <li key={note} className="leading-relaxed">
                  {note}
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-black/10 dark:border-white/10 text-xs text-[#52525B] dark:text-[#A1A1AA]">
            Technologies: {project.stack.join(' · ')}
          </div>
        </div>
      </div>
    </div>
  );
}
