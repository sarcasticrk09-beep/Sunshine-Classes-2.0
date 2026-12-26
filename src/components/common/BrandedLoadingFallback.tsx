import React from 'react';

interface BrandedLoadingFallbackProps {
  label?: string;
  fullScreen?: boolean;
  id?: string;
}

export const BrandedLoadingFallback: React.FC<BrandedLoadingFallbackProps> = ({
  label = 'Loading Sunshine Classes...',
  fullScreen = false,
  id = 'branded-loading-fallback'
}) => {
  return (
    <div
      id={id}
      role="status"
      aria-live="polite"
      className={`${
        fullScreen ? 'min-h-screen' : 'min-h-[320px] py-20'
      } w-full flex flex-col items-center justify-center px-5 text-center bg-slate-50 dark:bg-[#0b1120] transition-colors`}
    >
      <div className="inline-flex items-center gap-2.5 mb-4">
        <img
          src="/logo.png"
          alt="Sunshine Classes"
          className="w-9 h-9 rounded-lg object-contain"
        />
        <span className="text-[1.05rem] font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          Sunshine Classes
        </span>
      </div>
      <div
        aria-hidden="true"
        className="w-40 h-[3px] rounded-full bg-slate-900/10 dark:bg-slate-50/15 overflow-hidden mb-4"
      >
        <div
          className="w-[45%] h-full rounded-full bg-amber-500"
          style={{ animation: 'ssr-slide 1.1s ease-in-out infinite' }}
        />
      </div>
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
        {label}
      </p>
    </div>
  );
};
