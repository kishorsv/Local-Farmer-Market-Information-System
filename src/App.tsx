import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './context/LanguageContext';
import ErrorBoundary from './components/ErrorBoundary';
import HomePage from './pages/HomePage';
import MarketplacePage from './pages/MarketplacePage';
import CropDetailsPage from './pages/CropDetailsPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import FarmerDashboardPage from './pages/FarmerDashboardPage';
import ConsumerDashboardPage from './pages/ConsumerDashboardPage';
import EnquiriesPage from './pages/EnquiriesPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import MarketIntelligencePage from './pages/MarketIntelligencePage';
import MandiOptimizerPage from './pages/MandiOptimizerPage';
import DigitalTwinPage from './pages/DigitalTwinPage';
import KrishiAiStudioPage from './pages/KrishiAiStudioPage';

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
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
