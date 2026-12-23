/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Layers,
  Phone,
  PhoneCall,
  School,
  ShieldCheck
} from 'lucide-react';
import { UNIVERSAL_COURSES, UniversalCourse } from '../../data/coursesData';
import { CourseCard } from './CourseCard';
import { CourseDirectorySkeleton } from './CourseSkeletons';

interface CourseDirectoryPageProps {
  courses?: UniversalCourse[];
  isLoading?: boolean;
  onExploreCourse: (slug: string) => void;
  onSelectClassForAdmission: (className: string) => void;
  onNavigateSection: (section: string) => void;
  onOpenCallbackDrawer?: () => void;
}

type AcademicLevel = 'all' | 'primary' | 'middle' | 'board';

export const CourseDirectoryPage: React.FC<CourseDirectoryPageProps> = ({
  courses = UNIVERSAL_COURSES,
  isLoading = false,
  onExploreCourse,
  onSelectClassForAdmission,
  onOpenCallbackDrawer
}) => {
  const [selectedLevel, setSelectedLevel] = useState<AcademicLevel>('board');

  if (isLoading) {
    return <CourseDirectorySkeleton />;
  }

  const publishedCourses = courses.filter((c) => c.status !== 'DRAFT');

  const filteredCourses = publishedCourses
    .filter((c) => {
      if (selectedLevel === 'primary') return c.classNumber >= 1 && c.classNumber <= 4;
      if (selectedLevel === 'middle') return c.classNumber >= 5 && c.classNumber <= 8;
      if (selectedLevel === 'board') return c.classNumber >= 9 && c.classNumber <= 10;
      return true;
    })
    .sort((a, b) => a.classNumber - b.classNumber);

  const levelTabs = [
    {
      id: 'board' as AcademicLevel,
      title: 'Board Wing',
      shortTitle: '9–10',
      subtitle: 'Classes 9 & 10',
      feeRange: '₹1,000–₹1,200/mo',
      icon: GraduationCap,
      count: publishedCourses.filter((c) => c.classNumber >= 9).length
    },
    {
      id: 'middle' as AcademicLevel,
      title: 'Middle Wing',
      shortTitle: '5–8',
      subtitle: 'Classes 5 to 8',
      feeRange: '₹700/mo',
      icon: BookOpen,
      count: publishedCourses.filter((c) => c.classNumber >= 5 && c.classNumber <= 8).length
    },
    {
      id: 'primary' as AcademicLevel,
      title: 'Primary Wing',
      shortTitle: '1–4',
      subtitle: 'Classes 1 to 4',
      feeRange: '₹500/mo',
      icon: School,
      count: publishedCourses.filter((c) => c.classNumber >= 1 && c.classNumber <= 4).length
    },
    {
      id: 'all' as AcademicLevel,
      title: 'All Classes',
      shortTitle: 'All',
      subtitle: 'Classes 1 to 10',
      feeRange: 'From ₹500/mo',
      icon: Layers,
      count: publishedCourses.length
    }
  ];

  const activeTab = levelTabs.find((t) => t.id === selectedLevel) || levelTabs[0];

  return (
    <div
      id="courses-directory-container"
      className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-12 sm:pb-16"
    >
      {/* 1. Clean Editorial Header */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-12 pb-6 sm:pb-8 border-b border-slate-200/80 dark:border-slate-800/80 space-y-5 sm:space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4">
          <div className="space-y-1.5 sm:space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400">
              <GraduationCap size={14} className="shrink-0" />
              <span>Academic Programs · 2026–27</span>
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              Courses, Batches &amp; Fee Structure
            </h1>
            <p className="text-xs sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Structured classroom tuition for Classes 1 to 10 in Pihani with transparent monthly fees and small batch sizes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
              <ShieldCheck size={14} className="shrink-0" />
              <span>No hidden registration fees</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Max 25 students/batch</span>
          </div>
        </div>

        {/* Clean Segmented Wing Selector */}
        <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-stretch gap-1 sm:gap-2 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 sm:p-1.5 w-full sm:w-fit">
          {levelTabs.map((lvl) => {
            const Icon = lvl.icon;
            const isSelected = selectedLevel === lvl.id;
            return (
              <button
                key={lvl.id}
                id={`btn-select-level-${lvl.id}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedLevel(lvl.id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  isSelected
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon size={13} className={isSelected ? 'text-amber-600 dark:text-amber-400 shrink-0 hidden sm:inline' : 'shrink-0 hidden sm:inline'} />
                <span className="sm:hidden">{lvl.shortTitle}</span>
                <span className="hidden sm:inline">{lvl.title}</span>
                <span className="hidden sm:inline tabular-nums text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  {lvl.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Course Cards Grid */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 space-y-6 sm:space-y-10">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="font-medium tabular-nums">
            <span className="font-semibold text-slate-900 dark:text-white">{activeTab.title}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{activeTab.subtitle}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{filteredCourses.length} {filteredCourses.length === 1 ? 'batch' : 'batches'}</span>
          </p>
          <p className="font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
            {activeTab.feeRange}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:gap-5">
          {filteredCourses.map((c) => (
            <CourseCard
              key={c.id}
              course={c}
              variant="directory"
              onExploreCourse={onExploreCourse}
              onEnrollCourse={onSelectClassForAdmission}
            />
          ))}
        </div>

        {/* 3. Fee Overview: Compact List on Mobile, Clean Table on Desktop */}
        <div className="pt-4 sm:pt-6 border-t border-slate-200/80 dark:border-slate-800/80 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
            <div>
              <p className="text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400">
                Fee Overview
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Complete Fee &amp; Timing Matrix
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monthly tuition fees across all batches
            </p>
          </div>

          {/* Mobile Compact Fee Rows */}
          <div className="md:hidden rounded-xl border border-slate-200/80 dark:border-slate-800/80 divide-y divide-slate-200/80 dark:divide-slate-800/80 bg-slate-50/40 dark:bg-slate-900/40">
            {publishedCourses.map((course) => (
              <button
                key={`mobile-fee-${course.id}`}
                id={`btn-mobile-fee-row-${course.slug}`}
                type="button"
                onClick={() => onExploreCourse(course.slug)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {course.className}
                    <span className="ml-1.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      · {course.timing}
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {course.badge} · {course.batchSize}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-display text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                    {course.monthlyFeeFormatted}
                    <span className="text-[10px] font-normal text-slate-500">/mo</span>
                  </span>
                  <ArrowRight size={12} className="text-slate-400" />
                </div>
              </button>
            ))}
          </div>

          {/* Desktop Comparison Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800/80">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Program</th>
                  <th className="px-4 py-3 font-semibold">Monthly Fee</th>
                  <th className="px-4 py-3 font-semibold">Timing</th>
                  <th className="px-4 py-3 font-semibold">Batch Size</th>
                  <th className="px-4 py-3 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-slate-700 dark:text-slate-300">
                {publishedCourses.map((course) => (
                  <tr
                    key={course.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-display font-bold text-slate-900 dark:text-white text-sm">
                      {course.className}
                    </td>
                    <td className="px-4 py-3 font-medium text-amber-700 dark:text-amber-400">
                      {course.badge}
                    </td>
                    <td className="px-4 py-3 font-display font-bold text-slate-900 dark:text-white tabular-nums text-sm">
                      {course.monthlyFeeFormatted}
                      <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400"> /mo</span>
                    </td>
                    <td className="px-4 py-3">{course.timing}</td>
                    <td className="px-4 py-3">{course.batchSize}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        id={`btn-table-view-${course.slug}`}
                        type="button"
                        onClick={() => onExploreCourse(course.slug)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer"
                      >
                        <span>View</span>
                        <ArrowRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. Clean Guidance Strip */}
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/60 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400">
              Need help choosing a batch?
            </p>
            <h3 className="font-display text-base sm:text-xl font-bold text-slate-900 dark:text-white">
              Speak with our Pihani admission desk
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Get batch timing advice and fee details before enrolling.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0">
            <button
              id="btn-dir-request-callback"
              type="button"
              onClick={() => (onOpenCallbackDrawer ? onOpenCallbackDrawer() : onSelectClassForAdmission('Class 10'))}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs px-4 py-2.5 transition-colors cursor-pointer min-h-[42px]"
            >
              <PhoneCall size={14} />
              <span>Callback</span>
            </button>
            <a
              id="link-dir-call-office"
              href="tel:+918707738284"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold text-xs px-4 py-2.5 hover:border-amber-400 transition-colors min-h-[42px] tabular-nums"
            >
              <Phone size={14} />
              <span>8707738284</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
