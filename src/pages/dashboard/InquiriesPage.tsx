import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ExternalLink, MessageCircle, Phone, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { listAgentInquiries, updateInquiryStatus } from '../../services/firestoreService';
import { extractFriendlyErrorMessage } from '../../lib/firebase';
import { formatTimestamp, isValidPhoneNumber, normalizeWhatsAppDigits } from '../../lib/utils';
import type { Inquiry, InquiryStatus } from '../../types';

type InquiryFilter = 'all' | InquiryStatus;

export function InquiriesPage() {
  const { userProfile } = useAuth();
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<InquiryFilter>('all');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!userProfile?.uid) return;
    let active = true;
    setLoading(true);
    listAgentInquiries(userProfile.uid)
      .then((data) => {
        if (!active) return;
        setInquiries(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractFriendlyErrorMessage(err));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userProfile?.uid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false;
      if (!q) return true;
      return (
        item.customerName.toLowerCase().includes(q) ||
        item.customerPhone.toLowerCase().includes(q) ||
        item.propertyTitle.toLowerCase().includes(q) ||
        item.propertySlug.toLowerCase().includes(q)
      );
    });
  }, [inquiries, filter, search]);

  async function handleStatusChange(inquiry: Inquiry, nextStatus: InquiryStatus) {
    if (inquiry.status === 'closed') return;
    setUpdatingId(inquiry.id);
    setError(null);
    try {
      await updateInquiryStatus(inquiry.id, nextStatus);
      setInquiries((prev) =>
        prev.map((item) => (item.id === inquiry.id ? { ...item, status: nextStatus } : item))
      );
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1B36] tracking-tight">Buyer Inquiries</h1>
        <p className="text-sm text-slate-600 mt-1">
          Leads submitted directly through your public PropNexa property links.
        </p>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by buyer name, phone, or property..."
            className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#059669] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'new', label: 'New' },
              { key: 'contacted', label: 'Contacted' },
              { key: 'closed', label: 'Closed' },
            ] as { key: InquiryFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.key
                  ? 'bg-white text-[#0B1B36] shadow-xs'
                  : 'text-slate-600 hover:text-[#0B1B36]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="text-base font-bold text-[#0B1B36] mb-1.5">
            {inquiries.length === 0 ? 'No buyer inquiries yet' : 'No inquiries match this filter'}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {inquiries.length === 0
              ? 'Share your published property links with prospective buyers. Every callback form submission appears here immediately.'
              : 'Try clearing your search or switching the status tab.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((inq) => {
            const canWhatsAppBuyer = isValidPhoneNumber(inq.customerPhone);
            const replyWaUrl = canWhatsAppBuyer
              ? `https://wa.me/${normalizeWhatsAppDigits(inq.customerPhone)}?text=${encodeURIComponent(
                  `Hello ${inq.customerName}, thank you for your inquiry on "${inq.propertyTitle}". How can I assist you with a site visit?`
                )}`
              : null;

            return (
              <div
                key={inq.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-5"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#0B1B36] text-sm">{inq.customerName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{inq.customerPhone}</span>
                    {inq.customerEmail && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{inq.customerEmail}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{formatTimestamp(inq.createdAt)}</span>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">{inq.message}</p>

                  <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
                    <Link
                      to={`/property/${inq.propertySlug}`}
                      className="inline-flex items-center gap-1 font-medium text-[#059669] hover:text-[#047857]"
                    >
                      Property: {inq.propertyTitle}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                  {replyWaUrl && (
                    <a
                      href={replyWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp Reply
                    </a>
                  )}

                  {canWhatsAppBuyer && (
                    <a
                      href={`tel:${inq.customerPhone}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B1B36] border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call
                    </a>
                  )}

                  <select
                    aria-label="Inquiry status"
                    disabled={updatingId === inq.id || inq.status === 'closed'}
                    value={inq.status}
                    onChange={(e) => void handleStatusChange(inq, e.target.value as InquiryStatus)}
                    className="px-3 py-1.5 text-xs font-medium text-[#0B1B36] bg-white border border-slate-200 rounded-lg focus:border-[#059669] focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    <option value="new">Status: New</option>
                    <option value="contacted">Status: Contacted</option>
                    <option value="closed">Status: Closed</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
