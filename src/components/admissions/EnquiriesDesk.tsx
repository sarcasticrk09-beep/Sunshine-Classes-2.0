import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  AlertCircle,
  Inbox,
  ShieldCheck,
  Bell
} from 'lucide-react';
import { getCachedIdToken } from '../../lib/supabase';

export type EnquiryType = 'CALLBACK_INQUIRY' | 'CONTACT_INQUIRY' | 'ENROLLMENT_SUPPORT';
export type EnquiryStatus = 'PENDING' | 'CONTACTED' | 'RESOLVED' | 'IGNORED';

export interface AdminEnquiryItem {
  id: string;
  studentName: string;
  email: string;
  mobile: string;
  className: string;
  type?: EnquiryType;
  errorMessage: string;
  notes?: string;
  status: EnquiryStatus;
  timestamp: string;
  updatedAt?: string;
}

const getTypeMeta = (item: AdminEnquiryItem): { label: string; kind: EnquiryType; cls: string } => {
  const raw = String(item.type || item.errorMessage || '').toUpperCase();
  if (raw === 'CALLBACK_INQUIRY') {
    return {
      label: 'Callback Request',
      kind: 'CALLBACK_INQUIRY',
      cls: 'bg-amber-50 text-amber-800 border-amber-200'
    };
  }
  if (raw === 'CONTACT_INQUIRY') {
    return {
      label: 'Contact Inquiry',
      kind: 'CONTACT_INQUIRY',
      cls: 'bg-sky-50 text-sky-800 border-sky-200'
    };
  }
  return {
    label: 'Enrollment Support',
    kind: 'ENROLLMENT_SUPPORT',
    cls: 'bg-rose-50 text-rose-800 border-rose-200'
  };
};

const getStatusBadge = (status: EnquiryStatus): string => {
  switch (status) {
    case 'RESOLVED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'CONTACTED':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'IGNORED':
      return 'bg-slate-100 text-slate-600 border-slate-200';
    default:
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
};

const formatDateTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

interface PipelineStatusSummary {
  checkedAt: string;
  storage: {
    privateDiskActive: boolean;
    inMemoryActive: boolean;
    cloudDbConfigured: boolean;
  };
  channels: {
    inAppActive: boolean;
    smtpConfigured: boolean;
    smtpProvider: string;
    whatsappConfigured: boolean;
  };
  admissions: {
    total: number;
    approved: number;
    pending: number;
    needMoreInfo: number;
    rejected: number;
    integrityIssues: number;
  };
  enquiries: {
    total: number;
    pending: number;
    contacted: number;
    resolved: number;
    ignored: number;
    callbacks: number;
    contact: number;
    support: number;
  };
  dispatches: Array<{
    id: string;
    eventType: string;
    referenceId: string;
    recipient: string;
    title: string;
    channels: {
      inApp: { status: string; detail: string };
      email: { status: string; detail: string };
      whatsapp: { status: string; detail: string };
    };
    timestamp: string;
  }>;
}

const formatDispatchChip = (status: string): string => {
  if (status === 'SENT') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'FAILED') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (status === 'QUEUED') return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
};

const formatDispatchLabel = (status: string): string => {
  if (status === 'SENT') return 'Sent';
  if (status === 'FAILED') return 'Failed';
  if (status === 'QUEUED') return 'Queued';
  if (status === 'SKIPPED_NO_EMAIL') return 'No email';
  return 'Not configured';
};

export const EnquiriesDesk: React.FC<{ onPendingCountChange?: (count: number) => void }> = ({
  onPendingCountChange
}) => {
  const [items, setItems] = useState<AdminEnquiryItem[]>([]);
  const [pipelineStatus, setPipelineStatus] = useState<PipelineStatusSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PENDING' | EnquiryType>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const authHeaders = () => {
    const token = getCachedIdToken() || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchEnquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = authHeaders();
      const [res, statusRes] = await Promise.all([
        fetch('/api/admin/support-tickets', { method: 'GET', headers, credentials: 'include' }),
        fetch('/api/admin/pipeline-status', { method: 'GET', headers, credentials: 'include' }).catch(() => null)
      ]);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.status !== 'success') {
        throw new Error(json.message || json.error || `Failed to load enquiries (HTTP ${res.status}).`);
      }
      const list = Array.isArray(json.data) ? (json.data as AdminEnquiryItem[]) : [];
      setItems(list);
      if (onPendingCountChange) {
        onPendingCountChange(list.filter((item) => item.status === 'PENDING').length);
      }

      if (statusRes && statusRes.ok) {
        const statusJson = await statusRes.json().catch(() => null);
        if (statusJson?.status === 'success') {
          setPipelineStatus(statusJson as PipelineStatusSummary);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load enquiries right now.');
    } finally {
      setLoading(false);
    }
  }, [onPendingCountChange]);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  const handleStatusUpdate = async (ticketId: string, status: EnquiryStatus) => {
    setBusyId(ticketId);
    setError(null);
    try {
      const res = await fetch('/api/admin/update-support-ticket', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ ticketId, status })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.status !== 'success') {
        throw new Error(json.message || 'Could not update status.');
      }
      setItems((prev) => {
        const next = prev.map((it) => (it.id === ticketId ? { ...it, status } : it));
        if (onPendingCountChange) {
          onPendingCountChange(next.filter((item) => item.status === 'PENDING').length);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update enquiry status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (ticketId: string) => {
    setBusyId(ticketId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/support-tickets/${encodeURIComponent(ticketId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include'
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.status !== 'success') {
        throw new Error(json.message || 'Could not delete record.');
      }
      setItems((prev) => {
        const next = prev.filter((it) => it.id !== ticketId);
        if (onPendingCountChange) {
          onPendingCountChange(next.filter((item) => item.status === 'PENDING').length);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete record.');
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(() => {
    const pending = items.filter((i) => i.status === 'PENDING').length;
    const callbacks = items.filter((i) => getTypeMeta(i).kind === 'CALLBACK_INQUIRY').length;
    const contact = items.filter((i) => getTypeMeta(i).kind === 'CONTACT_INQUIRY').length;
    const support = items.filter((i) => getTypeMeta(i).kind === 'ENROLLMENT_SUPPORT').length;
    return { all: items.length, pending, callbacks, contact, support };
  }, [items]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      const meta = getTypeMeta(item);
      if (activeFilter === 'PENDING' && item.status !== 'PENDING') return false;
      if (
        (activeFilter === 'CALLBACK_INQUIRY' ||
          activeFilter === 'CONTACT_INQUIRY' ||
          activeFilter === 'ENROLLMENT_SUPPORT') &&
        meta.kind !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.studentName.toLowerCase().includes(q) ||
        item.mobile.includes(q) ||
        item.className.toLowerCase().includes(q) ||
        (item.email || '').toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q) ||
        (item.errorMessage || '').toLowerCase().includes(q)
      );
    });
  }, [items, activeFilter, searchTerm]);

  return (
    <div id="enquiries-desk-container" className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-3xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold font-display text-slate-900">
              Website Enquiries & Callbacks
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              All callback drawer requests, contact form messages, and enrollment support reports in one place.
            </p>
          </div>
          <button
            id="btn-refresh-enquiries-desk"
            type="button"
            onClick={fetchEnquiries}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter enquiries">
            {[
              { id: 'ALL' as const, label: `All (${counts.all})` },
              { id: 'PENDING' as const, label: `Pending (${counts.pending})` },
              { id: 'CALLBACK_INQUIRY' as const, label: `Callbacks (${counts.callbacks})` },
              { id: 'CONTACT_INQUIRY' as const, label: `Contact (${counts.contact})` },
              { id: 'ENROLLMENT_SUPPORT' as const, label: `Support (${counts.support})` }
            ].map((tab) => (
              <button
                key={tab.id}
                id={`btn-enquiries-filter-${tab.id.toLowerCase()}`}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer border ${
                  activeFilter === tab.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="input-enquiries-search"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, mobile, class..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-800 outline-none focus:border-amber-500 focus:bg-white"
            />
          </div>
        </div>

        {error && (
          <div
            id="alert-enquiries-error"
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {pipelineStatus && (
        <div
          id="pipeline-integrity-summary"
          className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <ShieldCheck size={15} className={pipelineStatus.admissions.integrityIssues === 0 ? 'text-emerald-600' : 'text-amber-600'} />
              <span>Write Integrity & Notification Dispatches</span>
            </div>
            <span className="text-[11px] text-slate-500">
              Checked {formatDateTime(pipelineStatus.checkedAt)}
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
              <p className="text-[11px] font-medium text-slate-500">Active Admissions</p>
              <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                {pipelineStatus.admissions.total} total · {pipelineStatus.admissions.pending} pending
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {pipelineStatus.admissions.approved} approved · {pipelineStatus.admissions.needMoreInfo} info requested · {pipelineStatus.admissions.integrityIssues} issues
              </p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
              <p className="text-[11px] font-medium text-slate-500">Storage Persistence</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {pipelineStatus.storage.privateDiskActive ? 'Private Disk Active' : 'Unavailable'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Cloud DB: {pipelineStatus.storage.cloudDbConfigured ? 'Connected' : 'Not configured (disk active)'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
              <p className="text-[11px] font-medium text-slate-500">Email Alerts (SMTP)</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {pipelineStatus.channels.smtpConfigured ? 'Configured' : 'Not configured'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {pipelineStatus.channels.smtpConfigured ? `Provider: ${pipelineStatus.channels.smtpProvider}` : 'Add SMTP/Brevo credentials to send'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
              <p className="text-[11px] font-medium text-slate-500">WhatsApp & In-App</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                In-App Active
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                WhatsApp API: {pipelineStatus.channels.whatsappConfigured ? 'Configured' : 'Not configured (use direct link)'}
              </p>
            </div>
          </div>

          {pipelineStatus.dispatches.length > 0 && (
            <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <Bell size={12} className="text-slate-400" />
                <span>Recent Notification Dispatches</span>
              </div>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                {pipelineStatus.dispatches.slice(0, 6).map((d) => (
                  <div
                    key={d.id}
                    id={`dispatch-row-${d.id}`}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 px-3 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-800">{d.title}</span>
                      <span className="text-slate-400 ml-1.5">({d.referenceId})</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <span className={`rounded border px-1.5 py-0.5 font-semibold ${formatDispatchChip(d.channels.inApp.status)}`}>
                        In-App: {formatDispatchLabel(d.channels.inApp.status)}
                      </span>
                      <span
                        title={d.channels.email.detail}
                        className={`rounded border px-1.5 py-0.5 font-semibold ${formatDispatchChip(d.channels.email.status)}`}
                      >
                        Email: {formatDispatchLabel(d.channels.email.status)}
                      </span>
                      <span
                        title={d.channels.whatsapp.detail}
                        className={`rounded border px-1.5 py-0.5 font-semibold ${formatDispatchChip(d.channels.whatsapp.status)}`}
                      >
                        WA: {formatDispatchLabel(d.channels.whatsapp.status)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div
          id="enquiries-empty-state"
          className="rounded-2xl border border-dashed border-slate-200 bg-white py-12 px-4 text-center"
        >
          <Inbox size={26} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            {loading ? 'Loading enquiries...' : 'No enquiries match this filter'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            New callback requests, contact messages, and enrollment support reports will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((item) => {
            const meta = getTypeMeta(item);
            const cleanPhone = String(item.mobile || '').replace(/\D/g, '');
            const waText = encodeURIComponent(
              `Hello ${item.studentName}, this is Sunshine Classes Pihani following up on your ${meta.label.toLowerCase()} for ${item.className}.`
            );
            const isBusy = busyId === item.id;

            return (
              <div
                key={item.id}
                id={`enquiry-card-${item.id}`}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.cls}`}>
                        {meta.label}
                      </span>
                      <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadge(item.status)}`}>
                        {item.status}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 truncate">{item.studentName}</h3>
                    <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 mt-0.5">
                      <Clock size={11} />
                      <span>{formatDateTime(item.timestamp)}</span>
                    </p>
                  </div>

                  <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 shrink-0">
                    {item.className}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 border-t border-slate-100 pt-2.5">
                  <a
                    id={`link-enquiry-call-${item.id}`}
                    href={`tel:+91${cleanPhone}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-800 hover:text-amber-600 tabular-nums"
                  >
                    <Phone size={13} className="text-slate-400" />
                    <span>{cleanPhone || item.mobile}</span>
                  </a>
                  {item.email && (
                    <a
                      id={`link-enquiry-mail-${item.id}`}
                      href={`mailto:${item.email}`}
                      className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 truncate"
                    >
                      <Mail size={13} className="text-slate-400 shrink-0" />
                      <span className="truncate">{item.email}</span>
                    </a>
                  )}
                </div>

                {meta.kind === 'ENROLLMENT_SUPPORT' && item.errorMessage && item.errorMessage !== 'ENROLLMENT_SUPPORT' && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-800">
                    <span className="font-semibold">Reported issue: </span>
                    {item.errorMessage}
                  </div>
                )}

                {item.notes && (
                  <p className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-700 leading-relaxed">
                    {item.notes}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    <a
                      id={`link-enquiry-wa-${item.id}`}
                      href={`https://wa.me/91${cleanPhone}?text=${waText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800"
                    >
                      <MessageCircle size={12} />
                      <span>WhatsApp</span>
                    </a>
                    {item.status === 'PENDING' && (
                      <button
                        id={`btn-enquiry-contacted-${item.id}`}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusUpdate(item.id, 'CONTACTED')}
                        className="rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-[11px] font-semibold text-blue-700 cursor-pointer disabled:opacity-50"
                      >
                        Mark Contacted
                      </button>
                    )}
                    {item.status !== 'RESOLVED' && (
                      <button
                        id={`btn-enquiry-resolve-${item.id}`}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusUpdate(item.id, 'RESOLVED')}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 size={12} />
                        <span>Resolve</span>
                      </button>
                    )}
                    {item.status === 'PENDING' && (
                      <button
                        id={`btn-enquiry-ignore-${item.id}`}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusUpdate(item.id, 'IGNORED')}
                        className="rounded-md border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer disabled:opacity-50"
                      >
                        Ignore
                      </button>
                    )}
                  </div>

                  <button
                    id={`btn-enquiry-delete-${item.id}`}
                    type="button"
                    disabled={isBusy}
                    aria-label={`Delete enquiry from ${item.studentName}`}
                    onClick={() => handleDelete(item.id)}
                    className="inline-flex items-center justify-center rounded-md border border-slate-200 hover:border-red-200 hover:bg-red-50 p-1.5 text-slate-400 hover:text-red-600 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
