import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  GraduationCap,
  MapPin,
  PhoneCall,
  Users
} from 'lucide-react';

interface HeroSectionProps {
  onNavigateSection: (section: string) => void;
  onOpenCallbackDrawer?: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onNavigateSection,
  onOpenCallbackDrawer
}) => {
  const handleExploreCourses = () => {
    const el = document.getElementById('courses-preview');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onNavigateSection('courses');
    }
  };

  return (
    <section
      id="hero-section"
      className="bg-white dark:bg-slate-950 border-b border-slate-200/70 dark:border-slate-800/70 py-10 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Primary Column */}
          <div className="lg:col-span-8 space-y-5 sm:space-y-6">
            {/* Editorial Metadata Line */}
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
                <GraduationCap size={15} className="shrink-0" />
                <span>Admissions Open 2026–27</span>
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span>Classes 1 to 10</span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} className="text-slate-400 shrink-0" />
                <span>Pihani, Hardoi</span>
              </span>
            </p>

            {/* Headline */}
            <h1 className="font-display text-[1.75rem] leading-[1.15] sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Structured CBSE coaching built for clear concepts and board results.
            </h1>

            {/* Supporting Detail */}
            <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
              Small-batch classroom teaching, chapterwise NCERT notes, regular mock tests, and direct mentor guidance for families across Pihani and Hardoi district.
            </p>

            {/* Compact Highlight Row */}
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium">
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>CBSE &amp; NCERT focused</span>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Daily doubt clinics</span>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Bi-weekly board tests</span>
              </li>
            </ul>

            {/* Mobile-Friendly Action Bar */}
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-3 pt-1">
              <button
                id="btn-hero-enroll-now"
                type="button"
                onClick={() => onNavigateSection('admissions')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-sm px-6 py-3 transition-colors duration-150 cursor-pointer min-h-[46px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
              >
                <GraduationCap size={17} className="shrink-0" />
                <span>Enroll Now</span>
                <ArrowRight size={16} className="shrink-0" />
              </button>

              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-5">
                <button
                  id="btn-hero-explore-courses"
                  type="button"
                  onClick={handleExploreCourses}
                  className="inline-flex items-center justify-center sm:justify-start gap-1.5 rounded-lg sm:rounded-none border border-slate-200 dark:border-slate-800 sm:border-0 px-3 sm:px-0 py-2.5 sm:py-0 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 hover:border-slate-300 dark:hover:border-slate-700 transition-colors duration-150 cursor-pointer min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <BookOpen size={15} className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Explore Courses</span>
                </button>

                <button
                  id="btn-hero-request-callback"
                  type="button"
                  onClick={() => (onOpenCallbackDrawer ? onOpenCallbackDrawer() : onNavigateSection('contact'))}
                  className="inline-flex items-center justify-center sm:justify-start gap-1.5 rounded-lg sm:rounded-none border border-slate-200 dark:border-slate-800 sm:border-0 px-3 sm:px-0 py-2.5 sm:py-0 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 hover:border-slate-300 dark:hover:border-slate-700 transition-colors duration-150 cursor-pointer min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <PhoneCall size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Request Callback</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Editorial Summary Column (Compact on Mobile, Side Column on Desktop) */}
          <aside className="lg:col-span-4 lg:border-l lg:border-slate-200/80 dark:lg:border-slate-800/80 lg:pl-10">
            <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800/80 lg:pt-0 lg:border-t-0 space-y-5">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Institute snapshot
              </p>

              <dl className="grid grid-cols-3 lg:grid-cols-1 gap-3 sm:gap-5">
                <div className="space-y-1 lg:flex lg:items-start lg:gap-3 lg:space-y-0">
                  <Award size={18} className="text-amber-600 dark:text-amber-400 shrink-0 lg:mt-0.5" />
                  <div className="space-y-0.5">
                    <dd className="font-display text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                      100%
                    </dd>
                    <dt className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 leading-snug">
                      Board pass rate
                    </dt>
                  </div>
                </div>

                <div className="space-y-1 border-l border-slate-200/80 dark:border-slate-800/80 pl-3 lg:border-l-0 lg:border-t lg:pl-0 lg:pt-4 lg:flex lg:items-start lg:gap-3 lg:space-y-0">
                  <Users size={18} className="text-amber-600 dark:text-amber-400 shrink-0 lg:mt-0.5" />
                  <div className="space-y-0.5">
                    <dd className="font-display text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                      Max 25
                    </dd>
                    <dt className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 leading-snug">
                      Students / batch
                    </dt>
                  </div>
                </div>

                <div className="space-y-1 border-l border-slate-200/80 dark:border-slate-800/80 pl-3 lg:border-l-0 lg:border-t lg:pl-0 lg:pt-4 lg:flex lg:items-start lg:gap-3 lg:space-y-0">
                  <Calendar size={18} className="text-amber-600 dark:text-amber-400 shrink-0 lg:mt-0.5" />
                  <div className="space-y-0.5">
                    <dd className="font-display text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                      Est. 2018
                    </dd>
                    <dt className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 leading-snug">
                      Pihani campus
                    </dt>
                  </div>
                </div>
              </dl>

              <p className="hidden lg:block text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-4 border-t border-slate-200/80 dark:border-slate-800/80">
                Mohalla Mishrana, Opp. Subhash Park, Pihani · Open Mon–Sun, 10:00 AM – 7:00 PM
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};
