import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  PlusSquare,
  ArrowRight,
  Phone,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  listAgentInquiries,
  listAgentProperties,
  listAgentPropertyViews,
} from '../../services/firestoreService';
import { extractFriendlyErrorMessage } from '../../lib/firebase';
import { formatINR, formatTimestamp, getPublicPropertyUrl } from '../../lib/utils';
import { SafeImage } from '../../components/SafeImage';
import type { Inquiry, Property, PropertyView } from '../../types';

export function DashboardOverviewPage() {
  const { userProfile } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [views, setViews] = useState<PropertyView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!userProfile?.uid) return;
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      listAgentProperties(userProfile.uid),
      listAgentInquiries(userProfile.uid),
      listAgentPropertyViews(userProfile.uid),
    ])
      .then(([propsData, inqData, viewsData]) => {
        if (!active) return;
        setProperties(propsData);
        setInquiries(inqData);
        setViews(viewsData);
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

  const totalProperties = properties.length;
  const activeListings = properties.filter(
    (p) => p.publishStatus === 'published' && p.availabilityStatus === 'available'
  ).length;
  const soldProperties = properties.filter((p) => p.availabilityStatus === 'sold').length;
  const rentedProperties = properties.filter((p) => p.availabilityStatus === 'rented').length;
  const totalViews = views.length;
  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;

  const viewsBySlug = views.reduce<Record<string, number>>((acc, v) => {
    acc[v.propertyId] = (acc[v.propertyId] || 0) + 1;
    return acc;
  }, {});

  async function handleCopyLink(slug: string) {
    try {
      await navigator.clipboard.writeText(getPublicPropertyUrl(slug));
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  const missingWhatsApp = !userProfile?.whatsappNumber && !userProfile?.phone;

  return (
    <div className="space-y-8">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1B36] tracking-tight">
            Welcome back, {userProfile?.displayName?.split(' ')[0] || 'Agent'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {userProfile?.agencyName
              ? `${userProfile.agencyName} · Portfolio overview & live listing metrics`
              : 'Portfolio overview & live listing metrics'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/dashboard/inquiries"
            className="px-4 py-2 text-sm font-medium text-[#0B1B36] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            Inquiries ({inquiries.length})
          </Link>
          <Link
            to="/dashboard/properties"
            className="px-4 py-2 text-sm font-medium text-[#0B1B36] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            Manage Listings
          </Link>
        </div>
      </div>

      {/* Onboarding Prompt if WhatsApp number missing */}
      {missingWhatsApp && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-[#059669] mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#0B1B36]">
                Add your WhatsApp number to enable instant click-to-chat on every property link
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Buyers visiting your public listing links will message you directly with the
                property ID, locality, and price pre-filled.
              </p>
            </div>
          </div>
          <Link
            to="/dashboard/profile"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg whitespace-nowrap shrink-0"
          >
            Complete Profile
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Properties', value: totalProperties, sub: `Limit: ${userProfile?.propertyLimit ?? 5}` },
          { label: 'Active Listings', value: activeListings, sub: 'Published & available' },
          { label: 'Sold Properties', value: soldProperties, sub: 'Closed sale mandates' },
          { label: 'Rented Properties', value: rentedProperties, sub: 'Leased mandates' },
          { label: 'Property Views', value: totalViews, sub: 'Public link visits' },
          { label: 'New Inquiries', value: newInquiriesCount, sub: `${inquiries.length} total leads` },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500 mb-2">{kpi.label}</p>
            {loading ? (
              <div className="h-8 w-14 bg-slate-100 rounded animate-pulse mb-1" />
            ) : (
              <p className="text-2xl font-bold text-[#0B1B36] font-mono tabular-nums">
                {kpi.value.toLocaleString('en-IN')}
              </p>
            )}
            <p className="text-[11px] text-slate-400 mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Recent Properties Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="text-base font-bold text-[#0B1B36]">Recent Properties</h2>
          <Link
            to="/dashboard/properties"
            className="text-xs font-semibold text-[#059669] hover:text-[#047857] whitespace-nowrap"
          >
            View All Properties
          </Link>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : properties.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="text-base font-bold text-[#0B1B36] mb-1.5">
              No properties listed yet
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
              Add your first property listing to generate a dedicated public URL and WhatsApp
              inquiry card.
            </p>
            <Link
              to="/dashboard/add-property"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors"
            >
              <PlusSquare className="w-4 h-4" />
              Add Your First Property
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Property</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Views</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {properties.slice(0, 5).map((prop) => (
                  <tr key={prop.slug} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3.5 min-w-[220px]">
                        <div className="w-12 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                          <SafeImage
                            src={prop.coverImageUrl || prop.images?.[0]?.url}
                            alt={prop.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0B1B36] truncate max-w-[240px]">
                            {prop.title}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {prop.locality}, {prop.city} · <span className="font-mono">{prop.slug}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums font-medium text-[#0B1B36] whitespace-nowrap">
                      {formatINR(prop.price, prop.listingType)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                      <span className="capitalize font-medium text-[#0B1B36]">
                        {prop.availabilityStatus}
                      </span>
                      <span className="text-slate-400"> · </span>
                      <span
                        className={`capitalize ${
                          prop.publishStatus === 'published'
                            ? 'text-[#059669]'
                            : prop.publishStatus === 'removed'
                            ? 'text-red-600'
                            : 'text-slate-500'
                        }`}
                      >
                        {prop.publishStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {viewsBySlug[prop.slug] || 0}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 font-mono whitespace-nowrap">
                      {formatTimestamp(prop.createdAt)}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyLink(prop.slug)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0B1B36] border border-slate-200 hover:bg-slate-100 rounded-md"
                        >
                          {copiedSlug === prop.slug ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#059669]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy Link
                            </>
                          )}
                        </button>
                        <Link
                          to={`/property/${prop.slug}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#059669] hover:bg-emerald-50 rounded-md"
                        >
                          Open
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
