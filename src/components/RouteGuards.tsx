import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { MailCheck, ShieldAlert, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractFriendlyErrorMessage } from '../lib/firebase';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const {
    firebaseUser,
    userProfile,
    isEmailVerified,
    authLoading,
    logout,
    resendVerificationEmail,
    refreshVerificationStatus,
  } = useAuth();
  const location = useLocation();
  const [notice, setNotice] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-slate-200 border-t-[#059669] rounded-full animate-spin" />
          <p className="text-sm text-slate-500">Verifying workspace session...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isEmailVerified) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="w-11 h-11 rounded-lg bg-emerald-50 text-[#059669] flex items-center justify-center mb-5">
            <MailCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#0B1B36] mb-2">Verify your email address</h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-5">
            To protect multi-tenant agency records, PropNexa requires a verified email before opening your
            dashboard. We sent a verification link to{' '}
            <span className="font-medium text-[#0B1B36]">{firebaseUser.email}</span>.
          </p>
          {notice && (
            <div className="mb-5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
              {notice}
            </div>
          )}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={checking}
              onClick={async () => {
                setChecking(true);
                setNotice(null);
                try {
                  const verified = await refreshVerificationStatus();
                  if (!verified) {
                    setNotice('Email not marked verified yet. Click the link in your inbox, then check again.');
                  }
                } catch (err) {
                  setNotice(extractFriendlyErrorMessage(err));
                } finally {
                  setChecking(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking...' : "I've Verified My Email"}
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerificationEmail();
                  setNotice('Verification link re-sent. Check your inbox and spam folder.');
                } catch (err) {
                  setNotice(extractFriendlyErrorMessage(err));
                }
              }}
              className="w-full px-4 py-2.5 text-sm font-medium text-[#0B1B36] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm text-slate-600 hover:text-[#0B1B36]"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (userProfile?.status === 'suspended') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="w-11 h-11 rounded-lg bg-red-50 text-red-600 flex items-center justify-center mb-5">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#0B1B36] mb-2">Account Suspended</h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            Your agent account ({userProfile.email}) has been suspended by a PropNexa administrator. You
            cannot publish or modify property listings while suspended.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function AdminRoute({ children }: { children: React.ReactNode }) {
  const { firebaseUser, isAdmin, isEmailVerified, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-[#0B1B36] rounded-full animate-spin" />
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isEmailVerified || !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
