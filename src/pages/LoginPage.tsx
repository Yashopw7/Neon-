import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractFriendlyErrorMessage } from '../lib/firebase';
import { SafeImage } from '../components/SafeImage';

const HERO_IMG = '/src/assets/images/hero_luxury_residence_1795892254980.jpg';

export function LoginPage() {
  const { loginWithGoogle, loginWithEmail } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleLogin() {
    setError(null);
    setGoogleSubmitting(true);
    try {
      await loginWithGoogle();
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setGoogleSubmitting(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Architectural Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative bg-[#0B1B36] text-white flex-col justify-between p-10 overflow-hidden">
        <SafeImage
          src={HERO_IMG}
          alt="Luxury architectural residence at dusk"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
          eager
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B1B36]/80 via-[#0B1B36]/65 to-[#0B1B36]/95" />

        <div className="relative z-10">
          <Link to="/" className="text-xl font-extrabold tracking-tight font-display">
            PropNexa
          </Link>
        </div>

        <div className="relative z-10 space-y-4">
          <p className="text-xs font-mono text-emerald-300">Agent Workspace</p>
          <h2 className="text-3xl font-bold leading-tight">
            Every Property. One Powerful Link.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
            Sign in to manage active listings, update property availability, review buyer inquiries,
            and copy shareable links.
          </p>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
        <div className="w-full max-w-md mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0B1B36] mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to PropNexa
          </Link>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1B36] tracking-tight mb-2">
            Sign in to your account
          </h1>
          <p className="text-sm text-slate-600 mb-8">
            New to PropNexa?{' '}
            <Link to="/register" className="font-semibold text-[#059669] hover:text-[#047857]">
              Create an agent account
            </Link>
          </p>

          {error && (
            <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={googleSubmitting}
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-semibold text-[#0B1B36] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            {googleSubmitting ? 'Signing in...' : 'Continue with Google'}
          </button>

          <div className="my-6 flex items-center gap-4">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">or sign in with email</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="agent@agency.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-sm font-medium text-[#0B1B36]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#059669] hover:text-[#047857]"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
