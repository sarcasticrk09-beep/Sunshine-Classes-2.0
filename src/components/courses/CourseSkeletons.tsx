/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse bg-slate-200 dark:bg-slate-800 rounded-lg ${className}`} />
);

export const CourseCardSkeleton: React.FC = () => (
  <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm flex flex-col justify-between space-y-6">
    <div className="space-y-4">
      {/* Badge & Rating Row */}
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-4 w-16 rounded-md" />
      </div>

      {/* Title & Tagline */}
      <div className="space-y-2">
        <Skeleton className="h-7 w-3/4 rounded-md" />
        <Skeleton className="h-4 w-full rounded-md" />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-2 pt-2">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>

      {/* Subjects */}
      <div className="space-y-2 pt-2">
        <Skeleton className="h-3 w-20 rounded-md" />
        <div className="flex flex-wrap gap-1.5">
          <Skeleton className="h-6 w-16 rounded-lg" />
          <Skeleton className="h-6 w-20 rounded-lg" />
          <Skeleton className="h-6 w-14 rounded-lg" />
        </div>
      </div>

      {/* Features checklist */}
      <div className="space-y-2 pt-2">
        <Skeleton className="h-4 w-full rounded-md" />
        <Skeleton className="h-4 w-5/6 rounded-md" />
        <Skeleton className="h-4 w-4/5 rounded-md" />
      </div>
    </div>

    {/* Fee & Action Footer */}
    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
      <div className="space-y-1">
        <Skeleton className="h-3 w-16 rounded-md" />
        <Skeleton className="h-7 w-24 rounded-md" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-10 w-24 rounded-xl" />
        <Skeleton className="h-10 w-24 rounded-xl" />
      </div>
    </div>
  </div>
);

export const CourseDirectorySkeleton: React.FC = () => (
  <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16">
    {/* Hero Directory Skeleton */}
    <section className="bg-white dark:bg-slate-950 pt-6 sm:pt-10 pb-8 sm:pb-12 border-b border-slate-200 dark:border-slate-800">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-4">
        <Skeleton className="h-4 w-40 rounded-md" />
        <Skeleton className="h-9 sm:h-11 w-3/4 max-w-xl rounded-xl" />
        <Skeleton className="h-4 w-full max-w-lg rounded-md" />

        {/* Filter Tabs Skeleton */}
        <div className="flex items-center gap-2 pt-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
      </div>
    </section>

    {/* Main Directory Cards Grid Skeleton */}
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5].map((idx) => (
          <CourseCardSkeleton key={idx} />
        ))}
      </div>

      {/* Comparison Table Skeleton */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <Skeleton className="h-6 w-64 rounded-md" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((row) => (
            <Skeleton key={row} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </section>
  </div>
);

export const CourseDetailSkeleton: React.FC = () => (
  <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16">
    {/* Hero Section Skeleton */}
    <section className="bg-white dark:bg-slate-950 pt-6 sm:pt-10 pb-8 sm:pb-12 border-b border-slate-200 dark:border-slate-800">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Breadcrumb Skeleton */}
        <Skeleton className="h-4 w-44 rounded-md" />

        <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <div className="lg:col-span-7 space-y-4">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-10 w-5/6 rounded-xl" />
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-4/5 rounded-md" />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>

            <div className="pt-2">
              <Skeleton className="h-11 w-48 rounded-xl" />
            </div>
          </div>

          <div className="lg:col-span-5">
            <Skeleton className="h-72 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </section>

    {/* Body Content Skeleton */}
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Quick stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>

      {/* Subject tabs and syllabus */}
      <div className="space-y-6">
        <Skeleton className="h-8 w-64 rounded-md" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-28 rounded-xl" />
          <Skeleton className="h-10 w-28 rounded-xl" />
          <Skeleton className="h-10 w-28 rounded-xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-3xl" />
      </div>

      {/* Fee structure plans */}
      <div className="space-y-6">
        <Skeleton className="h-8 w-64 rounded-md" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((p) => (
            <Skeleton key={p} className="h-64 w-full rounded-3xl" />
          ))}
        </div>
      </div>
    </div>
  </div>
);
