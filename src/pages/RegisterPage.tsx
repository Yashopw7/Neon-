import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractFriendlyErrorMessage } from '../lib/firebase';
import { isValidPhoneNumber } from '../lib/utils';
import { SafeImage } from '../components/SafeImage';

const PENTHOUSE_IMG = '/src/assets/images/property_penthouse_living_1795892254326.jpg';

export function RegisterPage() {
  const { loginWithGoogle, registerWithEmail } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleRegister() {
    setError(null);
    setGoogleSubmitting(true);
    try {
      await loginWithGoogle();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setGoogleSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (displayName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (phone.trim() && !isValidPhoneNumber(phone)) {
      setError('Enter a valid 10-digit Indian or international phone number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmail({
        displayName,
        email,
        password,
        phone,
        agencyName,
        city,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative bg-[#0B1B36] text-white flex-col justify-between p-10 overflow-hidden">
        <SafeImage
          src={PENTHOUSE_IMG}
          alt="Luxury contemporary penthouse interior"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
          eager
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B1B36]/85 via-[#0B1B36]/75 to-[#0B1B36]/95" />

        <div className="relative z-10">
          <Link to="/" className="text-xl font-extrabold tracking-tight font-display">
            PropNexa
          </Link>
        </div>

        <div className="relative z-10 space-y-5">
          <p className="text-xs font-mono text-emerald-300">Starter Plan Included</p>
          <h2 className="text-3xl font-bold leading-tight">
            Launch your branded property pages in minutes.
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li>Up to 5 active listings on Starter (upgradeable to 25 or 100)</li>
            <li>Collision-resistant public URLs with zero buyer login friction</li>
            <li>Pre-filled WhatsApp inquiry links bound to your phone number</li>
          </ul>
        </div>
      </div>

      {/* Right Registration Form */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="w-full max-w-md mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0B1B36] mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to PropNexa
          </Link>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1B36] tracking-tight mb-2">
            Register as a Real Estate Agent
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#059669] hover:text-[#047857]">
              Sign in here
            </Link>
          </p>

          {error && (
            <div className="mb-5 p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={googleSubmitting}
            onClick={handleGoogleRegister}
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
            {googleSubmitting ? 'Creating workspace...' : 'Continue with Google (Instant Verified Access)'}
          </button>

          <div className="my-5 flex items-center gap-4">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">or register with email</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-[#0B1B36] mb-1">
                  Full Name *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Rohan Kulkarni"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-[#0B1B36] mb-1">
                  WhatsApp / Phone
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98200 12345"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-agency" className="block text-sm font-medium text-[#0B1B36] mb-1">
                  Agency / Brokerage
                </label>
                <input
                  id="reg-agency"
                  type="text"
                  maxLength={100}
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  placeholder="Crestline Realty"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-city" className="block text-sm font-medium text-[#0B1B36] mb-1">
                  Primary City
                </label>
                <input
                  id="reg-city"
                  type="text"
                  maxLength={80}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Thane"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-[#0B1B36] mb-1">
                Work Email *
              </label>
              <input
                id="reg-email"
                type="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rohan@crestlinerealty.in"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-[#0B1B36] mb-1">
                Password *
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Creating Account...' : 'Create Agent Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
