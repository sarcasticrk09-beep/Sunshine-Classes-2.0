import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Search
} from 'lucide-react';
import { StudyMaterial } from '../../types';

interface StudyMaterialShowcaseProps {
  studyMaterials?: StudyMaterial[];
  onNavigateResources?: () => void;
}

const DEFAULT_STUDY_MATERIALS: StudyMaterial[] = [
  {
    id: 'mat1',
    title: 'CBSE Class 10 Mathematics Standard Official Sample Paper 2024-25',
    slug: 'cbse-class-10-maths-standard-official-sample-paper',
    description: 'Official CBSE board sample question paper for Class 10 Mathematics (Standard) with Sections A to E.',
    desc: 'Official CBSE board sample question paper for Class 10 Mathematics Standard.',
    subject: 'Mathematics',
    class: 'Class 10',
    category: 'QUESTION_PAPER',
    materialType: 'SAMPLE_PAPER',
    file: 'cbse_class10_maths_sqp.pdf',
    fileUrl: 'https://cbseacademic.nic.in/web_material/SQP/ClassX_2024_25/Maths-SQP.pdf',
    isPublic: true,
    status: 'PUBLISHED',
    downloadCount: 1420,
    viewCount: 4890,
    tags: ['CBSE Official', 'Class 10', 'Mathematics', 'Sample Paper'],
    createdBy: 'CBSE Academic',
    createdAt: '2026-06-01T10:00:00Z',
    updatedAt: '2026-06-15T10:00:00Z',
    date: '2026-06-01'
  },
  {
    id: 'mat3',
    title: 'CBSE Class 10 Science Official Board Sample Question Paper',
    slug: 'cbse-class-10-science-official-sample-paper',
    description: 'Official 80-mark CBSE Class 10 Science board sample paper covering Physics, Chemistry, and Biology.',
    desc: 'Official CBSE Class 10 Science sample question paper with section-wise questions.',
    subject: 'Science',
    class: 'Class 10',
    category: 'QUESTION_PAPER',
    materialType: 'SAMPLE_PAPER',
    file: 'cbse_class10_science_sqp.pdf',
    fileUrl: 'https://cbseacademic.nic.in/web_material/SQP/ClassX_2024_25/Science-SQP.pdf',
    isPublic: true,
    status: 'PUBLISHED',
    downloadCount: 1530,
    viewCount: 5210,
    tags: ['CBSE Official', 'Class 10', 'Science', 'Sample Paper'],
    createdBy: 'CBSE Academic',
    createdAt: '2026-06-03T10:00:00Z',
    updatedAt: '2026-06-17T10:00:00Z',
    date: '2026-06-03'
  },
  {
    id: 'mat5',
    title: 'CBSE Class 10 Mathematics Official Chapter-Wise Question Bank',
    slug: 'cbse-class-10-mathematics-official-question-bank',
    description: 'Comprehensive question bank compiled by CBSE Academic with practice problems and case studies.',
    desc: 'Official comprehensive CBSE Mathematics practice question bank.',
    subject: 'Mathematics',
    class: 'Class 10',
    category: 'QUESTION_PAPER',
    materialType: 'QUESTION_BANK',
    file: 'cbse_class10_maths_question_bank.pdf',
    fileUrl: 'https://cbseacademic.nic.in/web_material/QuestionBank/ClassX/MathsX.pdf',
    isPublic: true,
    status: 'PUBLISHED',
    downloadCount: 2150,
    viewCount: 6840,
    tags: ['CBSE Official', 'Class 10', 'Mathematics', 'Question Bank'],
    createdBy: 'CBSE Academic',
    createdAt: '2026-06-05T10:00:00Z',
    updatedAt: '2026-06-19T10:00:00Z',
    date: '2026-06-05'
  },
  {
    id: 'mat16',
    title: 'NCERT Class 9 Science Chapter 7: Motion (Official Textbook)',
    slug: 'ncert-class-9-science-chapter-7-motion',
    description: 'Official NCERT textbook chapter on describing motion, velocity graphs, and equations of motion.',
    desc: 'Official NCERT textbook chapter on Motion and velocity graphs.',
    subject: 'Science',
    class: 'Class 9',
    category: 'NOTES',
    materialType: 'WORKSHEET',
    file: 'ncert_class9_science_motion.pdf',
    fileUrl: 'https://ncert.nic.in/textbook/pdf/iesc107.pdf',
    isPublic: true,
    status: 'PUBLISHED',
    downloadCount: 1180,
    viewCount: 3750,
    tags: ['NCERT Official', 'Class 9', 'Science', 'Physics'],
    createdBy: 'NCERT',
    createdAt: '2026-06-16T10:00:00Z',
    updatedAt: '2026-06-30T10:00:00Z',
    date: '2026-06-16'
  }
];

const CLASS_FILTERS = ['ALL', 'Class 10', 'Class 9', 'Class 8'];

function getCategoryLabel(category?: string, materialType?: string): string {
  if (materialType === 'SAMPLE_PAPER') return 'Sample Paper';
  if (materialType === 'QUESTION_BANK') return 'Question Bank';
  if (materialType === 'WORKSHEET') return 'Worksheet';
  if (category === 'QUESTION_PAPER') return 'Paper';
  return 'Notes';
}

export const StudyMaterialShowcase: React.FC<StudyMaterialShowcaseProps> = ({
  studyMaterials = [],
  onNavigateResources
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState('ALL');

  const sourceMaterials = useMemo(() => {
    const published = (studyMaterials || []).filter((m) => m.status !== 'DRAFT');
    return published.length > 0 ? published : DEFAULT_STUDY_MATERIALS;
  }, [studyMaterials]);

  const itemsToDisplay = useMemo(() => {
    return sourceMaterials
      .filter((m) => {
        if (selectedClass !== 'ALL' && m.class !== selectedClass) return false;
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          return (
            m.title.toLowerCase().includes(q) ||
            (m.subject || '').toLowerCase().includes(q) ||
            (m.desc || m.description || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 4);
  }, [sourceMaterials, selectedClass, searchTerm]);

  const handleOpenResources = () => {
    if (onNavigateResources) {
      onNavigateResources();
    } else {
      window.location.href = '/resources';
    }
  };

  return (
    <section
      id="study-material-preview"
      className="py-7 sm:py-16 lg:py-20 bg-white dark:bg-slate-950 border-b border-slate-200/70 dark:border-slate-800/70"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-3 sm:space-y-7">
        {/* Compact Editorial Header */}
        <div className="flex items-start sm:items-end justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-3 sm:pb-5">
          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400">
              <BookOpen size={13} className="shrink-0" />
              <span>Study Resources</span>
            </p>
            <h2 className="font-display text-lg sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              Free NCERT Notes &amp; Papers
            </h2>
            <p className="hidden sm:block text-sm text-slate-600 dark:text-slate-400">
              Chapter revision notes, formula sheets, and official CBSE sample papers ready to download.
            </p>
          </div>

          <button
            id="btn-homepage-browse-all-study-material"
            type="button"
            onClick={handleOpenResources}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-amber-700 dark:text-amber-400 sm:text-slate-900 sm:dark:text-white hover:text-amber-600 dark:hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] mt-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md"
          >
            <span className="sm:hidden">View all</span>
            <span className="hidden sm:inline">Browse all resources</span>
            <ArrowRight size={13} className="shrink-0 sm:w-[14px] sm:h-[14px]" />
          </button>
        </div>

        {/* Compact Search & Scroll-Safe Class Filter Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 min-w-0">
          <div className="relative w-full sm:max-w-xs min-w-0">
            <Search
              size={14}
              className="pointer-events-none absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              id="input-home-resources-search"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search notes or papers..."
              aria-label="Search study resources"
              className="w-full min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 pl-8 pr-3 py-1.5 sm:py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-950 transition-colors min-h-[36px] sm:min-h-[42px]"
            />
          </div>

          <div
            role="group"
            aria-label="Filter study resources by class"
            className="grid grid-cols-4 sm:inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-0.5 sm:p-1 w-full sm:w-auto"
          >
            {CLASS_FILTERS.map((cls) => {
              const isActive = selectedClass === cls;
              const slug = cls.toLowerCase().replace(/\s+/g, '-');
              const shortLabel = cls === 'ALL' ? 'All' : cls.replace('Class ', 'C-');
              return (
                <button
                  key={cls}
                  id={`btn-home-resources-filter-${slug}`}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setSelectedClass(cls)}
                  className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer min-h-[30px] sm:min-h-[34px] text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                    isActive
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="hidden sm:inline">{cls === 'ALL' ? 'All Classes' : cls}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile: Compact Hairline List | Desktop: 4-Column Editorial Grid */}
        {itemsToDisplay.length === 0 ? (
          <div className="py-8 text-center border-t border-b border-slate-200/80 dark:border-slate-800/80 space-y-2">
            <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
              No resources match your current filter.
            </p>
            <button
              id="btn-home-resources-reset-filter"
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedClass('ALL');
              }}
              className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
            {itemsToDisplay.map((item) => {
              const isPaper = item.category === 'QUESTION_PAPER';
              const Icon = isPaper ? FileSpreadsheet : FileText;
              const typeLabel = getCategoryLabel(item.category, item.materialType);
              const directUrl = item.fileUrl && /^https?:\/\//i.test(item.fileUrl) ? item.fileUrl : null;

              return (
                <article
                  key={item.id}
                  className="p-2.5 sm:p-5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/60 flex items-center sm:flex-col sm:items-start justify-between gap-2.5 sm:gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors min-w-0"
                >
                  <div className="flex items-start gap-2.5 sm:flex-col sm:gap-3 min-w-0 flex-1">
                    <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                      <Icon size={15} className="sm:w-[18px] sm:h-[18px]" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
                      <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {item.class}
                        </span>
                        <span className="mx-1 text-slate-300 dark:text-slate-700" aria-hidden="true">
                          ·
                        </span>
                        <span>{item.subject}</span>
                        <span className="mx-1 text-slate-300 dark:text-slate-700 sm:hidden" aria-hidden="true">
                          ·
                        </span>
                        <span className="sm:hidden">{typeLabel}</span>
                      </p>

                      <h3 className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 break-words">
                        {item.title}
                      </h3>

                      <p className="hidden sm:block text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {item.desc || item.description}
                      </p>

                      <p className="hidden sm:block text-[11px] font-medium text-slate-500 dark:text-slate-400 pt-0.5 tabular-nums">
                        {typeLabel}
                        {typeof item.downloadCount === 'number' && item.downloadCount > 0
                          ? ` · ${item.downloadCount.toLocaleString()} downloads`
                          : ''}
                      </p>
                    </div>
                  </div>

                  {directUrl ? (
                    <a
                      id={`btn-download-preview-${item.id}`}
                      href={directUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="sm:w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-400 text-slate-800 dark:text-slate-200 font-semibold text-[11px] sm:text-xs px-2.5 sm:px-3 py-1.5 sm:py-2 transition-colors shrink-0 min-h-[34px] sm:min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                      aria-label={`Open ${item.title} PDF`}
                    >
                      <Download size={12} className="shrink-0 sm:w-[13px] sm:h-[13px]" />
                      <span className="sm:hidden">PDF</span>
                      <span className="hidden sm:inline">Download PDF</span>
                      <ExternalLink size={11} className="hidden sm:inline opacity-60 shrink-0" />
                    </a>
                  ) : (
                    <button
                      id={`btn-download-preview-${item.id}`}
                      type="button"
                      onClick={handleOpenResources}
                      className="sm:w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-400 text-slate-800 dark:text-slate-200 font-semibold text-[11px] sm:text-xs px-2.5 sm:px-3 py-1.5 sm:py-2 transition-colors cursor-pointer shrink-0 min-h-[34px] sm:min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                    >
                      <Download size={12} className="shrink-0 sm:w-[13px] sm:h-[13px]" />
                      <span className="sm:hidden">PDF</span>
                      <span className="hidden sm:inline">Open PDF</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
