import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Topper } from '../../types';
import { TopperCard } from '../merit/TopperCard';
import { enrichToppersWithDrivePhotos } from '../../utils/topperDrivePhotos';

interface ToppersSectionProps {
  toppers?: Topper[];
  onNavigateResults?: () => void;
}

export const ToppersSection: React.FC<ToppersSectionProps> = ({
  toppers = [],
  onNavigateResults
}) => {
  const defaultToppers: Topper[] = [
    {
      id: 'top-sheet-1',
      name: 'Alaukik Mani Bajpai',
      percentage: '91.60%',
      studentClass: 'Class 10',
      academicYear: '2024',
      board: 'CBSE',
      achievementCaption: 'Subjects: Maths, Science, Social Science, Hindi, English',
      isFeatured: true,
      status: 'PUBLISHED'
    },
    {
      id: 'top-sheet-2',
      name: 'Uday Gupta',
      percentage: '90.80%',
      studentClass: 'Class 10',
      academicYear: '2026',
      board: 'CBSE',
      achievementCaption: 'Subjects: English, Hindi, Maths Standard, Social Science, Science, Information Technology',
      isFeatured: true,
      status: 'PUBLISHED'
    },
    {
      id: 'top-sheet-3',
      name: 'Ayushi Raj',
      percentage: '87.00%',
      studentClass: 'Class 10',
      academicYear: '2025',
      board: 'CBSE',
      achievementCaption: 'Outstanding Performance in Board Examinations',
      isFeatured: true,
      status: 'PUBLISHED'
    },
    {
      id: 'top-sheet-4',
      name: 'Zaina Siddiqui',
      percentage: '86.80%',
      studentClass: 'Class 10',
      academicYear: '2025',
      board: 'CBSE',
      achievementCaption: 'Subjects: Hindi, English, Maths, Science, Social Science',
      isFeatured: true,
      status: 'PUBLISHED'
    }
  ];

  const itemsToDisplay = useMemo(() => {
    const rawList =
      toppers && toppers.length > 0 && !toppers.some(t => t.name === 'Priya Mishra' || t.id === 'top1')
        ? toppers
        : defaultToppers;

    const enriched = enrichToppersWithDrivePhotos(rawList);
    const published = enriched.filter(t => t.status !== 'DRAFT');
    const featured = published.filter(t => t.isFeatured !== false);
    const pool = featured.length > 0 ? featured : published;

    return [...pool]
      .sort((a, b) => {
        const numA = parseFloat((a.percentage || a.score || '0').replace('%', '')) || 0;
        const numB = parseFloat((b.percentage || b.score || '0').replace('%', '')) || 0;
        return numB - numA;
      })
      .slice(0, 4);
  }, [toppers]);

  const handleOpenResults = () => {
    if (onNavigateResults) {
      onNavigateResults();
    } else {
      window.location.href = '/results';
    }
  };

  return (
    <section
      id="results-preview"
      className="py-12 sm:py-16 bg-white dark:bg-slate-950 border-b border-slate-200/70 dark:border-slate-800/70"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
        {/* Minimal Editorial Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800/80 pb-5">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              Academic Merit Roll
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Board Results &amp; Achievers
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Verified Class 10 board examination performers from Sunshine Classes, Pihani.
            </p>
          </div>

          <button
            id="btn-homepage-view-full-merit-list"
            type="button"
            onClick={handleOpenResults}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md"
          >
            <span>View all results</span>
            <ArrowRight size={15} />
          </button>
        </div>

        {/* 4-Portrait Editorial Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-7">
          {itemsToDisplay.map((top, idx) => (
            <TopperCard
              key={top.id || `home-topper-${idx}`}
              topper={top}
              idPrefix="home-featured-topper"
              onSelect={handleOpenResults}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
