import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { extractFriendlyErrorMessage } from '../../lib/firebase';

export function SettingsPage() {
  const { firebaseUser, userProfile, isAdmin, sendPasswordReset, logout } = useAuth();
  const navigate = useNavigate();

  const [resetSending, setResetSending] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSendPasswordReset() {
    if (!firebaseUser?.email) return;
    setError(null);
    setResetSending(true);
    try {
      await sendPasswordReset(firebaseUser.email);
      setResetSent(true);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setResetSending(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/', { replace: true });
  }

  return (
    <div className="max-w-3xl space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1B36] tracking-tight">Account Settings</h1>
        <p className="text-sm text-slate-600 mt-1">
          Security status, authentication credentials, and workspace session controls.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {resetSent && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
          <span>Password reset email dispatched to {firebaseUser?.email}.</span>
        </div>
      )}

      {/* Account Identity */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#0B1B36] font-bold">
          <ShieldCheck className="w-5 h-5 text-[#059669]" />
          Workspace Security Summary
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
          <div className="border-t border-slate-100 pt-3">
            <dt className="text-xs text-slate-500">Registered Email</dt>
            <dd className="font-medium text-[#0B1B36] mt-0.5">{firebaseUser?.email}</dd>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <dt className="text-xs text-slate-500">Email Verification</dt>
            <dd className="font-medium text-[#059669] mt-0.5">
              {firebaseUser?.emailVerified ? 'Verified' : 'Pending Verification'}
            </dd>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <dt className="text-xs text-slate-500">Tenant Role</dt>
            <dd className="font-medium text-[#0B1B36] capitalize mt-0.5">
              {isAdmin ? 'Administrator + Agent' : userProfile?.role || 'Agent'}
            </dd>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <dt className="text-xs text-slate-500">Account UID</dt>
            <dd className="font-mono text-xs text-slate-600 mt-1 break-all">{firebaseUser?.uid}</dd>
          </div>
        </dl>
      </section>

      {/* Password & Session Actions */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-[#0B1B36]">Password Reset</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Send a Firebase password reset link to {firebaseUser?.email}.
            </p>
          </div>
          <button
            type="button"
            disabled={resetSending}
            onClick={() => void handleSendPasswordReset()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B1B36] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {resetSending ? 'Sending...' : 'Send Reset Email'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#0B1B36]">Sign Out</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              End your active authenticated session on this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </section>
    </div>
  );
}
