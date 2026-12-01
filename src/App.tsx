import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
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

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/marketplace" element={<MarketplacePage />} />
            <Route path="/crops/:id" element={<CropDetailsPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Farmer Dashboard Routes */}
            <Route path="/farmer" element={<FarmerDashboardPage initialTab="overview" />} />
            <Route path="/farmer/crops" element={<FarmerDashboardPage initialTab="crops" />} />
            <Route path="/farmer/add-crop" element={<FarmerDashboardPage initialTab="add-crop" />} />
            <Route
              path="/farmer/edit-crop/:id"
              element={<FarmerDashboardPage initialTab="edit-crop" />}
            />
            <Route
              path="/farmer/enquiries"
              element={<FarmerDashboardPage initialTab="enquiries" />}
            />
            <Route path="/farmer/profile" element={<FarmerDashboardPage initialTab="profile" />} />
            <Route
              path="/farmer/settings"
              element={<FarmerDashboardPage initialTab="settings" />}
            />

            {/* Consumer, Enquiries, Admin, Info Routes */}
            <Route path="/consumer" element={<ConsumerDashboardPage />} />
            <Route path="/enquiries" element={<EnquiriesPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
