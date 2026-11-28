import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminRoute, ProtectedRoute } from './components/RouteGuards';
import { isFirebaseConfigured } from './lib/firebase';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { PublicPropertyPage } from './pages/PublicPropertyPage';
import { DashboardLayout } from './layouts/DashboardLayout';
import { DashboardOverviewPage } from './pages/dashboard/DashboardOverviewPage';
import { MyPropertiesPage } from './pages/dashboard/MyPropertiesPage';
import { PropertyFormPage } from './pages/dashboard/PropertyFormPage';
import { InquiriesPage } from './pages/dashboard/InquiriesPage';
import { ProfilePage } from './pages/dashboard/ProfilePage';
import { SubscriptionPage } from './pages/dashboard/SubscriptionPage';
import { SettingsPage } from './pages/dashboard/SettingsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';

function FirebaseSetupNotice() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="max-w-xl w-full bg-white border border-slate-200 rounded-xl p-8 space-y-4">
        <h1 className="text-2xl font-bold text-[#0B1B36]">Firebase Configuration Required</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          PropNexa requires Firebase Authentication, Cloud Firestore, and Firebase Storage. Provide
          a valid <span className="font-mono text-xs">firebase-applet-config.json</span> or configure
          the <span className="font-mono text-xs">VITE_FIREBASE_*</span> environment variables listed
          in <span className="font-mono text-xs">.env.example</span>.
        </p>
      </div>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-xs font-mono text-[#059669] mb-2">404</p>
        <h1 className="text-2xl font-bold text-[#0B1B36] mb-2">Page Not Found</h1>
        <p className="text-sm text-slate-600 mb-6">
          The page or property link you requested could not be located.
        </p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg"
        >
          Return to PropNexa
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  if (!isFirebaseConfigured) {
    return <FirebaseSetupNotice />;
  }

  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Marketing & Auth */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Unique Public Property Page */}
            <Route path="/property/:slug" element={<PublicPropertyPage />} />

            {/* Protected Agent Workspace */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardOverviewPage />} />
              <Route path="properties" element={<MyPropertiesPage />} />
              <Route path="add-property" element={<PropertyFormPage />} />
              <Route path="properties/:slug/edit" element={<PropertyFormPage />} />
              <Route path="inquiries" element={<InquiriesPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="subscription" element={<SubscriptionPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Protected Admin Console */}
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <AdminDashboardPage />
                </AdminRoute>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
