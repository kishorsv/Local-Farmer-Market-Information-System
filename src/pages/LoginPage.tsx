import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Shield } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { User } from '../types';

export default function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!identifier.trim() || !password) {
      setError('Please enter your email or mobile number and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/login', {
        identifier: identifier.trim(),
        password,
        rememberMe,
      });
      setSession(res.data.token, res.data.user);
      showToast(`Welcome back, ${res.data.user.full_name}.`, 'success');

      if (res.data.user.role === 'admin') {
        navigate('/admin');
      } else if (res.data.user.role === 'farmer') {
        navigate('/farmer');
      } else {
        navigate('/consumer');
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F4] text-[#17251D]">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white rounded-xl border border-[#E3EAE3] max-w-md w-full p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#123B2A] tracking-tight">
              Sign In to Your Account
            </h1>
            <p className="text-sm text-[#66756B] mt-1">
              Access your Farmer Portal, Consumer Dashboard, or Enquiries.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                Email Address or Mobile Number
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or +91 ..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[#17251D]">Password</label>
                <button
                  type="button"
                  onClick={() => setShowForgotInfo((v) => !v)}
                  className="text-xs font-medium text-[#075B42] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#66756B] hover:text-[#17251D]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {showForgotInfo && (
              <div className="rounded-lg bg-[#E8F0E8]/70 border border-[#E3EAE3] p-3 text-xs text-[#17251D] leading-relaxed">
                For account recovery, please contact the Regional Agricultural Desk on the{' '}
                <Link to="/contact" className="font-semibold text-[#075B42] underline">
                  Contact Support
                </Link>{' '}
                page with your registered email and mobile number.
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-[#66756B] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-[#E3EAE3] text-[#123B2A] focus:ring-[#075B42]"
              />
              <span>Extend signed-in session token validity (7 days)</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#E3EAE3] space-y-3 text-center">
            <p className="text-sm text-[#66756B]">
              New to the platform?{' '}
              <Link to="/register" className="font-semibold text-[#075B42] hover:underline">
                Create an Account
              </Link>
            </p>
            <Link
              to="/admin"
              className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#66756B] hover:text-[#123B2A] transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Administrator Console Sign In</span>
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
