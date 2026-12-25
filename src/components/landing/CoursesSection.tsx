/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { UNIVERSAL_COURSES, UniversalCourse } from '../../data/coursesData';
import { CourseCard } from '../courses/CourseCard';

interface CoursesSectionProps {
  courses?: UniversalCourse[];
  onSelectClassForAdmission: (className: string) => void;
  onNavigateSection?: (section: string) => void;
  onExploreCourse?: (slug: string) => void;
}

export const CoursesSection: React.FC<CoursesSectionProps> = ({
  courses = UNIVERSAL_COURSES,
  onSelectClassForAdmission,
  onNavigateSection,
  onExploreCourse
}) => {
  const handleExplore = (slug: string) => {
    if (onExploreCourse) {
      onExploreCourse(slug);
    } else if (onNavigateSection) {
      onNavigateSection(`courses/${slug}`);
    }
  };

  // Select 4 administrator-featured programs for the homepage overview
  const featuredPrograms = courses
    .filter(c => c.status !== 'DRAFT')
    .filter(c => {
      if (c.isFeatured !== undefined) return c.isFeatured;
      return c.classNumber === 10 || c.classNumber === 9 || c.classNumber === 8 || c.classNumber === 5;
    })
    .sort((a, b) => b.classNumber - a.classNumber)
    .slice(0, 4);

  const handleViewAll = () => {
    if (onNavigateSection) {
      onNavigateSection('courses');
    } else {
      handleExplore('class-10');
    }
  };

  return (
    <section
      id="courses-preview"
      className="py-7 sm:py-16 lg:py-20 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200/70 dark:border-slate-800/70"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-3.5 sm:space-y-8">
        {/* Compact Editorial Header */}
        <div className="flex items-start sm:items-end justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-3 sm:pb-5">
          <div className="space-y-0.5 sm:space-y-1.5 min-w-0 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400">
              <GraduationCap size={13} className="shrink-0 sm:w-[14px] sm:h-[14px]" />
              <span>Courses &amp; Batches</span>
            </p>
            <h2 className="font-display text-lg sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              Flagship Classroom Programs
            </h2>
            <p className="hidden sm:block text-sm text-slate-600 dark:text-slate-400">
              Focused tuition batches built for conceptual clarity, regular testing, and individual attention.
            </p>
          </div>

          <a
            id="btn-homepage-view-all-courses-mobile"
            href="/courses"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              handleViewAll();
            }}
            className="sm:hidden inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] mt-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md"
          >
            <span>All courses</span>
            <ArrowRight size={13} className="shrink-0" />
          </a>
        </div>

        {/* Compact Stacked Cards on Mobile | 2–4 Column Grid on Desktop */}
        <div className="flex flex-col gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
          {featuredPrograms.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              variant="homepage"
              onExploreCourse={handleExplore}
              onEnrollCourse={onSelectClassForAdmission}
            />
          ))}
        </div>

        {/* Quiet Inline Link Row */}
        <div className="pt-2.5 sm:pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-row items-center justify-between gap-2.5">
          <p className="text-[11px] sm:text-sm text-slate-600 dark:text-slate-400 tabular-nums leading-snug">
            <span className="sm:hidden">Classes 1–10 · From ₹500/mo</span>
            <span className="hidden sm:inline">
              Complete Class 1 to 10 coverage with monthly fees starting from ₹500/month.
            </span>
          </p>

          <a
            id="btn-homepage-view-all-courses"
            href="/courses"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              handleViewAll();
            }}
            className="inline-flex items-center gap-1 sm:gap-1.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] sm:min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md"
          >
            <span className="sm:hidden">Fees &amp; catalog</span>
            <span className="hidden sm:inline">View all courses &amp; fee structure</span>
            <ArrowRight size={14} className="shrink-0 sm:w-[15px] sm:h-[15px]" />
          </a>
        </div>
      </div>
    </section>
  );
};
