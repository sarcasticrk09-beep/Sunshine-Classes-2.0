/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Clock,
  Users,
  ArrowRight,
  BookOpen,
  Award
} from 'lucide-react';
import { UniversalCourse } from '../../data/coursesData';

interface CourseCardProps {
  course: UniversalCourse;
  onExploreCourse?: (slug: string) => void;
  onEnrollCourse?: (className: string) => void;
  variant?: 'homepage' | 'directory' | 'compact';
}

export const CourseCard: React.FC<CourseCardProps> = ({
  course,
  onExploreCourse,
  onEnrollCourse,
  variant = 'directory'
}) => {
  const handleCardClick = () => {
    if (onExploreCourse) {
      onExploreCourse(course.slug);
    }
  };

  const handleEnrollClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onEnrollCourse) {
      onEnrollCourse(course.className);
    }
  };

  const useCompactMobile = variant === 'homepage' || variant === 'directory';

  return (
    <div
      id={`course-card-${course.slug}`}
      onClick={handleCardClick}
      className={`group relative rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 hover:border-amber-400 dark:hover:border-amber-500/80 transition-colors duration-200 flex flex-col justify-between cursor-pointer min-w-0 ${
        useCompactMobile
          ? 'p-3 sm:p-5 space-y-2 sm:space-y-4'
          : 'p-4 sm:p-5 space-y-3 sm:space-y-4'
      }`}
    >
      {/* Mobile Compact Stacked Layout */}
      {useCompactMobile && (
        <div className="sm:hidden space-y-2 min-w-0">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white leading-tight truncate">
                  {course.className}
                </h3>
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-0.5 shrink-0">
                  <Award size={10} className="text-amber-500 shrink-0" />
                  <span>{(course.board || 'CBSE').split(' ')[0]}</span>
                </span>
              </div>
              <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400 truncate mt-0.5">
                {course.badge}
                <span className="mx-1 text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                <span className="text-slate-500 dark:text-slate-400">{course.subtitle}</span>
              </p>
            </div>

            <div className="text-right shrink-0">
              <span className="font-display text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                {course.monthlyFeeFormatted}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                /{course.feePeriod}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
            <span className="inline-flex items-center gap-1 min-w-0">
              <Clock size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">{course.timing}</span>
            </span>
            <span className="inline-flex items-center gap-1 min-w-0">
              <Users size={12} className="text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">{course.batchSize}</span>
            </span>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 min-w-0">
              <BookOpen size={11} className="text-slate-400 shrink-0" />
              <span className="truncate">{course.subjects.join(' · ')}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                id={`btn-explore-mobile-${course.slug}`}
                href={`/courses/${course.slug}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  e.stopPropagation();
                  handleCardClick();
                }}
                className="inline-flex items-center text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer whitespace-nowrap px-1 py-1 min-h-[30px]"
              >
                Details
              </a>
              <a
                id={`btn-enroll-mobile-${course.slug}`}
                href={`/enroll?class=${encodeURIComponent(course.className)}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleEnrollClick(e);
                }}
                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] transition-colors active:scale-[0.98] cursor-pointer min-h-[30px] whitespace-nowrap"
              >
                Enroll
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Full Card Layout (Desktop + Compact Variant Fallback) */}
      <div className={useCompactMobile ? 'hidden sm:flex sm:flex-col sm:justify-between sm:h-full sm:space-y-4' : 'flex flex-col justify-between h-full space-y-3.5'}>
        <div className="space-y-2.5 sm:space-y-3">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-amber-700 dark:text-amber-400 truncate">
              {course.badge}
            </span>
            <span className="font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 shrink-0">
              <Award size={12} className="text-amber-500 shrink-0" />
              <span>{(course.board || 'CBSE').split(' ')[0]}</span>
            </span>
          </div>

          <div className="space-y-1">
            <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors leading-tight">
              {course.className}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 font-medium">
              {course.subtitle}
            </p>

            <div className="pt-1 flex items-baseline gap-1">
              <span className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {course.monthlyFeeFormatted}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                /{course.feePeriod}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
            {course.shortDescription}
          </p>

          <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
            <div className="flex items-center gap-1.5 min-w-0">
              <Clock size={13} className="text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">{course.timing}</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <Users size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">{course.batchSize}</span>
            </div>
          </div>

          <div className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <BookOpen size={13} className="text-slate-400 shrink-0 mt-0.5" />
            <span className="line-clamp-2 leading-snug">
              {course.subjects.join(' · ')}
            </span>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2.5">
          <a
            id={`btn-explore-${course.slug}`}
            href={`/courses/${course.slug}`}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              e.stopPropagation();
              handleCardClick();
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md"
          >
            <span>Details</span>
            <ArrowRight size={13} />
          </a>

          <a
            id={`btn-enroll-card-${course.slug}`}
            href={`/enroll?class=${encodeURIComponent(course.className)}`}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              handleEnrollClick(e);
            }}
            className="inline-flex items-center px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors active:scale-[0.98] cursor-pointer min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 text-center"
          >
            Enroll Now
          </a>
        </div>
      </div>
    </div>
  );
};
