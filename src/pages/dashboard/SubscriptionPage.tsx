import { useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Info, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  cancelSubscriptionRequest,
  listSubscriptionPlans,
  listUserSubscriptions,
  requestPlanUpgrade,
} from '../../services/firestoreService';
import { extractFriendlyErrorMessage } from '../../lib/firebase';
import { formatTimestamp } from '../../lib/utils';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  type SubscriptionPlanConfig,
  type SubscriptionRecord,
} from '../../types';

export function SubscriptionPage() {
  const { userProfile } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlanConfig[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [history, setHistory] = useState<SubscriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestingPlan, setRequestingPlan] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadSubscriptions() {
    if (!userProfile?.uid) return;
    setLoading(true);
    try {
      const [plansData, userSubs] = await Promise.all([
        listSubscriptionPlans(),
        listUserSubscriptions(userProfile.uid),
      ]);
      setPlans(plansData);
      setHistory(userSubs);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSubscriptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.uid]);

  async function handleRequestUpgrade(plan: SubscriptionPlanConfig) {
    if (!userProfile) return;
    setError(null);
    setNotice(null);
    setRequestingPlan(plan.planId);
    try {
      await requestPlanUpgrade(
        userProfile,
        plan,
        `Agent requested ${plan.name} tier (₹${plan.monthlyPriceInr}/month, ${plan.propertyLimit} listings). Payment gateway pending integration.`
      );
      setNotice(
        `Upgrade request for ${plan.name} logged as Pending Payment. Online payment checkout is scheduled for Phase 2—a PropNexa administrator can review and activate your capacity.`
      );
      await loadSubscriptions();
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setRequestingPlan(null);
    }
  }

  async function handleCancel(subId: string) {
    setCancellingId(subId);
    setError(null);
    try {
      await cancelSubscriptionRequest(subId);
      setHistory((prev) =>
        prev.map((item) => (item.id === subId ? { ...item, status: 'cancelled' } : item))
      );
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  }

  const usedPct = userProfile
    ? Math.min(100, Math.round((userProfile.activePropertyCount / Math.max(1, userProfile.propertyLimit)) * 100))
    : 0;

  return (
    <div className="space-y-8 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1B36] tracking-tight">Subscription & Plan Limits</h1>
        <p className="text-sm text-slate-600 mt-1">
          Monitor your active property quota and manage plan tier requests.
        </p>
      </div>

      {/* Current Usage Card */}
      {userProfile && (
        <section className="bg-[#0B1B36] text-white rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-mono text-emerald-300 mb-1">Active Plan Tier</p>
            <h2 className="text-2xl font-bold capitalize mb-1">
              {userProfile.subscriptionPlan} Plan
            </h2>
            <p className="text-sm text-slate-300">
              Account status: <span className="capitalize font-medium text-white">{userProfile.status}</span>
            </p>
          </div>

          <div className="w-full md:w-80">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-slate-300">Property Listing Capacity</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-300">
                {userProfile.activePropertyCount} / {userProfile.propertyLimit} used ({usedPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#059669] transition-all"
                style={{ width: `${usedPct}%` }}
              />
            </div>
          </div>
        </section>
      )}

      {/* Honest Payment Notice */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-sm text-slate-700">
        <Info className="w-5 h-5 text-[#0B1B36] mt-0.5 shrink-0" />
        <p className="leading-relaxed">
          <span className="font-semibold text-[#0B1B36]">Payment Gateway Integration:</span>{' '}
          Automated billing (Razorpay/Stripe) is reserved for a later release. Selecting a higher
          tier submits an official upgrade request (<span className="font-mono text-xs">pending_payment</span>)
          without simulating a completed charge. Administrators can manually activate approved plans.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const isCurrent = userProfile?.subscriptionPlan === plan.planId;
          const hasPendingForPlan = history.some(
            (h) => h.requestedPlan === plan.planId && h.status === 'pending_payment'
          );

          return (
            <div
              key={plan.planId}
              className={`bg-white rounded-xl p-6 border flex flex-col justify-between ${
                isCurrent ? 'border-[#059669] ring-1 ring-[#059669]' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <h3 className="text-lg font-bold text-[#0B1B36]">{plan.name}</h3>
                  <span className="text-xs font-mono text-[#059669]">
                    {plan.propertyLimit} properties
                  </span>
                </div>
                <p className="text-xs text-slate-600 mb-5">{plan.tagline}</p>

                <div className="mb-5 pb-5 border-b border-slate-100">
                  <span className="text-3xl font-extrabold text-[#0B1B36] font-mono tabular-nums">
                    ₹{plan.monthlyPriceInr}
                  </span>
                  <span className="text-xs text-slate-500 ml-1">/ month</span>
                </div>

                <ul className="space-y-2.5 mb-6">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs text-slate-700">
                      <Check className="w-3.5 h-3.5 text-[#059669] mt-0.5 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || hasPendingForPlan || requestingPlan === plan.planId}
                onClick={() => void handleRequestUpgrade(plan)}
                className={`w-full px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  isCurrent
                    ? 'bg-emerald-50 text-[#059669] cursor-default'
                    : hasPendingForPlan
                    ? 'bg-slate-100 text-slate-500 cursor-default'
                    : 'bg-[#0B1B36] hover:bg-[#13284C] text-white'
                }`}
              >
                {isCurrent
                  ? 'Current Active Plan'
                  : hasPendingForPlan
                  ? 'Upgrade Request Pending'
                  : requestingPlan === plan.planId
                  ? 'Submitting Request...'
                  : `Request ${plan.name} Plan`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Request History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-[#0B1B36]">Subscription Request History</h2>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            <div className="h-10 bg-slate-100 rounded animate-pulse" />
          </div>
        ) : history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No plan upgrade requests submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Requested Plan</th>
                  <th className="py-3 px-4">Monthly Rate</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-3.5 px-6 font-semibold text-[#0B1B36] capitalize">
                      {rec.requestedPlan}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">₹{rec.monthlyPriceInr}</td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">{rec.propertyLimit} listings</td>
                    <td className="py-3.5 px-4 text-xs capitalize">
                      {rec.status.replace('_', ' ')} · {rec.paymentStatus.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono text-slate-500">
                      {formatTimestamp(rec.createdAt)}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {rec.status === 'pending_payment' && (
                        <button
                          type="button"
                          disabled={cancellingId === rec.id}
                          onClick={() => void handleCancel(rec.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          {cancellingId === rec.id ? 'Cancelling...' : 'Cancel'}
                        </button>
                      )}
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
