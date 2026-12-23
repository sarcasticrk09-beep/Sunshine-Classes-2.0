import React from 'react';
import {
  ArrowRight,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall
} from 'lucide-react';

interface ContactSectionProps {
  onNavigateSection?: (section: string) => void;
  onOpenCallbackDrawer?: () => void;
}

export const ContactSection: React.FC<ContactSectionProps> = ({
  onNavigateSection,
  onOpenCallbackDrawer
}) => {
  const handleOpenContact = () => {
    if (onNavigateSection) {
      onNavigateSection('contact');
    } else {
      window.location.href = '/contact';
    }
  };

  return (
    <section
      id="contact-preview"
      className="py-8 sm:py-16 lg:py-20 bg-slate-50/70 dark:bg-slate-900/40"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-4 sm:space-y-8">
        {/* Compact Editorial Header */}
        <div className="flex items-start sm:items-end justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-3.5 sm:pb-5">
          <div className="space-y-1 min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400">
              <MapPin size={13} className="shrink-0" />
              <span>Contact &amp; Inquiry</span>
            </p>
            <h2 className="font-display text-lg sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              Reach Sunshine Classes
            </h2>
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-sm text-slate-600 dark:text-slate-400">
              <Clock size={12} className="text-slate-400 shrink-0 sm:w-[14px] sm:h-[14px]" />
              <span>Mon–Sun, 10 AM – 7 PM</span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span>Pihani, Hardoi</span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {onOpenCallbackDrawer && (
              <button
                id="btn-contact-open-callback"
                type="button"
                onClick={onOpenCallbackDrawer}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs px-3 py-2 transition-colors cursor-pointer whitespace-nowrap min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                <PhoneCall size={13} className="shrink-0" />
                <span>Callback</span>
              </button>
            )}
            <button
              id="btn-homepage-contact-us-full"
              type="button"
              onClick={handleOpenContact}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md"
            >
              <span className="sm:hidden">Helpdesk</span>
              <span className="hidden sm:inline">Open full helpdesk</span>
              <ArrowRight size={14} className="shrink-0" />
            </button>
          </div>
        </div>

        {/* Mobile: Compact Single Grouped List | Desktop: 3-Column Icon Cards */}
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 divide-y divide-slate-200/80 dark:divide-slate-800/80 md:rounded-none md:border-0 md:bg-transparent md:dark:bg-transparent md:divide-y-0 md:grid md:grid-cols-3 md:gap-5">
          {/* Call Admission Desk */}
          <a
            id="card-contact-phone"
            href="tel:+918707738284"
            className="p-3.5 sm:p-5 md:rounded-xl md:border md:border-slate-200/80 md:dark:border-slate-800/80 md:bg-white md:dark:bg-slate-900 flex items-center md:items-start gap-3 hover:bg-slate-50 md:hover:bg-white md:hover:border-amber-400 md:dark:hover:border-amber-500/70 transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Phone size={17} />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5 md:space-y-1">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
                Call admission desk
              </p>
              <p className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white tabular-nums break-words">
                8707738284
                <span className="hidden md:inline text-slate-400 font-normal mx-1.5">·</span>
                <span className="block md:inline text-xs sm:text-sm md:text-base font-semibold md:font-bold text-slate-600 dark:text-slate-300 md:text-slate-900 md:dark:text-white">
                  9161586254
                </span>
              </p>
              <p className="hidden md:block text-xs text-slate-500 dark:text-slate-400">
                Batch timings, admissions &amp; fees
              </p>
              <span className="hidden md:inline-flex items-center gap-1 pt-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                <span>Call now</span>
                <ArrowRight size={13} />
              </span>
            </div>
            <ChevronRight size={16} className="text-slate-400 shrink-0 md:hidden" />
          </a>

          {/* WhatsApp Inquiry */}
          <a
            id="card-contact-whatsapp"
            href="https://wa.me/919161586254?text=Hello!%20I%20want%20to%20inquire%20about%20Sunshine%20Classes%20tuitions."
            target="_blank"
            rel="noopener noreferrer"
            className="p-3.5 sm:p-5 md:rounded-xl md:border md:border-slate-200/80 md:dark:border-slate-800/80 md:bg-white md:dark:bg-slate-900 flex items-center md:items-start gap-3 hover:bg-slate-50 md:hover:bg-white md:hover:border-emerald-400 md:dark:hover:border-emerald-500/70 transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <MessageCircle size={17} />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5 md:space-y-1">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
                WhatsApp inquiry
              </p>
              <p className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                Direct office reply
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                Usually replies in ~15 mins
              </p>
              <span className="hidden md:inline-flex items-center gap-1 pt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <span>Message on WhatsApp</span>
                <ArrowRight size={13} />
              </span>
            </div>
            <ChevronRight size={16} className="text-slate-400 shrink-0 md:hidden" />
          </a>

          {/* Visit Campus */}
          <a
            id="btn-campus-map-link"
            href="https://maps.app.goo.gl/Z7BuSwoBFkvghk5e8"
            target="_blank"
            rel="noopener noreferrer"
            className="p-3.5 sm:p-5 md:rounded-xl md:border md:border-slate-200/80 md:dark:border-slate-800/80 md:bg-white md:dark:bg-slate-900 flex items-center md:items-start gap-3 hover:bg-slate-50 md:hover:bg-white md:hover:border-blue-400 md:dark:hover:border-blue-500/70 transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
              <MapPin size={17} />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5 md:space-y-1">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
                Visit campus
              </p>
              <p className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white leading-snug break-words">
                Mohalla Mishrana, Pihani
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                Opp. Subhash Park · 241406
              </p>
              <span className="hidden md:inline-flex items-center gap-1 pt-1 text-xs font-semibold text-blue-700 dark:text-blue-400">
                <span>Open in Google Maps</span>
                <ExternalLink size={12} />
              </span>
            </div>
            <ExternalLink size={15} className="text-slate-400 shrink-0 md:hidden" />
          </a>
        </div>
      </div>
    </section>
  );
};
