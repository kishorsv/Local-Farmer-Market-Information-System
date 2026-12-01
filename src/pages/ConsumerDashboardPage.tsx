import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ShoppingBag, MessageSquare, User as UserIcon, Search } from 'lucide-react';
import DashboardLayout, { type SidebarNavItem } from '../layouts/DashboardLayout';
import CropCard from '../components/CropCard';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Crop, Enquiry } from '../types';

type ConsumerTab = 'overview' | 'enquiries' | 'profile';

export default function ConsumerDashboardPage() {
  const { user, updateUser, recentlyViewed, searchHistory } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<ConsumerTab>('overview');
  const [availableCrops, setAvailableCrops] = useState<Crop[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [village, setVillage] = useState(user?.village || '');
  const [district, setDistrict] = useState(user?.district || '');
  const [stateVal, setStateVal] = useState(user?.state || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [saving, setSaving] = useState(false);

  const loadConsumerData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [cropsRes, enqRes] = await Promise.all([
        api.get<{ crops: Crop[] }>('/crops', { params: { availability: 'available', limit: 6 } }),
        api.get<{ enquiries: Enquiry[] }>('/enquiries'),
      ]);
      setAvailableCrops(cropsRes.data.crops);
      setEnquiries(enqRes.data.enquiries);
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadConsumerData();
  }, [loadConsumerData]);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setVillage(user.village || '');
      setDistrict(user.district || '');
      setStateVal(user.state || '');
      setPincode(user.pincode || '');
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/consumers/profile', {
        full_name: fullName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        village: village.trim(),
        district: district.trim(),
        state: stateVal.trim(),
        pincode: pincode.trim(),
      });
      updateUser(res.data.user);
      showToast('Consumer profile updated.', 'success');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF9F4] flex items-center justify-center px-4">
        <div className="bg-white rounded-xl border border-[#E3EAE3] max-w-md w-full p-8 text-center space-y-4">
          <ShoppingBag className="w-10 h-10 text-[#075B42] mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#17251D]">Consumer Dashboard</h1>
          <p className="text-sm text-[#66756B]">
            Sign in to view your sent farmer enquiries, recently viewed crops, and saved profile.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg bg-[#123B2A] text-white text-sm font-semibold"
            >
              Sign In
            </Link>
            <Link
              to="/register?role=consumer"
              className="px-4 py-2 rounded-lg border border-[#E3EAE3] text-sm font-semibold text-[#17251D]"
            >
              Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      active: tab === 'overview',
      onClick: () => setTab('overview'),
    },
    {
      id: 'marketplace',
      label: 'Marketplace',
      icon: <ShoppingBag className="w-4 h-4 shrink-0" />,
      to: '/marketplace',
    },
    {
      id: 'enquiries',
      label: `Sent Enquiries (${enquiries.length})`,
      icon: <MessageSquare className="w-4 h-4 shrink-0" />,
      active: tab === 'enquiries',
      onClick: () => setTab('enquiries'),
    },
    {
      id: 'profile',
      label: 'My Profile',
      icon: <UserIcon className="w-4 h-4 shrink-0" />,
      active: tab === 'profile',
      onClick: () => setTab('profile'),
    },
  ];

  return (
    <DashboardLayout
      title={
        tab === 'overview'
          ? 'Consumer Dashboard'
          : tab === 'enquiries'
          ? 'Sent Enquiries'
          : 'Consumer Profile'
      }
      breadcrumb={`Consumer Portal / ${tab}`}
      navItems={navItems}
      headerAction={
        <Link
          to="/marketplace"
          className="px-4 py-2 rounded-lg bg-[#123B2A] text-white text-xs sm:text-sm font-semibold hover:bg-[#075B42] transition-colors whitespace-nowrap"
        >
          Explore Crops
        </Link>
      }
    >
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-5">
              <p className="text-xs text-[#66756B]">Sent Enquiries</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#123B2A] mt-2">
                {enquiries.length}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-5">
              <p className="text-xs text-[#66756B]">Recently Viewed Crops</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#075B42] mt-2">
                {recentlyViewed.length}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-5">
              <p className="text-xs text-[#66756B]">Recent Searches</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#17251D] mt-2">
                {searchHistory.length}
              </p>
            </div>
          </div>

          {searchHistory.length > 0 && (
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-[#17251D] flex items-center gap-2">
                <Search className="w-4 h-4 text-[#075B42]" />
                <span>Recent Crop Searches</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {searchHistory.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => navigate(`/marketplace?search=${encodeURIComponent(term)}`)}
                    className="px-3 py-1.5 rounded-lg bg-[#E8F0E8] text-xs font-medium text-[#123B2A] hover:bg-[#123B2A] hover:text-white transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {recentlyViewed.length > 0 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#17251D]">Recently Viewed Crops</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recentlyViewed.map((crop) => (
                  <CropCard key={crop.id} crop={crop} />
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#17251D]">
              Freshly Available Crops
            </h2>
            {loading ? (
              <div className="h-64 rounded-xl border border-[#E3EAE3] bg-white animate-pulse" />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {availableCrops.map((crop) => (
                  <CropCard key={crop.id} crop={crop} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'enquiries' && (
        <div className="space-y-4">
          {enquiries.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-12 text-center space-y-3">
              <MessageSquare className="w-9 h-9 text-[#075B42] mx-auto" />
              <h2 className="font-display text-lg font-semibold text-[#17251D]">
                No enquiries sent yet
              </h2>
              <p className="text-sm text-[#66756B]">
                Browse the marketplace and request quantities directly from local farmers.
              </p>
              <Link
                to="/marketplace"
                className="inline-block px-4 py-2 rounded-lg bg-[#123B2A] text-white text-sm font-semibold"
              >
                Browse Crops
              </Link>
            </div>
          ) : (
            enquiries.map((enq) => (
              <div
                key={enq.id}
                className="bg-white rounded-xl border border-[#E3EAE3] p-6 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E3EAE3]">
                  <div>
                    <Link
                      to={`/crops/${enq.crop_id}`}
                      className="font-display text-base font-semibold text-[#123B2A] hover:underline"
                    >
                      {enq.crop_name}
                    </Link>
                    <p className="text-xs text-[#66756B] mt-0.5">
                      Farmer: {enq.farm_name || enq.farmer_name} ({enq.farmer_district}) ·{' '}
                      {enq.farmer_phone}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold uppercase tracking-wide text-[#075B42]">
                    {enq.requested_quantity} {enq.quantity_unit} · {enq.status}
                  </span>
                </div>
                <p className="text-sm text-[#17251D]">Your message: {enq.message}</p>
                {enq.farmer_reply && (
                  <div className="rounded-lg bg-[#E8F0E8]/60 p-3.5 text-sm text-[#123B2A]">
                    <span className="font-semibold">Farmer Response: </span>
                    {enq.farmer_reply}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="bg-white rounded-xl border border-[#E3EAE3] p-6 sm:p-8 max-w-3xl">
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#17251D]">Consumer Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">
                  Mobile Number
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#17251D] mb-1">Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">
                  Village / Locality
                </label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">District</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">State</label>
                <input
                  type="text"
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">PIN Code</label>
                <input
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
