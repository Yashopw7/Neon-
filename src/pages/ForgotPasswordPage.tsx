import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractFriendlyErrorMessage } from '../lib/firebase';

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0B1B36] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sign In
        </Link>

        <h1 className="text-2xl font-bold text-[#0B1B36] tracking-tight mb-2">
          Reset your password
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          Enter the email address associated with your PropNexa agent account and we will send you a
          password reset link.
        </p>

        {error && (
          <div className="mb-5 p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {sent ? (
          <div className="p-5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
            <div className="flex items-center gap-2 font-semibold mb-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#059669]" />
              Password reset link sent
            </div>
            <p className="text-emerald-800 leading-relaxed mb-4">
              If an account exists for <span className="font-medium">{email}</span>, check your
              inbox for reset instructions.
            </p>
            <Link
              to="/login"
              className="inline-block text-sm font-semibold text-[#0B1B36] underline"
            >
              Return to Agent Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
                Registered Email
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="agent@agency.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
