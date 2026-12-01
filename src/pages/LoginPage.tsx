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
  const { setSession, loginWithGoogle } = useAuth();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      const signedInUser = await loginWithGoogle('farmer');
      showToast(`Signed in with Google as ${signedInUser.full_name}. Cloud sync active.`, 'success');
      if (signedInUser.role === 'admin') navigate('/admin');
      else if (signedInUser.role === 'farmer') navigate('/farmer');
      else navigate('/consumer');
    } catch (err) {
      setError(extractApiError(err, 'Google sign-in was cancelled or failed.'));
    } finally {
      setGoogleLoading(false);
    }
  };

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
    <div className="min-h-screen flex flex-col bg-[#071A13] text-white">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-[#0B241B] rounded-2xl border border-emerald-500/20 max-w-md w-full p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              KRISHI SENSE AI · Access
            </p>
            <h1 className="font-display text-2xl font-bold text-white tracking-tight mt-1">
              Sign In to Your Command Center
            </h1>
            <p className="text-sm text-emerald-100/75 mt-1">
              Access your Farmer Command Center, Cloud-Synced Scenarios, Marketplace, or Enquiries.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-400/50 bg-red-950/60 px-4 py-3 text-sm text-red-200"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            className="w-full py-2.5 px-4 rounded-lg bg-white text-[#071A13] text-sm font-semibold hover:bg-emerald-50 transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.2 7.2 0 0 1-10.74-3.77H1.33v3.09A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.32 14.32a7.2 7.2 0 0 1 0-4.64V6.59H1.33a12 12 0 0 0 0 10.82l3.99-3.09Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.33 6.59l3.99 3.09A7.17 7.17 0 0 1 12 4.75Z"
              />
            </svg>
            <span>{googleLoading ? 'Connecting Google Account...' : 'Continue with Google (Cloud Sync)'}</span>
          </button>

          <div className="flex items-center gap-3 text-xs text-emerald-100/50">
            <div className="h-px flex-1 bg-emerald-500/20" />
            <span>or sign in with email / mobile</span>
            <div className="h-px flex-1 bg-emerald-500/20" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-emerald-100/85 mb-1.5">
                Email Address or Mobile Number
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or +91 ..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-emerald-500/25 bg-[#071A13] text-sm text-white placeholder:text-emerald-100/40 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-emerald-100/85">Password</label>
                <button
                  type="button"
                  onClick={() => setShowForgotInfo((v) => !v)}
                  className="text-xs font-medium text-cyan-300 hover:underline"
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
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-emerald-500/25 bg-[#071A13] text-sm text-white placeholder:text-emerald-100/40 focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-100/60 hover:text-white"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {showForgotInfo && (
              <div className="rounded-lg bg-[#071A13] border border-emerald-500/25 p-3 text-xs text-emerald-100/80 leading-relaxed">
                For account recovery, please contact the Regional Agricultural Desk on the{' '}
                <Link to="/contact" className="font-semibold text-cyan-300 underline">
                  Contact Support
                </Link>{' '}
                page with your registered email and mobile number.
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-emerald-100/75 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-emerald-500/40 bg-[#071A13] text-emerald-500 focus:ring-emerald-400"
              />
              <span>Extend signed-in session token validity (7 days)</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-5 rounded-lg bg-emerald-500 text-[#071A13] text-sm font-semibold hover:bg-emerald-400 transition-colors disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="pt-4 border-t border-emerald-500/20 space-y-3 text-center">
            <p className="text-sm text-emerald-100/75">
              New to KRISHI SENSE AI?{' '}
              <Link to="/register" className="font-semibold text-cyan-300 hover:underline">
                Create an Account
              </Link>
            </p>
            <Link
              to="/admin"
              className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-100/65 hover:text-white transition-colors"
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
