import React, { useState, useEffect } from 'react';
import { Topper } from '../../types';
import { resolveTopperPhotoUrl } from '../../utils/topperDrivePhotos';

export const getTopperInitials = (name: string): string => {
  if (!name) return 'SC';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

interface TopperCardProps {
  topper: Topper;
  variant?: 'standard' | 'featured';
  className?: string;
  idPrefix?: string;
  onSelect?: (topper: Topper) => void;
}

export const TopperCard: React.FC<TopperCardProps> = ({
  topper,
  className = '',
  idPrefix = 'topper-card',
  onSelect
}) => {
  const [imgError, setImgError] = useState(false);
  const name = topper.name || 'Student Name';
  const percentage = topper.percentage || topper.score || '0%';
  const studentClass = topper.studentClass || topper.class || 'Class 10';
  const academicYear = topper.academicYear || topper.year || '2025-2026';
  const board = topper.board || 'CBSE';
  const photo = resolveTopperPhotoUrl(topper);
  const initials = getTopperInitials(name);

  useEffect(() => {
    setImgError(false);
  }, [photo]);

  const rawId = String(topper.id || name)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-');
  const cardId = `${idPrefix.toLowerCase()}-${rawId}`;

  return (
    <button
      id={cardId}
      type="button"
      onClick={() => onSelect?.(topper)}
      className={`group block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-950 rounded-xl ${className}`}
    >
      {/* 4:5 Editorial Portrait Frame */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-900 ring-1 ring-slate-200/80 dark:ring-slate-800">
        {photo && !imgError ? (
          <img
            src={photo}
            alt={`${name} — ${percentage} (${studentClass} ${board}, ${academicYear})`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-top transition-transform duration-200 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900 px-4 text-center select-none">
            <span className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-400 dark:text-slate-600">
              {initials}
            </span>
            <span className="mt-2 text-[11px] font-medium text-slate-400 dark:text-slate-500 line-clamp-1">
              {academicYear}
            </span>
          </div>
        )}
      </div>

      {/* Minimal Unboxed Caption */}
      <div className="mt-3 space-y-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white leading-snug truncate group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors duration-200">
            {name}
          </h3>
          <span className="font-display text-sm sm:text-[15px] font-bold tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
            {percentage}
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
          <span>{studentClass}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>{board}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="tabular-nums">{academicYear}</span>
        </p>
      </div>
    </button>
  );
};
