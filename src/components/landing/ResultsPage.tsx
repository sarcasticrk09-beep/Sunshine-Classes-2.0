import React, { useState, useMemo, useEffect } from 'react';
import { Search, X, Share2, Check, Award } from 'lucide-react';
import { Topper, Testimonial } from '../../types';
import { TopperCard, getTopperInitials } from '../merit/TopperCard';
import { enrichToppersWithDrivePhotos, resolveTopperPhotoUrl } from '../../utils/topperDrivePhotos';

interface ResultsPageProps {
  toppers?: Topper[];
  testimonials?: Testimonial[];
  onEnrollClick?: (className?: string) => void;
  onSubmitReview?: (review: Omit<Testimonial, 'id'>) => void;
}

export const ResultsPage: React.FC<ResultsPageProps> = ({
  toppers = []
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
      name: 'Rajeev Kumar Verma',
      percentage: '90.20%',
      studentClass: 'Class 10',
      academicYear: '2022',
      board: 'CBSE',
      achievementCaption: 'Subjects: Social Science, Science, Maths, Hindi, English',
      isFeatured: true,
      status: 'PUBLISHED'
    },
    {
      id: 'top-sheet-4',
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
      id: 'top-sheet-5',
      name: 'Zaina Siddiqui',
      percentage: '86.80%',
      studentClass: 'Class 10',
      academicYear: '2025',
      board: 'CBSE',
      achievementCaption: 'Subjects: Hindi, English, Maths, Science, Social Science',
      isFeatured: true,
      status: 'PUBLISHED'
    },
    {
      id: 'top-sheet-6',
      name: 'Harshita Mishra',
      percentage: '86.00%',
      studentClass: 'Class 10',
      academicYear: '2026',
      board: 'CBSE',
      achievementCaption: 'Subjects: Information Technology, Science, Mathematics',
      isFeatured: true,
      status: 'PUBLISHED'
    },
    {
      id: 'top-sheet-7',
      name: 'Kaushlendra Raj',
      percentage: '81.80%',
      studentClass: 'Class 10',
      academicYear: '2025',
      board: 'CBSE',
      achievementCaption: 'Academic Merit Distinction Score',
      isFeatured: true,
      status: 'PUBLISHED'
    }
  ];

  const [selectedTopper, setSelectedTopper] = useState<Topper | null>(null);
  const [modalImgError, setModalImgError] = useState(false);
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  const activeToppers = useMemo(() => {
    const rawList =
      toppers && toppers.length > 0 && !toppers.some(t => t.name === 'Priya Mishra' || t.id === 'top1')
        ? toppers.filter(t => t.status !== 'DRAFT')
        : defaultToppers;
    const list = enrichToppersWithDrivePhotos(rawList);

    return [...list].sort((a, b) => {
      const numA = parseFloat((a.percentage || a.score || '0').replace('%', '')) || 0;
      const numB = parseFloat((b.percentage || b.score || '0').replace('%', '')) || 0;
      return numB - numA;
    });
  }, [toppers]);

  const { availableYears, yearCounts } = useMemo(() => {
    const counts = new Map<string, number>();
    activeToppers.forEach(t => {
      const y = String(t.academicYear || t.year || '').trim();
      if (y) {
        counts.set(y, (counts.get(y) || 0) + 1);
      }
    });
    const getSortYear = (label: string) => {
      const matches = label.match(/\d{4}/g);
      return matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) || 0 : 0;
    };
    const years = Array.from(counts.keys()).sort((a, b) => {
      const diff = getSortYear(b) - getSortYear(a);
      return diff !== 0 ? diff : b.localeCompare(a);
    });
    return { availableYears: years, yearCounts: counts };
  }, [activeToppers]);

  useEffect(() => {
    if (selectedYear !== 'ALL' && !availableYears.includes(selectedYear)) {
      setSelectedYear('ALL');
    }
  }, [availableYears, selectedYear]);

  const availableClasses = useMemo(() => {
    const classes = new Set<string>();
    activeToppers.forEach(t => {
      const c = t.studentClass || t.class;
      if (c) classes.add(c);
    });
    return Array.from(classes).sort();
  }, [activeToppers]);

  const filteredToppers = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return activeToppers.filter(top => {
      const yr = String(top.academicYear || top.year || '').trim();
      const yearMatch = selectedYear === 'ALL' || yr === selectedYear;
      const classMatch = selectedClass === 'ALL' || (top.studentClass || top.class) === selectedClass;
      const searchMatch = !query || top.name.toLowerCase().includes(query);
      return yearMatch && classMatch && searchMatch;
    });
  }, [activeToppers, selectedYear, selectedClass, searchQuery]);

  const selectedPhotoUrl = selectedTopper ? resolveTopperPhotoUrl(selectedTopper) : '';

  useEffect(() => {
    setModalImgError(false);
    setCopiedLink(false);
  }, [selectedPhotoUrl, selectedTopper?.id]);

  // Close lightbox on Escape key
  useEffect(() => {
    if (!selectedTopper) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedTopper(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedTopper]);

  const handleShare = () => {
    if (navigator.clipboard && selectedTopper) {
      navigator.clipboard.writeText(`${window.location.origin}/results`);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const cleanedModalCaption = selectedTopper
    ? (selectedTopper.achievementCaption || selectedTopper.desc || '')
        .replace(/St\.\s*Xavier'?s?\s*School[^|]*\|?/gi, '')
        .replace(/^[\s|]+|[\s|]+$/g, '')
        .trim() || 'Consistent academic performance in CBSE Board Examinations.'
    : '';

  return (
    <div
      id="results-canonical-container"
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-5 sm:space-y-8"
    >
      {/* 1. MINIMAL EDITORIAL HEADER */}
      <header className="border-b border-slate-200 dark:border-slate-800 pb-4 sm:pb-7 space-y-2 sm:space-y-3">
        <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400">
          <Award size={13} className="shrink-0 sm:w-[14px] sm:h-[14px]" />
          <span>Sunshine Classes · Academic Merit Roll</span>
        </p>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4">
          <div className="space-y-1 sm:space-y-2 max-w-2xl">
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Board Results &amp; Achievers
            </h1>
            <p className="text-xs sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Verified Class 10 examination results from Sunshine Classes students across Hardoi district and Pihani.
            </p>
          </div>

          {/* Unboxed Proof Metadata */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            <span>100% Pass Rate</span>
            <span aria-hidden="true">·</span>
            <span>{activeToppers.length} Achievers</span>
            <span aria-hidden="true">·</span>
            <span>CBSE &amp; UP Board</span>
          </div>
        </div>
      </header>

      {/* 2. CLEAN YEAR FILTER BAR & SEARCH */}
      <section
        id="section-toppers-filters"
        className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Year Selector */}
          <div
            role="group"
            aria-label="Filter results by passing year"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 overflow-x-auto max-w-full scrollbar-none"
          >
            <button
              id="chip-filter-year-all"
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
                {activeToppers.length}
              </span>
            </button>

            {availableYears.map(yr => {
              const count = yearCounts.get(yr) || 0;
              return (
                <button
                  key={`chip-year-${yr}`}
                  id={`chip-filter-year-${yr.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  type="button"
                  aria-pressed={selectedYear === yr}
                  onClick={() => setSelectedYear(yr)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors duration-150 tabular-nums whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                    selectedYear === yr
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

          {/* Optional Class Selector (only rendered when multiple classes exist) */}
          {availableClasses.length > 1 && (
            <div
              role="group"
              aria-label="Filter results by class"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1"
            >
              <button
                id="chip-filter-class-all"
                type="button"
                onClick={() => setSelectedClass('ALL')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                  selectedClass === 'ALL'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All Classes
              </button>
              {availableClasses.map(cls => (
                <button
                  key={`chip-cls-${cls}`}
                  id={`chip-filter-class-${cls.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  type="button"
                  onClick={() => setSelectedClass(cls)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                    selectedClass === cls
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quiet Search Input & Result Count */}
        <div className="flex items-center gap-4 w-full md:w-auto">
          <span className="hidden lg:inline text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            {filteredToppers.length} {filteredToppers.length === 1 ? 'student' : 'students'}
          </span>

          <div className="relative flex-1 md:w-64">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              id="input-search-toppers"
              type="text"
              placeholder="Search student name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-8 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors min-h-[38px]"
            />
            {searchQuery && (
              <button
                id="btn-clear-topper-search"
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 3. EDITORIAL PORTRAIT GRID */}
      {filteredToppers.length > 0 ? (
        <section aria-label="Board exam achievers portrait gallery">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 sm:gap-x-6 gap-y-5 sm:gap-y-10">
            {filteredToppers.map((top, idx) => (
              <TopperCard
                key={top.id || `results-page-topper-${idx}`}
                topper={top}
                onSelect={(topper) => setSelectedTopper(topper)}
                idPrefix="results-page-topper"
              />
            ))}
          </div>
        </section>
      ) : (
        <div className="py-16 text-center border-t border-b border-slate-200 dark:border-slate-800 space-y-3">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
            No matching results found
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Try switching the year filter or clearing your search query.
          </p>
          <button
            id="btn-reset-topper-filters"
            type="button"
            onClick={() => {
              setSelectedYear('ALL');
              setSelectedClass('ALL');
              setSearchQuery('');
            }}
            className="mt-1 inline-flex items-center justify-center rounded-lg bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-semibold text-xs px-4 py-2 hover:bg-slate-800 dark:hover:bg-amber-400 transition-colors cursor-pointer min-h-[38px]"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* 4. ACHIEVER DETAIL LIGHTBOX MODAL */}
      {selectedTopper && (
        <div
          id="modal-topper-detail-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-topper-name"
          onClick={() => setSelectedTopper(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-xs"
        >
          <div
            id="modal-topper-detail-dialog"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12"
          >
            <button
              id="btn-close-topper-modal"
              type="button"
              aria-label="Close student profile"
              onClick={() => setSelectedTopper(null)}
              className="absolute top-3.5 right-3.5 z-10 h-9 w-9 rounded-full bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>

            {/* Left Column: 4:5 Portrait */}
            <div className="sm:col-span-5 bg-slate-100 dark:bg-slate-950 aspect-[4/5] sm:aspect-auto sm:min-h-[340px]">
              {selectedPhotoUrl && !modalImgError ? (
                <img
                  src={selectedPhotoUrl}
                  alt={selectedTopper.name}
                  referrerPolicy="no-referrer"
                  onError={() => setModalImgError(true)}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center bg-slate-100 dark:bg-slate-950 select-none">
                  <span className="font-display text-4xl font-semibold text-slate-400 dark:text-slate-600">
                    {getTopperInitials(selectedTopper.name)}
                  </span>
                </div>
              )}
            </div>

            {/* Right Column: Clean Editorial Details */}
            <div className="sm:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="space-y-1 pr-8">
                  <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                    Verified Board Result
                  </p>
                  <h2
                    id="modal-topper-name"
                    className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug"
                  >
                    {selectedTopper.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{selectedTopper.studentClass || selectedTopper.class || 'Class 10'}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{selectedTopper.board || 'CBSE'} Board</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Batch {selectedTopper.academicYear || selectedTopper.year}
                    </span>
                  </p>
                </div>

                <div className="border-y border-slate-200 dark:border-slate-800 py-4 flex items-baseline justify-between gap-4">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Overall Board Percentage
                  </span>
                  <span className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {selectedTopper.percentage || selectedTopper.score}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Academic Remarks
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {cleanedModalCaption}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Sunshine Classes, Pihani
                </span>

                <button
                  id="btn-share-topper-profile"
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[34px]"
                >
                  {copiedLink ? <Check size={13} className="text-emerald-600 dark:text-emerald-400" /> : <Share2 size={13} />}
                  <span>{copiedLink ? 'Link copied' : 'Copy link'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
