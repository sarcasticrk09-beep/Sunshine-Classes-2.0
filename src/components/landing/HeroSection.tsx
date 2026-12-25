import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  PhoneCall,
  ShoppingBag,
  Star
} from 'lucide-react';

interface HeroSectionProps {
  onNavigateSection: (section: string) => void;
  onOpenCallbackDrawer?: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onNavigateSection,
  onOpenCallbackDrawer
}) => {
  const advantageTiles = [
    {
      id: 'btn-hero-tile-results',
      value: '100%',
      label: 'Board Success',
      sublabel: 'Class 10 CBSE Results',
      valueColor: 'text-amber-500 dark:text-amber-400',
      target: 'results',
      href: '/results'
    },
    {
      id: 'btn-hero-tile-batch',
      value: '25',
      label: 'Max Batch Size',
      sublabel: 'Personalized Attention',
      valueColor: 'text-blue-600 dark:text-blue-400',
      target: 'courses',
      href: '/courses'
    },
    {
      id: 'btn-hero-tile-notes',
      value: 'Free',
      label: 'NCERT Notes',
      sublabel: 'Chapterwise Worksheets',
      valueColor: 'text-emerald-600 dark:text-emerald-400',
      target: 'resources',
      href: '/resources'
    },
    {
      id: 'btn-hero-tile-store',
      value: 'Store',
      label: 'Book Depot',
      sublabel: 'On-Campus Essentials',
      valueColor: 'text-violet-600 dark:text-violet-400',
      target: 'store',
      href: '/store'
    }
  ];

  const handleAnchorNav = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateSection(target);
  };

  return (
    <section
      id="hero-section"
      className="relative overflow-hidden bg-[#fffdf9] dark:bg-slate-950 border-b border-amber-100/80 dark:border-slate-800/80 py-8 sm:py-16 lg:py-20"
    >
      {/* Subtle warm ambient radial washes matching the sunlit hero palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_92%_12%,rgba(251,191,36,0.20),transparent_65%),radial-gradient(45%_45%_at_8%_10%,rgba(254,215,170,0.28),transparent_65%),radial-gradient(50%_50%_at_0%_100%,rgba(191,219,254,0.25),transparent_70%)] dark:bg-[radial-gradient(55%_55%_at_92%_12%,rgba(245,158,11,0.14),transparent_65%),radial-gradient(45%_45%_at_8%_10%,rgba(251,146,60,0.10),transparent_65%),radial-gradient(45%_45%_at_0%_100%,rgba(37,99,235,0.12),transparent_70%)]"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center">
          {/* Left Primary Column */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-6">
            {/* Admissions Header Metadata Line */}
            <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-full border border-amber-200/90 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 px-3.5 py-1 text-[11px] sm:text-xs font-semibold">
              <span className="text-amber-700 dark:text-amber-400">
                Admissions Open 2026–27
              </span>
              <span className="text-amber-300 dark:text-amber-600" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-800 dark:text-slate-200">
                Classes 1 to 10
              </span>
            </p>

            {/* Main Headline */}
            <h1 className="font-display text-[1.9rem] leading-[1.12] sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Hardoi District &amp; Pihani&apos;s Premier Center for{' '}
              <span className="text-amber-600 dark:text-amber-400">
                CBSE Coaching &amp; Academic Excellence
              </span>
            </h1>

            {/* Supporting Description */}
            <p className="text-[13px] sm:text-base lg:text-[17px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Guiding students across Hardoi district and Pihani with experienced teachers, personalized attention, structured test series, free NCERT study material, and an on-campus book depot at Sunshine Store in Pihani, Hardoi.
            </p>

            {/* Single-Line CTA Group */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
              <a
                id="btn-hero-enroll-now"
                href="/enroll"
                onClick={(e) => handleAnchorNav(e, 'admissions')}
                className="group relative inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-bold text-sm px-5 py-3 shadow-sm shadow-amber-500/25 hover:shadow-md hover:shadow-amber-500/30 transform-gpu transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none cursor-pointer touch-manipulation select-none whitespace-nowrap shrink-0 min-h-[48px] sm:min-h-[46px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-950 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf9] dark:focus-visible:ring-white dark:focus-visible:ring-offset-slate-950"
              >
                <GraduationCap
                  size={17}
                  className="shrink-0 transform-gpu transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-rotate-6 group-focus-visible:-rotate-6 motion-reduce:transform-none"
                />
                <span>Enroll Now</span>
                <ArrowRight
                  size={15}
                  className="shrink-0 transform-gpu transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transform-none"
                />
              </a>

              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3">
                <a
                  id="btn-hero-browse-resources"
                  href="/resources"
                  onClick={(e) => handleAnchorNav(e, 'resources')}
                  className="group inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-emerald-50/60 dark:hover:bg-emerald-500/10 hover:border-emerald-500 dark:hover:border-emerald-400 active:bg-emerald-50 dark:active:bg-emerald-500/15 text-slate-900 dark:text-slate-100 font-semibold text-xs sm:text-sm px-3 sm:px-4 py-3 shadow-xs hover:shadow-sm transform-gpu transition-[transform,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none cursor-pointer touch-manipulation select-none whitespace-nowrap shrink-0 min-h-[48px] sm:min-h-[46px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf9] dark:focus-visible:ring-emerald-300 dark:focus-visible:ring-offset-slate-950"
                >
                  <BookOpen
                    size={15}
                    className="text-emerald-600 dark:text-emerald-400 shrink-0 transform-gpu transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 group-focus-visible:scale-110 motion-reduce:transform-none"
                  />
                  <span className="truncate">Study Material</span>
                </a>

                <a
                  id="btn-hero-visit-store"
                  href="/store"
                  onClick={(e) => handleAnchorNav(e, 'store')}
                  className="group inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-amber-300 dark:border-amber-500/60 bg-amber-50/80 dark:bg-amber-500/10 hover:bg-amber-100/90 dark:hover:bg-amber-500/20 hover:border-amber-500 dark:hover:border-amber-400 active:bg-amber-200/70 dark:active:bg-amber-500/25 text-slate-900 dark:text-amber-50 font-semibold text-xs sm:text-sm px-3 sm:px-4 py-3 shadow-xs hover:shadow-sm transform-gpu transition-[transform,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none cursor-pointer touch-manipulation select-none whitespace-nowrap shrink-0 min-h-[48px] sm:min-h-[46px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-700 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf9] dark:focus-visible:ring-amber-300 dark:focus-visible:ring-offset-slate-950"
                >
                  <ShoppingBag
                    size={15}
                    className="text-amber-700 dark:text-amber-400 shrink-0 transform-gpu transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 group-focus-visible:scale-110 motion-reduce:transform-none"
                  />
                  <span className="truncate">Sunshine Store</span>
                </a>
              </div>
            </div>

            {/* Bottom Trust Line + Quick Callback Trigger */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-[11px] sm:text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>100% Board Pass Rate</span>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Award size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <span>District Board Toppers</span>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Star size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Affordable Batch Tuition</span>
              </span>
              {onOpenCallbackDrawer && (
                <button
                  id="btn-hero-request-callback"
                  type="button"
                  onClick={onOpenCallbackDrawer}
                  className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 -mx-2 font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100/70 dark:hover:bg-amber-500/15 active:scale-[0.97] transform-gpu transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none motion-reduce:transform-none cursor-pointer touch-manipulation select-none whitespace-nowrap min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf9] dark:focus-visible:ring-white dark:focus-visible:ring-offset-slate-950"
                >
                  <PhoneCall
                    size={13}
                    className="shrink-0 transform-gpu transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-rotate-12 group-focus-visible:-rotate-12 motion-reduce:transform-none"
                  />
                  <span className="underline decoration-amber-600/40 underline-offset-2 group-hover:decoration-amber-700 dark:decoration-amber-400/50 dark:group-hover:decoration-amber-300">
                    Request Callback
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Sunshine Advantage Card */}
          <aside className="lg:col-span-5 w-full">
            <div
              id="hero-advantage-card"
              className="rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-4 sm:p-6 lg:p-7 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.16)] dark:shadow-[0_20px_50px_-24px_rgba(0,0,0,0.5)] backdrop-blur-sm space-y-4 sm:space-y-5"
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                    <GraduationCap size={20} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                      Sunshine Advantage
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                      Dedicated Coaching Institute · Hardoi &amp; Pihani
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-500/30 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums whitespace-nowrap">
                  Est. 2018
                </span>
              </div>

              {/* 2x2 Interactive Metrics Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                {advantageTiles.map((tile) => (
                  <a
                    key={tile.id}
                    id={tile.id}
                    href={tile.href}
                    onClick={(e) => handleAnchorNav(e, tile.target)}
                    className="group block rounded-xl sm:rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 hover:border-amber-300 dark:hover:border-amber-500/50 p-3 sm:p-4 text-left transform-gpu transition-[transform,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none cursor-pointer touch-manipulation select-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-slate-900"
                  >
                    <span
                      className={`block font-display text-xl sm:text-2xl lg:text-[1.7rem] font-extrabold tracking-tight tabular-nums leading-tight ${tile.valueColor}`}
                    >
                      {tile.value}
                    </span>
                    <span className="mt-1 block text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                      {tile.label}
                    </span>
                    <span className="block text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                      {tile.sublabel}
                    </span>
                  </a>
                ))}
              </div>

              {/* Quote Footer Strip */}
              <div className="rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-100/80 dark:border-amber-500/20 px-3.5 py-2.5 sm:py-3 text-center">
                <p className="text-[11px] sm:text-xs italic font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                  &ldquo;Guiding Pihani students towards academic mastery and top board ranks.&rdquo;
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};
