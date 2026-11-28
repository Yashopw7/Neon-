import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Flag,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react';
import {
  adminAssignAgentPlan,
  adminListAllInquiries,
  adminListAllProperties,
  adminListAllReports,
  adminListAllSubscriptions,
  adminListAllUsers,
  adminListAllViews,
  adminSaveSubscriptionPlan,
  adminSetAgentStatus,
  adminSetPropertyPublishStatus,
  adminUpdateReport,
  listSubscriptionPlans,
} from '../../services/firestoreService';
import { extractFriendlyErrorMessage } from '../../lib/firebase';
import { formatINR, formatTimestamp } from '../../lib/utils';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  REPORT_REASON_LABELS,
  type PlanId,
  type Property,
  type PropertyReport,
  type ReportStatus,
  type SubscriptionPlanConfig,
  type SubscriptionRecord,
  type UserProfile,
} from '../../types';

type AdminTab = 'overview' | 'agents' | 'properties' | 'reports' | 'plans';

export function AdminDashboardPage() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [reports, setReports] = useState<PropertyReport[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlanConfig[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [totalViews, setTotalViews] = useState(0);
  const [totalInquiries, setTotalInquiries] = useState(0);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});

  async function loadPlatformData() {
    setLoading(true);
    setError(null);
    try {
      const [u, p, r, s, v, inq, pl] = await Promise.all([
        adminListAllUsers(),
        adminListAllProperties(),
        adminListAllReports(),
        adminListAllSubscriptions(),
        adminListAllViews(),
        adminListAllInquiries(),
        listSubscriptionPlans(),
      ]);
      setUsers(u);
      setProperties(p);
      setReports(r);
      setSubscriptions(s);
      setTotalViews(v.length);
      setTotalInquiries(inq.length);
      setPlans(pl);
      setReportNotes(
        r.reduce<Record<string, string>>((acc, item) => {
          acc[item.id] = item.adminNote || '';
          return acc;
        }, {})
      );
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPlatformData();
  }, []);

  function notify(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleToggleAgentStatus(agent: UserProfile) {
    const nextStatus = agent.status === 'active' ? 'suspended' : 'active';
    setBusyId(agent.uid);
    setError(null);
    try {
      await adminSetAgentStatus(agent.uid, nextStatus);
      setUsers((prev) =>
        prev.map((u) => (u.uid === agent.uid ? { ...u, status: nextStatus } : u))
      );
      notify(`${agent.displayName} is now ${nextStatus}.`);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleAssignPlan(uid: string, planId: PlanId, subscriptionRecordId?: string) {
    const matched = plans.find((p) => p.planId === planId) || DEFAULT_SUBSCRIPTION_PLANS[0];
    setBusyId(subscriptionRecordId || uid);
    setError(null);
    try {
      await adminAssignAgentPlan({
        uid,
        planId: matched.planId,
        propertyLimit: matched.propertyLimit,
        subscriptionRecordId,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === uid
            ? { ...u, subscriptionPlan: matched.planId, propertyLimit: matched.propertyLimit }
            : u
        )
      );
      if (subscriptionRecordId) {
        setSubscriptions((prev) =>
          prev.map((s) =>
            s.id === subscriptionRecordId
              ? { ...s, status: 'active', paymentStatus: 'manual_approved' }
              : s
          )
        );
      }
      notify(`Updated agent plan to ${matched.name} (${matched.propertyLimit} properties).`);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handlePropertyModeration(slug: string, nextStatus: 'removed' | 'published') {
    setBusyId(slug);
    setError(null);
    try {
      await adminSetPropertyPublishStatus(slug, nextStatus);
      setProperties((prev) =>
        prev.map((p) => (p.slug === slug ? { ...p, publishStatus: nextStatus } : p))
      );
      notify(
        nextStatus === 'removed'
          ? `Listing ${slug} removed from public access.`
          : `Listing ${slug} restored to published status.`
      );
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateReport(report: PropertyReport, status: ReportStatus) {
    setBusyId(report.id);
    setError(null);
    try {
      const note = reportNotes[report.id] || '';
      await adminUpdateReport(report.id, status, note);
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status, adminNote: note } : r))
      );
      notify(`Report marked as ${status}.`);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSavePlan(plan: SubscriptionPlanConfig) {
    setBusyId(plan.planId);
    setError(null);
    try {
      await adminSaveSubscriptionPlan({
        planId: plan.planId,
        name: plan.name,
        monthlyPriceInr: plan.monthlyPriceInr,
        propertyLimit: plan.propertyLimit,
        tagline: plan.tagline,
        features: plan.features,
        active: plan.active,
      });
      notify(`${plan.name} plan configuration saved to Firestore.`);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  const openReportsCount = reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length;
  const pendingSubsCount = subscriptions.filter((s) => s.status === 'pending_payment').length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 bg-[#0B1B36] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-emerald-400" />
            <span className="text-lg font-extrabold tracking-tight font-display">
              PropNexa Admin
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadPlatformData()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#0B1B36] bg-white hover:bg-slate-100 rounded-lg whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Agent Workspace
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Admin Navigation Tabs */}
        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto">
          {(
            [
              { key: 'overview', label: 'Platform Stats', icon: Shield },
              { key: 'agents', label: `Agents (${users.length})`, icon: Users },
              { key: 'properties', label: `Properties (${properties.length})`, icon: Building2 },
              { key: 'reports', label: `Reports (${openReportsCount})`, icon: Flag },
              { key: 'plans', label: `Plans & Upgrades (${pendingSubsCount})`, icon: CreditCard },
            ] as { key: AdminTab; label: string; icon: typeof Shield }[]
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  tab === item.key
                    ? 'bg-[#0B1B36] text-white'
                    : 'text-slate-600 hover:text-[#0B1B36] hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {toast && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-sm text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* TAB 1: PLATFORM OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'Registered Agents',
                  value: users.length,
                  sub: `${users.filter((u) => u.status === 'active').length} active · ${
                    users.filter((u) => u.status === 'suspended').length
                  } suspended`,
                },
                {
                  label: 'Total Properties',
                  value: properties.length,
                  sub: `${properties.filter((p) => p.publishStatus === 'published').length} published · ${
                    properties.filter((p) => p.publishStatus === 'removed').length
                  } removed`,
                },
                {
                  label: 'Total Page Views',
                  value: totalViews,
                  sub: `${totalInquiries} buyer inquiries logged`,
                },
                {
                  label: 'Moderation Queue',
                  value: openReportsCount,
                  sub: `${pendingSubsCount} pending plan upgrades`,
                },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500 mb-2">{stat.label}</p>
                  <p className="text-3xl font-extrabold text-[#0B1B36] font-mono tabular-nums">
                    {loading ? '—' : stat.value.toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{stat.sub}</p>
                </div>
              ))}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-bold text-[#0B1B36] mb-2">
                Backend Security & Enforcement
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Administrative reads and moderation writes across <span className="font-mono text-xs">users</span>,{' '}
                <span className="font-mono text-xs">properties</span>,{' '}
                <span className="font-mono text-xs">reports</span>, and{' '}
                <span className="font-mono text-xs">subscriptionPlans</span> are verified at the
                Firestore Security Rules layer via verified admin identity and{' '}
                <span className="font-mono text-xs">/admins/&#123;uid&#125;</span> lookup—not
                client-supplied role fields.
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: AGENTS MANAGEMENT */}
        {tab === 'agents' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Agent / Agency</th>
                    <th className="py-3 px-4">Plan & Quota</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-6 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((agent) => (
                    <tr key={agent.uid} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6">
                        <p className="font-semibold text-[#0B1B36]">{agent.displayName}</p>
                        <p className="text-xs text-slate-500">
                          {agent.email}
                          {agent.agencyName ? ` · ${agent.agencyName}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Change plan for ${agent.displayName}`}
                            disabled={busyId === agent.uid}
                            value={agent.subscriptionPlan}
                            onChange={(e) =>
                              void handleAssignPlan(agent.uid, e.target.value as PlanId)
                            }
                            className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md bg-white capitalize"
                          >
                            <option value="starter">Starter (5)</option>
                            <option value="professional">Professional (25)</option>
                            <option value="business">Business (100)</option>
                          </select>
                          <span className="text-xs font-mono text-slate-500 tabular-nums">
                            {agent.activePropertyCount}/{agent.propertyLimit}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold capitalize">
                        <span
                          className={
                            agent.status === 'active' ? 'text-[#059669]' : 'text-red-600'
                          }
                        >
                          {agent.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-500">
                        {formatTimestamp(agent.createdAt)}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          disabled={busyId === agent.uid}
                          onClick={() => void handleToggleAgentStatus(agent)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                            agent.status === 'active'
                              ? 'text-red-700 bg-red-50 hover:bg-red-100'
                              : 'text-white bg-[#059669] hover:bg-[#047857]'
                          }`}
                        >
                          {agent.status === 'active' ? 'Suspend Agent' : 'Activate Agent'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                        No agents registered yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: ALL PROPERTIES MODERATION */}
        {tab === 'properties' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Listing</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Visibility</th>
                    <th className="py-3 px-6 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {properties.map((prop) => (
                    <tr key={prop.slug} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6">
                        <p className="font-semibold text-[#0B1B36] max-w-xs truncate">
                          {prop.title}
                        </p>
                        <p className="text-xs font-mono text-slate-500">/property/{prop.slug}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {prop.locality}, {prop.city}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-medium">
                        {formatINR(prop.price, prop.listingType)}
                      </td>
                      <td className="py-3.5 px-4 text-xs capitalize">
                        <span
                          className={
                            prop.publishStatus === 'published'
                              ? 'text-[#059669] font-semibold'
                              : prop.publishStatus === 'removed'
                              ? 'text-red-600 font-semibold'
                              : 'text-slate-500'
                          }
                        >
                          {prop.publishStatus}
                        </span>
                        <span className="text-slate-400"> · {prop.availabilityStatus}</span>
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap space-x-2">
                        <Link
                          to={`/property/${prop.slug}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0B1B36] border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          Inspect
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        {prop.publishStatus !== 'removed' ? (
                          <button
                            type="button"
                            disabled={busyId === prop.slug}
                            onClick={() => void handlePropertyModeration(prop.slug, 'removed')}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                          >
                            Remove Listing
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === prop.slug}
                            onClick={() => void handlePropertyModeration(prop.slug, 'published')}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg"
                          >
                            Restore Listing
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {properties.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                        No property listings on the platform yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: REPORTED PROPERTIES */}
        {tab === 'reports' && (
          <div className="space-y-4">
            {reports.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                No reported properties in the moderation queue.
              </div>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 mb-1">
                        <span className="font-semibold text-red-700">
                          {REPORT_REASON_LABELS[rep.reason]}
                        </span>{' '}
                        · Status: <span className="capitalize font-semibold">{rep.status}</span> ·{' '}
                        <span className="font-mono">{formatTimestamp(rep.createdAt)}</span>
                      </p>
                      <h3 className="text-base font-bold text-[#0B1B36]">{rep.propertyTitle}</h3>
                      <p className="text-xs font-mono text-slate-500">
                        Slug: {rep.propertySlug} · Reported by {rep.reporterName}{' '}
                        {rep.reporterEmail ? `(${rep.reporterEmail})` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/property/${rep.propertySlug}`}
                        className="px-3 py-1.5 text-xs font-medium text-[#0B1B36] border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        Open Listing
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === rep.propertySlug}
                        onClick={() => void handlePropertyModeration(rep.propertySlug, 'removed')}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                      >
                        Remove Property
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg p-3.5">
                    {rep.details}
                  </p>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <input
                      type="text"
                      maxLength={500}
                      value={reportNotes[rep.id] ?? ''}
                      onChange={(e) =>
                        setReportNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                      }
                      placeholder="Add internal moderation note..."
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === rep.id}
                        onClick={() => void handleUpdateReport(rep, 'reviewing')}
                        className="px-3 py-2 text-xs font-medium text-[#0B1B36] border border-slate-300 hover:bg-slate-50 rounded-lg"
                      >
                        Mark Reviewing
                      </button>
                      <button
                        type="button"
                        disabled={busyId === rep.id}
                        onClick={() => void handleUpdateReport(rep, 'resolved')}
                        className="px-3 py-2 text-xs font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === rep.id}
                        onClick={() => void handleUpdateReport(rep, 'dismissed')}
                        className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 5: SUBSCRIPTION PLANS & UPGRADE REQUESTS */}
        {tab === 'plans' && (
          <div className="space-y-8">
            <section className="space-y-4">
              <h2 className="text-base font-bold text-[#0B1B36]">
                Configure Platform Subscription Plans
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {plans.map((plan) => (
                  <div
                    key={plan.planId}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-[#0B1B36]">{plan.name}</h3>
                      <span className="text-xs font-mono text-slate-400">{plan.planId}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          Price (₹/mo)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={plan.monthlyPriceInr}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((item) =>
                                item.planId === plan.planId
                                  ? { ...item, monthlyPriceInr: Number(e.target.value) }
                                  : item
                              )
                            )
                          }
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          Property Limit
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          value={plan.propertyLimit}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((item) =>
                                item.planId === plan.planId
                                  ? { ...item, propertyLimit: Number(e.target.value) }
                                  : item
                              )
                            )
                          }
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Plan Tagline
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={plan.tagline}
                        onChange={(e) =>
                          setPlans((prev) =>
                            prev.map((item) =>
                              item.planId === plan.planId
                                ? { ...item, tagline: e.target.value }
                                : item
                            )
                          )
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={busyId === plan.planId}
                      onClick={() => void handleSavePlan(plan)}
                      className="w-full px-4 py-2 text-xs font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg"
                    >
                      {busyId === plan.planId ? 'Saving...' : 'Save Plan Config'}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-bold text-[#0B1B36]">
                  Agent Upgrade Requests
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                      <th className="py-3 px-6">Agent</th>
                      <th className="py-3 px-4">Transition</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Requested</th>
                      <th className="py-3 px-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subscriptions.map((sub) => (
                      <tr key={sub.id}>
                        <td className="py-3.5 px-6">
                          <p className="font-semibold text-[#0B1B36]">{sub.agentName}</p>
                          <p className="text-xs text-slate-500">{sub.agentEmail}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs capitalize">
                          {sub.currentPlan} → <strong className="text-[#0B1B36]">{sub.requestedPlan}</strong>{' '}
                          <span className="font-mono text-slate-500">
                            (₹{sub.monthlyPriceInr}/mo · {sub.propertyLimit} slots)
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs capitalize">
                          {sub.status.replace('_', ' ')}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-slate-500">
                          {formatTimestamp(sub.createdAt)}
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          {sub.status === 'pending_payment' && (
                            <button
                              type="button"
                              disabled={busyId === sub.id}
                              onClick={() =>
                                void handleAssignPlan(sub.userId, sub.requestedPlan, sub.id)
                              }
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg whitespace-nowrap"
                            >
                              Approve & Activate
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {subscriptions.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                          No subscription upgrade requests logged yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
