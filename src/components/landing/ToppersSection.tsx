import React, { useMemo, useState, useEffect } from 'react';
import { ArrowRight, Award } from 'lucide-react';
import { Topper } from '../../types';
import { TopperCard } from '../merit/TopperCard';
import { enrichToppersWithDrivePhotos } from '../../utils/topperDrivePhotos';

interface ToppersSectionProps {
  toppers?: Topper[];
  onNavigateResults?: () => void;
}

function getYearSortValue(yearLabel: string): number {
  const matches = yearLabel.match(/\d{4}/g);
  if (!matches || matches.length === 0) return 0;
  return parseInt(matches[matches.length - 1], 10) || 0;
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

  const [selectedYear, setSelectedYear] = useState<string>('ALL');

  const publishedToppers = useMemo(() => {
    const rawList =
      toppers && toppers.length > 0 && !toppers.some(t => t.name === 'Priya Mishra' || t.id === 'top1')
        ? toppers
        : defaultToppers;

    const enriched = enrichToppersWithDrivePhotos(rawList);
    return enriched
      .filter(t => t.status !== 'DRAFT')
      .sort((a, b) => {
        const numA = parseFloat((a.percentage || a.score || '0').replace('%', '')) || 0;
        const numB = parseFloat((b.percentage || b.score || '0').replace('%', '')) || 0;
        return numB - numA;
      });
  }, [toppers]);

  const { availableYears, yearCounts } = useMemo(() => {
    const counts = new Map<string, number>();
    publishedToppers.forEach(t => {
      const y = String(t.academicYear || t.year || '').trim();
      if (y) {
        counts.set(y, (counts.get(y) || 0) + 1);
      }
    });
    const years = Array.from(counts.keys()).sort((a, b) => {
      const diff = getYearSortValue(b) - getYearSortValue(a);
      return diff !== 0 ? diff : b.localeCompare(a);
    });
    return { availableYears: years, yearCounts: counts };
  }, [publishedToppers]);

  useEffect(() => {
    if (selectedYear !== 'ALL' && !availableYears.includes(selectedYear)) {
      setSelectedYear('ALL');
    }
  }, [availableYears, selectedYear]);

  const itemsToDisplay = useMemo(() => {
    if (selectedYear === 'ALL') {
      const featured = publishedToppers.filter(t => t.isFeatured !== false);
      const pool = featured.length > 0 ? featured : publishedToppers;
      return pool.slice(0, 4);
    }
    return publishedToppers.filter(
      t => String(t.academicYear || t.year || '').trim() === selectedYear
    );
  }, [publishedToppers, selectedYear]);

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
      className="py-12 sm:py-20 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200/70 dark:border-slate-800/70"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* Minimal Editorial Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800/80 pb-5">
          <div className="space-y-1.5 max-w-xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Award size={14} className="shrink-0" />
              <span>Academic Merit Roll</span>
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

        {/* Dynamic Academic Year Filter Bar */}
        {availableYears.length > 0 && (
          <div
            id="home-results-year-filter-bar"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div
              role="group"
              aria-label="Filter achievers by academic year"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 overflow-x-auto max-w-full scrollbar-none"
            >
              <button
                id="chip-home-year-all"
                type="button"
                aria-pressed={selectedYear === 'ALL'}
                onClick={() => setSelectedYear('ALL')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  selectedYear === 'ALL'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>All Years</span>
                <span className="tabular-nums text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  {publishedToppers.length}
                </span>
              </button>

              {availableYears.map(yr => {
                const isActive = selectedYear === yr;
                const count = yearCounts.get(yr) || 0;
                const slug = yr.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                return (
                  <button
                    key={`home-year-${yr}`}
                    id={`chip-home-year-${slug}`}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedYear(yr)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                      isActive
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{yr}</span>
                    <span className="tabular-nums text-[11px] font-medium text-slate-400 dark:text-slate-500">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              {selectedYear === 'ALL'
                ? `Showing top ${itemsToDisplay.length} of ${publishedToppers.length} achievers`
                : `Cohort ${selectedYear} · ${itemsToDisplay.length} ${itemsToDisplay.length === 1 ? 'achiever' : 'achievers'}`}
            </p>
          </div>
        )}

        {/* 4-Portrait Editorial Grid */}
        {itemsToDisplay.length > 0 ? (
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
        ) : (
          <div className="py-12 text-center border-t border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No achievers recorded for {selectedYear}
            </p>
            <button
              id="btn-home-reset-year-filter"
              type="button"
              onClick={() => setSelectedYear('ALL')}
              className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
            >
              Show all years
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
