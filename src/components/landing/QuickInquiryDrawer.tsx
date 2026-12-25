import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  PhoneCall,
  X
} from 'lucide-react';

interface QuickInquiryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  defaultClass?: string;
}

const CLASS_OPTIONS = [
  'Class 10',
  'Class 9',
  'Class 8',
  'Class 7',
  'Class 6',
  'Class 5',
  'Class 4',
  'Class 3',
  'Class 2',
  'Class 1'
];

const CALLBACK_SLOTS = [
  { id: 'morning', label: 'Morning (10–1)' },
  { id: 'afternoon', label: 'Afternoon (1–4)' },
  { id: 'evening', label: 'Evening (4–7)' }
];

const WHATSAPP_NUMBER = '919161586254';

export const QuickInquiryDrawer: React.FC<QuickInquiryDrawerProps> = ({
  isOpen,
  onClose,
  defaultClass = 'Class 10'
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [className, setClassName] = useState(defaultClass);
  const [slot, setSlot] = useState('evening');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && defaultClass) {
      setClassName(defaultClass);
    }
  }, [isOpen, defaultClass]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const selectedSlotLabel = CALLBACK_SLOTS.find((s) => s.id === slot)?.label || 'Evening (4–7)';

  const buildWhatsAppUrl = () => {
    const parts = [
      'Hello! I would like to inquire about Sunshine Classes admission.',
      name.trim() ? `Name: ${name.trim()}` : '',
      `Class: ${className}`,
      mobile.trim() ? `Mobile: ${mobile.trim()}` : '',
      `Preferred Call Time: ${selectedSlotLabel}`,
      note.trim() ? `Question: ${note.trim()}` : ''
    ].filter(Boolean);
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(parts.join('\n'))}`;
  };

  const handleClose = () => {
    setErrorMsg(null);
    onClose();
  };

  const handleReset = () => {
    setName('');
    setMobile('');
    setNote('');
    setErrorMsg(null);
    setTicketId(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    const cleanedMobile = mobile.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setErrorMsg('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[0-9]{10}$/.test(cleanedMobile)) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'CALLBACK_INQUIRY',
          studentName: trimmedName,
          mobile: cleanedMobile,
          className,
          errorMessage: 'CALLBACK_INQUIRY',
          notes: `Preferred callback: ${selectedSlotLabel}${note.trim() ? ` | Note: ${note.trim()}` : ''}`
        })
      });

      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Could not submit your callback request.');
      }

      setTicketId(data.ticketId || 'logged');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error. Please try WhatsApp instead.';
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          id="drawer-quick-inquiry-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-quick-inquiry-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={handleClose}
        >
          <motion.div
            id="drawer-quick-inquiry-panel"
            initial={prefersReducedMotion ? { opacity: 0 } : { y: 48, opacity: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: 40, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden flex justify-center pt-2.5">
              <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-3 sm:pt-5 pb-3.5 border-b border-slate-200/80 dark:border-slate-800/80">
              <div className="space-y-0.5 min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  <PhoneCall size={12} className="shrink-0" />
                  <span>Quick Admission Help</span>
                </p>
                <h2
                  id="drawer-quick-inquiry-title"
                  className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-tight"
                >
                  Request a Callback
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Our Pihani office calls back during your preferred slot or replies directly on WhatsApp.
                </p>
              </div>

              <button
                id="btn-close-quick-inquiry"
                type="button"
                aria-label="Close callback drawer"
                onClick={handleClose}
                className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto">
              {ticketId ? (
                <div className="py-4 text-center space-y-4">
                  <div className="h-11 w-11 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 size={24} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Callback request received
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      We will call <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{mobile}</span> during{' '}
                      <span className="font-semibold text-slate-900 dark:text-white">{selectedSlotLabel}</span> regarding {className}.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2 pt-2">
                    <a
                      id="link-quick-inquiry-success-whatsapp"
                      href={buildWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-2.5 px-4 transition-colors min-h-[42px]"
                    >
                      <MessageCircle size={15} />
                      <span>Message on WhatsApp too</span>
                    </a>
                    <button
                      id="btn-quick-inquiry-done"
                      type="button"
                      onClick={handleReset}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs py-2.5 px-4 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px]"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="input-quick-inquiry-name"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Parent or Student Name
                    </label>
                    <input
                      id="input-quick-inquiry-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter full name"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-amber-500 min-h-[42px]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="input-quick-inquiry-mobile"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Mobile Number
                      </label>
                      <input
                        id="input-quick-inquiry-mobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="10-digit number"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-amber-500 tabular-nums min-h-[42px]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="select-quick-inquiry-class"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Class
                      </label>
                      <select
                        id="select-quick-inquiry-class"
                        value={className}
                        onChange={(e) => setClassName(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-amber-500 min-h-[42px]"
                      >
                        {CLASS_OPTIONS.map((cls) => (
                          <option key={cls} value={cls}>
                            {cls}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Preferred Call Time */}
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <Clock size={12} className="text-slate-400" />
                      <span>Preferred call time</span>
                    </span>
                    <div
                      role="group"
                      aria-label="Preferred callback time"
                      className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1"
                    >
                      {CALLBACK_SLOTS.map((item) => {
                        const isActive = slot === item.id;
                        return (
                          <button
                            key={item.id}
                            id={`btn-quick-inquiry-slot-${item.id}`}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => setSlot(item.id)}
                            className={`rounded-md px-1.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[34px] ${
                              isActive
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="textarea-quick-inquiry-note"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Question <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="textarea-quick-inquiry-note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Batch timing, monthly fees, trial class..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-amber-500 min-h-[40px]"
                    />
                  </div>

                  {errorMsg && (
                    <p
                      id="text-quick-inquiry-error"
                      role="alert"
                      className="text-xs font-medium text-red-600 dark:text-red-400"
                    >
                      {errorMsg}
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-2 pt-1">
                    <button
                      id="btn-quick-inquiry-submit"
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors cursor-pointer min-h-[44px]"
                    >
                      <PhoneCall size={15} />
                      <span>{isSubmitting ? 'Sending request...' : 'Request Callback'}</span>
                    </button>

                    <a
                      id="link-quick-inquiry-whatsapp"
                      href={buildWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold text-xs py-2.5 px-4 transition-colors min-h-[42px]"
                    >
                      <MessageCircle size={15} />
                      <span>Send details on WhatsApp instead</span>
                    </a>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
