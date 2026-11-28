import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  PlusSquare,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  deleteProperty,
  listAgentProperties,
  listAgentPropertyViews,
  updatePropertyQuickStatus,
} from '../../services/firestoreService';
import { extractFriendlyErrorMessage } from '../../lib/firebase';
import { formatINR, getPublicPropertyUrl } from '../../lib/utils';
import { SafeImage } from '../../components/SafeImage';
import type { AvailabilityStatus, Property, PropertyView } from '../../types';

const PAGE_SIZE = 6;
type FilterKey = 'all' | 'available' | 'sold' | 'rented' | 'draft';

export function MyPropertiesPage() {
  const { userProfile } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [views, setViews] = useState<PropertyView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [page, setPage] = useState(1);

  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [updatingSlug, setUpdatingSlug] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Property | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function loadData() {
    if (!userProfile?.uid) return;
    setLoading(true);
    setError(null);
    try {
      const [propsData, viewsData] = await Promise.all([
        listAgentProperties(userProfile.uid),
        listAgentPropertyViews(userProfile.uid),
      ]);
      setProperties(propsData);
      setViews(viewsData);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.uid]);

  const viewsBySlug = useMemo(() => {
    return views.reduce<Record<string, number>>((acc, v) => {
      acc[v.propertyId] = (acc[v.propertyId] || 0) + 1;
      return acc;
    }, {});
  }, [views]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return properties.filter((p) => {
      if (filter === 'draft' && p.publishStatus !== 'draft') return false;
      if (filter === 'available' && p.availabilityStatus !== 'available') return false;
      if (filter === 'sold' && p.availabilityStatus !== 'sold') return false;
      if (filter === 'rented' && p.availabilityStatus !== 'rented') return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.locality.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [properties, searchQuery, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function handleCopyLink(slug: string) {
    try {
      await navigator.clipboard.writeText(getPublicPropertyUrl(slug));
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      // ignore
    }
  }

  async function handleQuickStatusChange(
    prop: Property,
    nextAvailability: AvailabilityStatus,
    nextPublish: 'published' | 'draft'
  ) {
    if (prop.publishStatus === 'removed') return;
    setUpdatingSlug(prop.slug);
    setError(null);
    try {
      await updatePropertyQuickStatus(prop.slug, nextAvailability, nextPublish);
      setProperties((prev) =>
        prev.map((item) =>
          item.slug === prop.slug
            ? { ...item, availabilityStatus: nextAvailability, publishStatus: nextPublish }
            : item
        )
      );
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setUpdatingSlug(null);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDelete || !userProfile) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteProperty(userProfile, confirmDelete);
      setProperties((prev) => prev.filter((p) => p.slug !== confirmDelete.slug));
      setConfirmDelete(null);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1B36] tracking-tight">My Properties</h1>
          <p className="text-sm text-slate-600 mt-1">
            <span className="font-mono tabular-nums font-medium text-[#0B1B36]">
              {properties.length} / {userProfile?.propertyLimit ?? 5}
            </span>{' '}
            plan slots used · Manage active links, availability, and media
          </p>
        </div>

        <Link
          to="/dashboard/add-property"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <PlusSquare className="w-4 h-4" />
          Add Property
        </Link>
      </div>

      {/* Search + Segmented Status Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by title, city, locality, or slug..."
            className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:border-[#059669] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'available', label: 'Available' },
              { key: 'sold', label: 'Sold' },
              { key: 'rented', label: 'Rented' },
              { key: 'draft', label: 'Drafts' },
            ] as { key: FilterKey; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setFilter(tab.key);
                setPage(1);
              }}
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : paginated.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="text-base font-bold text-[#0B1B36] mb-1.5">
            {properties.length === 0 ? 'No properties added yet' : 'No properties match your filter'}
          </h2>
          <p className="text-sm text-slate-600 mb-6">
            {properties.length === 0
              ? 'Publish your first listing to get a unique PropNexa link.'
              : 'Clear your search or switch the filter tab to see your listings.'}
          </p>
          {properties.length === 0 ? (
            <Link
              to="/dashboard/add-property"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg"
            >
              <PlusSquare className="w-4 h-4" />
              Add Property
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setFilter('all');
              }}
              className="px-4 py-2 text-sm font-medium text-[#0B1B36] border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginated.map((prop) => {
              const isRemoved = prop.publishStatus === 'removed';
              return (
                <article
                  key={prop.slug}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/10] w-full bg-slate-100 relative overflow-hidden">
                      <SafeImage
                        src={prop.coverImageUrl || prop.images?.[0]?.url}
                        alt={prop.title}
                        fallbackLabel={prop.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                        <span className="truncate">
                          {prop.category} · For {prop.listingType}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                          <Eye className="w-3.5 h-3.5" />
                          {viewsBySlug[prop.slug] || 0}
                        </span>
                      </div>

                      <h2 className="text-base font-bold text-[#0B1B36] line-clamp-1 mb-1">
                        {prop.title}
                      </h2>
                      <p className="text-xs text-slate-500 line-clamp-1 mb-3">
                        {prop.locality}, {prop.city}
                      </p>

                      <p className="text-lg font-extrabold text-[#0B1B36] font-mono tabular-nums mb-3">
                        {formatINR(prop.price, prop.listingType)}
                      </p>

                      <p className="text-[11px] font-mono text-slate-500 truncate mb-4">
                        /property/{prop.slug}
                      </p>

                      {isRemoved ? (
                        <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                          Removed by platform administrator
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            aria-label="Availability status"
                            disabled={updatingSlug === prop.slug}
                            value={prop.availabilityStatus}
                            onChange={(e) =>
                              void handleQuickStatusChange(
                                prop,
                                e.target.value as AvailabilityStatus,
                                prop.publishStatus === 'draft' ? 'draft' : 'published'
                              )
                            }
                            className="px-2.5 py-1.5 text-xs font-medium text-[#0B1B36] bg-white border border-slate-200 rounded-lg focus:border-[#059669] focus:outline-none"
                          >
                            <option value="available">Available</option>
                            <option value="sold">Sold</option>
                            <option value="rented">Rented</option>
                          </select>

                          <select
                            aria-label="Publish visibility"
                            disabled={updatingSlug === prop.slug}
                            value={prop.publishStatus}
                            onChange={(e) =>
                              void handleQuickStatusChange(
                                prop,
                                prop.availabilityStatus,
                                e.target.value as 'published' | 'draft'
                              )
                            }
                            className="px-2.5 py-1.5 text-xs font-medium text-[#0B1B36] bg-white border border-slate-200 rounded-lg focus:border-[#059669] focus:outline-none"
                          >
                            <option value="published">Published</option>
                            <option value="draft">Draft</option>
                          </select>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(prop.slug)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0B1B36] bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap"
                      >
                        {copiedSlug === prop.slug ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#059669]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Link
                          </>
                        )}
                      </button>

                      {prop.publishStatus === 'published' && (
                        <Link
                          to={`/property/${prop.slug}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#059669] hover:bg-emerald-50 rounded-md whitespace-nowrap"
                        >
                          View
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {!isRemoved && (
                        <Link
                          to={`/dashboard/properties/${prop.slug}/edit`}
                          aria-label={`Edit ${prop.title}`}
                          className="p-1.5 text-slate-600 hover:text-[#0B1B36] hover:bg-slate-200/70 rounded-md transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(prop)}
                        aria-label={`Delete ${prop.title}`}
                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} properties
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#0B1B36] bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-xs font-mono text-slate-600 px-2">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#0B1B36] bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1B36]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-[#0B1B36] mb-2">Delete Property Listing?</h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              This will permanently delete{' '}
              <span className="font-semibold text-[#0B1B36]">{confirmDelete.title}</span>, remove
              its uploaded photos from storage, and free up 1 slot in your subscription quota.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-[#0B1B36]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
