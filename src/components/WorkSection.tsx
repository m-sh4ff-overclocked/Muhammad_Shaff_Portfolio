import { ArrowUpRight } from 'lucide-react';
import { PROJECTS } from '../data/portfolioData';
import type { ProjectEntry } from '../types/portfolio';

interface WorkSectionProps {
  onSelectProject: (project: ProjectEntry) => void;
}

export function WorkSection({ onSelectProject }: WorkSectionProps) {
  return (
    <section
      id="work"
      className="relative z-10 max-w-6xl mx-auto px-6 py-20 md:py-24 border-t border-black/8 dark:border-white/8"
    >
      <div className="max-w-2xl mb-10 rounded-2xl p-5 sm:p-6 bg-white/75 dark:bg-[#0B0C0F]/75 border border-black/8 dark:border-white/10">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141416] dark:text-[#F4F4F6] text-balance">
          Selected Work
        </h2>
      </div>

      <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white/75 dark:bg-[#0B0C0F]/75 divide-y divide-black/10 dark:divide-white/10">
        {PROJECTS.map((project) => (
          <article
            key={project.id}
            className="group relative py-7 md:py-8 px-5 sm:px-7 transition-colors duration-150 hover:bg-[#EFECE6]/60 dark:hover:bg-[#13151B]/80"
          >
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
                  {project.kind}
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{project.stack.join(' · ')}</span>
                </p>

                <h3 className="mt-2 font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#141416] dark:text-[#F4F4F6]">
                  <button
                    type="button"
                    onClick={() => onSelectProject(project)}
                    className="text-left inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-sm"
                  >
                    <span className="group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors duration-150">
                      {project.title}
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-150"
                      aria-hidden="true"
                    />
                  </button>
                </h3>

                <div className="mt-3 space-y-3 text-sm sm:text-base text-[#52525B] dark:text-[#A1A1AA] leading-relaxed">
                  {project.paragraphs.map((para) => (
                    <p key={para}>{para}</p>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4 md:pt-5 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectProject(project)}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-black/12 dark:border-white/15 bg-white dark:bg-[#16181D] text-[#141416] dark:text-[#F4F4F6] hover:border-[#3B82F6]/60 transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  Inspect Details
                </button>

                {project.repoUrl && (
                  <a
                    href={project.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#141416] dark:hover:text-[#F4F4F6] whitespace-nowrap shrink-0"
                  >
                    <span>Repository</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}

                {project.liveUrl && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#141416] dark:hover:text-[#F4F4F6] whitespace-nowrap shrink-0"
                  >
                    <span>Live Demo</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
