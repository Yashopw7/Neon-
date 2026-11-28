import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { firebaseUser, isEmailVerified } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuthenticated = Boolean(firebaseUser && isEmailVerified);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to="/"
          className="text-xl font-extrabold tracking-tight text-[#0B1B36] whitespace-nowrap shrink-0 font-display"
        >
          PropNexa
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <a
            href="/#how-it-works"
            className="hover:text-[#0B1B36] transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href="/#features"
            className="hover:text-[#0B1B36] transition-colors whitespace-nowrap shrink-0"
          >
            Features
          </a>
          <a
            href="/#pricing"
            className="hover:text-[#0B1B36] transition-colors whitespace-nowrap shrink-0"
          >
            Pricing
          </a>
          <a
            href="/#faq"
            className="hover:text-[#0B1B36] transition-colors whitespace-nowrap shrink-0"
          >
            FAQ
          </a>
          {!isAuthenticated && (
            <Link
              to="/login"
              className="hover:text-[#0B1B36] transition-colors whitespace-nowrap shrink-0"
            >
              Agent Login
            </Link>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Open Dashboard
            </Link>
          ) : (
            <Link
              to="/register"
              className="px-4 py-2 text-sm font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Register as Agent
            </Link>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="md:hidden p-2.5 text-[#0B1B36] hover:bg-slate-100 rounded-lg transition-colors"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          <div className="flex flex-col space-y-1">
            <a
              href="/#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
            >
              How It Works
            </a>
            <a
              href="/#features"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
            >
              Features
            </a>
            <a
              href="/#pricing"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
            >
              Pricing
            </a>
            <a
              href="/#faq"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
            >
              FAQ
            </a>
            {!isAuthenticated && (
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
              >
                Agent Login
              </Link>
            )}
          </div>
          <div className="pt-2 border-t border-slate-100">
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center px-4 py-2.5 text-sm font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Register as Agent'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
