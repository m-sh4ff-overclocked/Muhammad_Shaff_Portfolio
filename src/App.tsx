import { useEffect, useState } from 'react';
import { AquariumSkillsSection } from './components/AquariumSkillsSection';
import { CaseStudyDrawer } from './components/CaseStudyDrawer';
import { CertificationsSolitaire } from './components/CertificationsSolitaire';
import { FooterSection } from './components/FooterSection';
import { IntroductionSection } from './components/IntroductionSection';
import { Navbar } from './components/Navbar';
import { ScrollProgressParticles } from './components/ScrollProgressParticles';
import { StorySection } from './components/StorySection';
import { ThreeGlassBackground } from './components/ThreeGlassBackground';
import { WorkSection } from './components/WorkSection';
import type { ProjectEntry } from './types/portfolio';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem('portfolio-theme');
    return saved ? saved === 'dark' : true;
  });

  const [selectedProject, setSelectedProject] = useState<ProjectEntry | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      window.localStorage.setItem('portfolio-theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('portfolio-theme', 'light');
    }
  }, [isDark]);

  return (
    <div className="relative min-h-screen bg-transparent text-[#141416] dark:text-[#F4F4F6] transition-colors duration-300 overflow-x-hidden">
      {/* Subtle Japanese castle architectural framing lines visible on 16:9 laptop screens and PC monitors */}
      <div
        aria-hidden="true"
        className="hidden md:block fixed left-3 top-0 bottom-0 w-[1px] bg-gradient-to-b from-transparent via-amber-500/30 dark:via-amber-400/35 to-transparent pointer-events-none z-30"
      />
      <div
        aria-hidden="true"
        className="hidden md:block fixed right-3 top-0 bottom-0 w-[1px] bg-gradient-to-b from-transparent via-amber-500/30 dark:via-amber-400/35 to-transparent pointer-events-none z-30"
      />

      {/* Animated Infinity Castle (Mugenjo) Pixel Architecture WebGL Background */}
      <ThreeGlassBackground isDark={isDark} mode="glass-particles" />

      {/* Scroll-Reactive Fragmenting Reading Progress Bar */}
      <ScrollProgressParticles accentHex="#3B82F6" isDark={isDark} />

      {/* Strict 3-Zone Top Navigation */}
      <Navbar />

      <main>
        <IntroductionSection
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
        />

        <StorySection />

        <AquariumSkillsSection isDark={isDark} />

        <CertificationsSolitaire />

        <WorkSection onSelectProject={(proj) => setSelectedProject(proj)} />
      </main>

      <FooterSection />

      <CaseStudyDrawer
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />
    </div>
  );
}
