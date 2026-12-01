import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './context/LanguageContext';
import ErrorBoundary from './components/ErrorBoundary';
import HomePage from './pages/HomePage';
import FloatingUtilities from './components/FloatingUtilities';

// Route-level code splitting: heavy dashboards, charts, Google Maps, 3D Twin & AI Studio
// only download when the user navigates to those routes.
const MarketplacePage = lazy(() => import('./pages/MarketplacePage'));
const CropDetailsPage = lazy(() => import('./pages/CropDetailsPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const FarmerDashboardPage = lazy(() => import('./pages/FarmerDashboardPage'));
const ConsumerDashboardPage = lazy(() => import('./pages/ConsumerDashboardPage'));
const EnquiriesPage = lazy(() => import('./pages/EnquiriesPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const MarketIntelligencePage = lazy(() => import('./pages/MarketIntelligencePage'));
const MandiOptimizerPage = lazy(() => import('./pages/MandiOptimizerPage'));
const DigitalTwinPage = lazy(() => import('./pages/DigitalTwinPage'));
const KrishiAiStudioPage = lazy(() => import('./pages/KrishiAiStudioPage'));

function RouteSkeleton() {
  return (
    <div
      className="min-h-screen bg-[#071A13] text-[#F4F8F5] flex flex-col"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div className="h-16 border-b border-[#8CE6B4]/12 bg-[#071A13]/90 px-6 flex items-center justify-between">
        <div className="h-5 w-40 rounded-md bg-[#102B20] animate-pulse" />
        <div className="hidden md:flex items-center gap-4">
          <div className="h-4 w-20 rounded bg-[#102B20] animate-pulse" />
          <div className="h-4 w-24 rounded bg-[#102B20] animate-pulse" />
          <div className="h-4 w-20 rounded bg-[#102B20] animate-pulse" />
        </div>
      </div>
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 flex-1">
        <div className="space-y-3">
          <div className="h-3.5 w-48 rounded bg-[#102B20] animate-pulse" />
          <div className="h-9 w-80 max-w-full rounded-lg bg-[#102B20] animate-pulse" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="h-36 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/12 animate-pulse" />
          <div className="h-36 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/12 animate-pulse" />
          <div className="h-36 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/12 animate-pulse" />
        </div>
        <div className="h-72 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/12 animate-pulse" />
      </div>
    </div>
  );
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <ToastProvider>
            {mapsQuotaExceeded && (
              <div
                role="alert"
                className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 px-4 py-3 text-sm text-amber-900 flex items-center justify-between gap-4"
              >
                <p>
                  <strong>Google Maps daily request limit reached.</strong> The map and location
                  features are temporarily unavailable for today. You can bring your own Google
                  Maps Platform API key to continue without limits.{' '}
                  <a
                    href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-semibold"
                  >
                    Learn how to add your own API key
                  </a>
                </p>
                <button
                  type="button"
                  onClick={() => setMapsQuotaExceeded(false)}
                  aria-label="Dismiss Google Maps quota notice"
                  className="px-2 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-200 rounded"
                >
                  Dismiss
                </button>
              </div>
            )}

            <BrowserRouter>
              <FloatingUtilities />
              <Suspense fallback={<RouteSkeleton />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/intelligence" element={<MarketIntelligencePage />} />
                  <Route path="/optimizer" element={<MandiOptimizerPage />} />
                  <Route path="/digital-twin" element={<DigitalTwinPage />} />
                  <Route path="/krishi-ai" element={<KrishiAiStudioPage />} />
                  <Route path="/marketplace" element={<MarketplacePage />} />
                  <Route path="/crops/:id" element={<CropDetailsPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />

                  {/* Preserved Farmer Portal Routes */}
                  <Route path="/farmer" element={<FarmerDashboardPage initialTab="overview" />} />
                  <Route path="/farmer/crops" element={<FarmerDashboardPage initialTab="crops" />} />
                  <Route path="/farmer/add-crop" element={<FarmerDashboardPage initialTab="add-crop" />} />
                  <Route path="/farmer/edit-crop/:id" element={<FarmerDashboardPage initialTab="edit-crop" />} />
                  <Route path="/farmer/enquiries" element={<FarmerDashboardPage initialTab="enquiries" />} />
                  <Route path="/farmer/profile" element={<FarmerDashboardPage initialTab="profile" />} />
                  <Route path="/farmer/settings" element={<FarmerDashboardPage initialTab="settings" />} />

                  {/* Preserved Consumer, Enquiries & Admin Routes */}
                  <Route path="/consumer" element={<ConsumerDashboardPage />} />
                  <Route path="/enquiries" element={<EnquiriesPage />} />
                  <Route path="/admin" element={<AdminDashboardPage />} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
