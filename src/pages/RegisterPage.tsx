import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Sprout, ShoppingBag, Sparkles } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { User } from '../types';

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'consumer' ? 'consumer' : 'farmer';

  const navigate = useNavigate();
  const { setSession } = useAuth();
  const { showToast } = useToast();

  const [role, setRole] = useState<'farmer' | 'consumer'>(initialRole);
  const [fullName, setFullName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [address, setAddress] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [pincode, setPincode] = useState('');

  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fillSampleDetails = () => {
    const suffix = Math.floor(100 + Math.random() * 900);
    if (role === 'farmer') {
      setFullName('Suresh Patil');
      setFarmName('Sahyadri Fresh Organics');
      setEmail(`suresh.patil.${suffix}@farm.example`);
      setPhone(`+91 98220 41${suffix}`);
      setAddress('Survey 44, Ridge Road');
      setVillage('Wai');
      setDistrict('Satara');
      setStateVal('Maharashtra');
      setPincode('412803');
    } else {
      setFullName('Kavita Nair');
      setFarmName('');
      setEmail(`kavita.nair.${suffix}@buyer.example`);
      setPhone(`+91 98450 22${suffix}`);
      setAddress('12B Greenwood Avenue');
      setVillage('Jayanagar');
      setDistrict('Bengaluru');
      setStateVal('Karnataka');
      setPincode('560041');
    }
    showToast('Sample profile fields populated. Choose a password to register.', 'info');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !email.trim() || !phone.trim() || !password) {
      setError('Please complete all required personal and contact fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!village.trim() || !district.trim() || !stateVal.trim() || !pincode.trim()) {
      setError('Please fill in village, district, state, and PIN code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/register', {
        role,
        full_name: fullName.trim(),
        farm_name: role === 'farmer' ? farmName.trim() : '',
        email: email.trim(),
        phone: phone.trim(),
        password,
        address: address.trim(),
        village: village.trim(),
        district: district.trim(),
        state: stateVal.trim(),
        pincode: pincode.trim(),
      });
      setSession(res.data.token, res.data.user);
      showToast('Account created successfully. Welcome to Local Farmer Market.', 'success');
      navigate(res.data.user.role === 'farmer' ? '/farmer' : '/consumer');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F4] text-[#17251D]">
      <Navbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white rounded-xl border border-[#E3EAE3] p-6 sm:p-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#123B2A] tracking-tight">
                Create Your Account
              </h1>
              <p className="text-sm text-[#66756B] mt-1">
                Join as a local farmer to list harvests or as a consumer to connect directly.
              </p>
            </div>
            <button
              type="button"
              onClick={fillSampleDetails}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3EAE3] text-xs font-medium text-[#075B42] hover:bg-[#E8F0E8] transition-colors self-start whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Fill Sample Details</span>
            </button>
          </div>

          {/* Account Type Segmented Selector */}
          <div className="grid grid-cols-2 gap-3 p-1.5 rounded-xl bg-[#E8F0E8]/70 border border-[#E3EAE3]">
            <button
              type="button"
              onClick={() => setRole('farmer')}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                role === 'farmer'
                  ? 'bg-[#123B2A] text-white'
                  : 'text-[#17251D] hover:bg-white/60'
              }`}
            >
              <Sprout className="w-4 h-4" />
              <span>Farmer Account</span>
            </button>
            <button
              type="button"
              onClick={() => setRole('consumer')}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                role === 'consumer'
                  ? 'bg-[#123B2A] text-white'
                  : 'text-[#17251D] hover:bg-white/60'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Consumer Account</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                />
              </div>

              {role === 'farmer' && (
                <div>
                  <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                    Farm / Collective Name
                  </label>
                  <input
                    type="text"
                    value={farmName}
                    onChange={(e) => setFarmName(e.target.value)}
                    placeholder="e.g. Green Valley Natural Farms"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98000 00000"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums focus:outline-none focus:border-[#075B42]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E3EAE3]">
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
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

              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Confirm Password *
                </label>
                <div className="relative">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#66756B] hover:text-[#17251D]"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-2 border-t border-[#E3EAE3]">
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Street / Farm Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House / Survey No., Road or Locality"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                    Village / Town *
                  </label>
                  <input
                    type="text"
                    required
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="Village or Town"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                    District *
                  </label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="District"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                    State *
                  </label>
                  <input
                    type="text"
                    required
                    value={stateVal}
                    onChange={(e) => setStateVal(e.target.value)}
                    placeholder="State"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm focus:outline-none focus:border-[#075B42]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                    PIN Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="e.g. 412805"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums focus:outline-none focus:border-[#075B42]"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-6 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors disabled:opacity-60"
            >
              {submitting ? 'Creating Account...' : `Register as ${role === 'farmer' ? 'Farmer' : 'Consumer'}`}
            </button>
          </form>

          <p className="text-center text-sm text-[#66756B]">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#075B42] hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
