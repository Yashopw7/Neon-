import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  CreditCard,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusSquare,
  Settings,
  Shield,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const AGENT_NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/properties', label: 'My Properties', icon: Building2, end: false },
  { to: '/dashboard/add-property', label: 'Add Property', icon: PlusSquare, end: true },
  { to: '/dashboard/inquiries', label: 'Inquiries', icon: Inbox, end: true },
  { to: '/dashboard/profile', label: 'My Profile', icon: UserCircle, end: true },
  { to: '/dashboard/subscription', label: 'Subscription', icon: CreditCard, end: true },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings, end: true },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Overview',
  '/dashboard/properties': 'My Properties',
  '/dashboard/add-property': 'Add Property',
  '/dashboard/inquiries': 'Inquiries',
  '/dashboard/profile': 'My Profile',
  '/dashboard/subscription': 'Subscription',
  '/dashboard/settings': 'Settings',
};

export function DashboardLayout() {
  const { userProfile, isAdmin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const currentSection =
    location.pathname.includes('/edit')
      ? 'Edit Property'
      : ROUTE_TITLES[location.pathname] || 'Workspace';

  async function handleLogout() {
    await logout();
    navigate('/', { replace: true });
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1B36] text-white">
      <div className="h-16 px-6 flex items-center justify-between border-b border-white/10">
        <Link to="/" className="text-lg font-extrabold tracking-tight font-display">
          PropNexa
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 text-slate-300 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {AGENT_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#059669] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {item.label}
            </NavLink>
          );
        })}

        {isAdmin && (
          <div className="pt-4 mt-4 border-t border-white/10">
            <Link
              to="/admin"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-emerald-300 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Shield className="w-4 h-4 shrink-0" />
              Admin Console
            </Link>
          </div>
        )}
      </nav>

      {/* Plan Capacity & Account Footer */}
      <div className="p-4 border-t border-white/10 space-y-3">
        {userProfile && (
          <div className="px-2">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
              <span className="capitalize font-medium">{userProfile.subscriptionPlan} Plan</span>
              <span className="font-mono tabular-nums text-emerald-300">
                {userProfile.activePropertyCount} / {userProfile.propertyLimit}
              </span>
            </div>
            <div className="h-1.5 w-full bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#059669] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((userProfile.activePropertyCount / Math.max(1, userProfile.propertyLimit)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-2 pt-1">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {userProfile?.displayName || 'Agent'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{userProfile?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[80vw] h-full shadow-xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Dismiss navigation"
            onClick={() => setSidebarOpen(false)}
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 text-[#0B1B36] hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">Agent Workspace</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-[#0B1B36] truncate">{currentSection}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/dashboard/add-property"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap"
            >
              <PlusSquare className="w-4 h-4" />
              Add Property
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
