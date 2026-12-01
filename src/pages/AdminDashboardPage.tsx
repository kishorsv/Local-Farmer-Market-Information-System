import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Sprout,
  MessageSquare,
  Mail,
  Shield,
  Trash2,
  Eye,
  EyeOff,
  RefreshCw,
  Database,
} from 'lucide-react';
import DashboardLayout, { type SidebarNavItem } from '../layouts/DashboardLayout';
import AnalyticsChart from '../components/AnalyticsChart';
import CategorySearchBarChart, {
  type SearchCategoryDemandItem,
  type TopSearchTermItem,
} from '../components/CategorySearchBarChart';
import AdminIntelligencePanel from '../components/AdminIntelligencePanel';
import ConfirmModal from '../components/ConfirmModal';
import { AvailabilityText } from '../components/CropCard';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { ContactMessage, Crop, Enquiry, User } from '../types';

type AdminTab = 'overview' | 'intelligence' | 'users' | 'crops' | 'enquiries' | 'contacts';

interface BootstrapStatus {
  envConfigured: boolean;
  claimed: boolean;
  requiresBootstrap: boolean;
}

interface AdminMetrics {
  totalUsers: number;
  totalFarmers: number;
  totalConsumers: number;
  totalCrops: number;
  activeCrops: number;
  totalEnquiries: number;
  totalContacts: number;
}

export default function AdminDashboardPage() {
  const { user, setSession } = useAuth();
  const { showToast } = useToast();

  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(true);

  // Admin Bootstrap / Sign-In state
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Admin Workspace State
  const [tab, setTab] = useState<AdminTab>('overview');
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [categoryBreakdown, setCategoryBreakdown] = useState<
    Array<{ category: string; count: number; avg_price: number }>
  >([]);
  const [searchCategoryDemand, setSearchCategoryDemand] = useState<SearchCategoryDemandItem[]>([]);
  const [topSearchTerms, setTopSearchTerms] = useState<TopSearchTermItem[]>([]);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [cropsList, setCropsList] = useState<Crop[]>([]);
  const [enquiriesList, setEnquiriesList] = useState<Enquiry[]>([]);
  const [contactsList, setContactsList] = useState<ContactMessage[]>([]);
  const [roleFilter, setRoleFilter] = useState<'all' | 'farmer' | 'consumer' | 'admin'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Confirm Modal State
  const [cropToDelete, setCropToDelete] = useState<Crop | null>(null);
  const [userToToggle, setUserToToggle] = useState<User | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    api
      .get<BootstrapStatus>('/admin/bootstrap-status')
      .then((res) => setBootstrapStatus(res.data))
      .catch(() => setBootstrapStatus({ envConfigured: false, claimed: false, requiresBootstrap: false }))
      .finally(() => setCheckingStatus(false));
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoadingInsights(true);
    try {
      const [dashRes, demandRes, usersRes, cropsRes, enqRes, contactsRes] = await Promise.all([
        api.get<{
          metrics: AdminMetrics;
          categoryBreakdown: Array<{ category: string; count: number; avg_price: number }>;
        }>('/admin/dashboard'),
        api.get<{
          searchCategoryDemand: SearchCategoryDemandItem[];
          topSearchTerms: TopSearchTermItem[];
        }>('/analytics/demand'),
        api.get<{ users: User[] }>('/admin/users'),
        api.get<{ crops: Crop[] }>('/admin/crops'),
        api.get<{ enquiries: Enquiry[] }>('/admin/enquiries'),
        api.get<{ contacts: ContactMessage[] }>('/admin/contacts'),
      ]);
      setMetrics(dashRes.data.metrics);
      setCategoryBreakdown(dashRes.data.categoryBreakdown);
      setSearchCategoryDemand(demandRes.data.searchCategoryDemand || []);
      setTopSearchTerms(demandRes.data.topSearchTerms || []);
      setUsersList(usersRes.data.users);
      setCropsList(cropsRes.data.crops);
      setEnquiriesList(enqRes.data.enquiries);
      setContactsList(contactsRes.data.contacts);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load admin console data.'), 'error');
    } finally {
      setLoadingInsights(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/admin/bootstrap', {
        full_name: adminName.trim(),
        email: adminEmail.trim(),
        phone: adminPhone.trim(),
        password: adminPassword,
      });
      setSession(res.data.token, res.data.user);
      showToast('Administrator account created and signed in.', 'success');
    } catch (err) {
      setAuthError(extractApiError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/login', {
        identifier: adminEmail.trim(),
        password: adminPassword,
        loginAsAdmin: true,
      });
      if (res.data.user.role !== 'admin') {
        setAuthError('This account does not have administrator privileges.');
        return;
      }
      setSession(res.data.token, res.data.user);
      showToast('Signed in to Administrator Console.', 'success');
    } catch (err) {
      setAuthError(extractApiError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleDeleteCrop = async () => {
    if (!cropToDelete) return;
    setActionBusy(true);
    try {
      await api.delete(`/admin/crops/${cropToDelete.id}`);
      setCropsList((prev) => prev.filter((c) => c.id !== cropToDelete.id));
      showToast('Crop listing removed.', 'info');
      setCropToDelete(null);
      loadAdminData();
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleUserStatus = async () => {
    if (!userToToggle) return;
    setActionBusy(true);
    try {
      const res = await api.patch<{ is_active: number }>(`/admin/users/${userToToggle.id}/status`);
      setUsersList((prev) =>
        prev.map((u) =>
          u.id === userToToggle.id ? { ...u, is_active: res.data.is_active } : u
        )
      );
      showToast('User account status updated.', 'success');
      setUserToToggle(null);
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  if (checkingStatus) {
    return (
      <div className="min-h-screen bg-[#FAF9F4] flex items-center justify-center">
        <p className="text-sm text-[#66756B]">Checking administrator configuration...</p>
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    const isBootstrap = bootstrapStatus?.requiresBootstrap;

    return (
      <div className="min-h-screen bg-[#FAF9F4] flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-xl border border-[#E3EAE3] max-w-md w-full p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#075B42]">
              <Shield className="w-4 h-4" />
              <span>Protected Administration</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-[#123B2A]">
              {isBootstrap ? 'First-Run Administrator Setup' : 'Administrator Console Sign In'}
            </h1>
            <p className="text-sm text-[#66756B] leading-relaxed">
              {isBootstrap
                ? 'Claim the single platform administrator account to manage farmers, consumers, and crop listings.'
                : bootstrapStatus?.envConfigured
                ? 'Enter your configured server administrator passcode to unlock platform governance.'
                : 'Sign in with your administrator email and password.'}
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-lg border border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              {authError}
            </div>
          )}

          <form onSubmit={isBootstrap ? handleBootstrapSubmit : handleAdminLogin} className="space-y-4">
            {isBootstrap && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#17251D] mb-1">
                    Administrator Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17251D] mb-1">
                    Contact Mobile
                  </label>
                  <input
                    type="text"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums"
                  />
                </div>
              </>
            )}

            {(!bootstrapStatus?.envConfigured || isBootstrap) && (
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">
                  Administrator Email *
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@localfarmermarket.org"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#17251D] mb-1">
                {bootstrapStatus?.envConfigured ? 'Administrator Passcode *' : 'Password *'}
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={isBootstrap ? 8 : 4}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder={isBootstrap ? 'Minimum 8 characters' : 'Enter password or passcode'}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#66756B]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 px-5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors disabled:opacity-60"
            >
              {authSubmitting
                ? 'Authenticating...'
                : isBootstrap
                ? 'Initialize Administrator Account'
                : 'Sign In to Admin Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredUsers = usersList.filter((u) => {
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.district.toLowerCase().includes(q);
    return matchesRole && matchesSearch;
  });

  const filteredCrops = cropsList.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      c.crop_name.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      (c.farmer_name || '').toLowerCase().includes(q)
    );
  });

  const navItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Platform Overview',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      active: tab === 'overview',
      onClick: () => setTab('overview'),
    },
    {
      id: 'intelligence',
      label: 'AI & Data Governance',
      icon: <Database className="w-4 h-4 shrink-0" />,
      active: tab === 'intelligence',
      onClick: () => setTab('intelligence'),
    },
    {
      id: 'users',
      label: `Users (${usersList.length})`,
      icon: <Users className="w-4 h-4 shrink-0" />,
      active: tab === 'users',
      onClick: () => setTab('users'),
    },
    {
      id: 'crops',
      label: `Crop Moderation (${cropsList.length})`,
      icon: <Sprout className="w-4 h-4 shrink-0" />,
      active: tab === 'crops',
      onClick: () => setTab('crops'),
    },
    {
      id: 'enquiries',
      label: `Enquiries (${enquiriesList.length})`,
      icon: <MessageSquare className="w-4 h-4 shrink-0" />,
      active: tab === 'enquiries',
      onClick: () => setTab('enquiries'),
    },
    {
      id: 'contacts',
      label: `Contact Messages (${contactsList.length})`,
      icon: <Mail className="w-4 h-4 shrink-0" />,
      active: tab === 'contacts',
      onClick: () => setTab('contacts'),
    },
  ];

  return (
    <DashboardLayout
      title="Administrator Console"
      breadcrumb={`Admin / ${tab}`}
      navItems={navItems}
    >
      {tab === 'intelligence' && <AdminIntelligencePanel />}

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Users', value: metrics?.totalUsers ?? 0 },
              { label: 'Farmers', value: metrics?.totalFarmers ?? 0 },
              { label: 'Consumers', value: metrics?.totalConsumers ?? 0 },
              { label: 'Total Crops', value: metrics?.totalCrops ?? 0 },
              { label: 'Active Crops', value: metrics?.activeCrops ?? 0 },
              { label: 'Enquiries', value: metrics?.totalEnquiries ?? 0 },
            ].map((stat) => (
              <div key={stat.label} className="bg-white rounded-xl border border-[#E3EAE3] p-4">
                <p className="text-xs text-[#66756B]">{stat.label}</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-[#123B2A] mt-1.5">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <section aria-labelledby="market-insights-heading" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2
                  id="market-insights-heading"
                  className="font-display text-xl font-bold text-[#17251D] tracking-tight"
                >
                  Market Insights
                </h2>
                <p className="text-xs sm:text-sm text-[#66756B] mt-0.5">
                  Consumer search volume by crop category paired with active farm supply.
                </p>
              </div>
              <button
                type="button"
                onClick={loadAdminData}
                disabled={loadingInsights}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3EAE3] bg-white text-xs font-medium text-[#17251D] hover:bg-[#E8F0E8] transition-colors self-start sm:self-auto whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingInsights ? 'animate-spin' : ''}`} />
                <span>Refresh Insights</span>
              </button>
            </div>

            {loadingInsights && searchCategoryDemand.length === 0 ? (
              <div className="h-80 rounded-xl border border-[#E3EAE3] bg-white animate-pulse" />
            ) : (
              <CategorySearchBarChart
                demand={searchCategoryDemand}
                supply={categoryBreakdown}
                topTerms={topSearchTerms}
              />
            )}
          </section>

          <AnalyticsChart
            title="Marketplace Supply Distribution by Category"
            subtitle="Live counts and average farmer-listed price per category"
            data={categoryBreakdown.map((c) => ({
              label: c.category,
              value: c.count,
              secondary: `Avg ₹${c.avg_price}`,
            }))}
          />
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'farmer', 'consumer', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
                    roleFilter === r
                      ? 'bg-[#123B2A] text-white'
                      : 'bg-white border border-[#E3EAE3] text-[#17251D]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, or district..."
              className="px-3.5 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm w-full sm:w-72"
            />
          </div>

          <div className="bg-white rounded-xl border border-[#E3EAE3] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E3EAE3] bg-[#FAF9F4] text-xs font-semibold text-[#66756B]">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE3]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#17251D]">{u.full_name}</p>
                        <p className="text-xs text-[#66756B]">{u.email}</p>
                      </td>
                      <td className="py-3 px-4 capitalize font-medium text-[#075B42]">{u.role}</td>
                      <td className="py-3 px-4 text-[#66756B]">
                        {u.district ? `${u.district}, ${u.state}` : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-medium ${
                            u.is_active === 1 ? 'text-[#075B42]' : 'text-[#DC2626]'
                          }`}
                        >
                          {u.is_active === 1 ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {u.id !== user.id && (
                          <button
                            type="button"
                            onClick={() => setUserToToggle(u)}
                            className="px-3 py-1.5 rounded-lg border border-[#E3EAE3] text-xs font-medium hover:bg-[#FAF9F4]"
                          >
                            {u.is_active === 1 ? 'Suspend' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'crops' && (
        <div className="space-y-4">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter crops by name, category, or farmer..."
            className="px-3.5 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm w-full sm:w-80"
          />

          <div className="bg-white rounded-xl border border-[#E3EAE3] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E3EAE3] bg-[#FAF9F4] text-xs font-semibold text-[#66756B]">
                    <th className="py-3 px-4">Crop</th>
                    <th className="py-3 px-4">Farmer</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Moderate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE3]">
                  {filteredCrops.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#17251D]">{c.crop_name}</p>
                        <p className="text-xs text-[#66756B]">
                          {c.category} · {c.district}, {c.state}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[#66756B]">{c.farm_name || c.farmer_name}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        ₹{Number(c.price).toLocaleString('en-IN')} / {c.price_unit}
                      </td>
                      <td className="py-3 px-4">
                        <AvailabilityText status={c.availability_status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setCropToDelete(c)}
                          aria-label={`Remove ${c.crop_name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E3EAE3] text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'enquiries' && (
        <div className="bg-white rounded-xl border border-[#E3EAE3] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E3EAE3] bg-[#FAF9F4] text-xs font-semibold text-[#66756B]">
                  <th className="py-3 px-4">Crop</th>
                  <th className="py-3 px-4">Consumer</th>
                  <th className="py-3 px-4">Farmer</th>
                  <th className="py-3 px-4 text-right">Requested</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE3]">
                {enquiriesList.map((e) => (
                  <tr key={e.id}>
                    <td className="py-3 px-4 font-medium text-[#17251D]">{e.crop_name}</td>
                    <td className="py-3 px-4 text-[#66756B]">{e.consumer_name}</td>
                    <td className="py-3 px-4 text-[#66756B]">{e.farmer_name}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {e.requested_quantity} {e.quantity_unit}
                    </td>
                    <td className="py-3 px-4 capitalize font-medium text-[#075B42]">{e.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'contacts' && (
        <div className="space-y-4">
          {contactsList.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-12 text-center text-sm text-[#66756B]">
              No contact messages submitted yet.
            </div>
          ) : (
            contactsList.map((msg) => (
              <div
                key={msg.id}
                className="bg-white rounded-xl border border-[#E3EAE3] p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-4 border-b border-[#E3EAE3] pb-2">
                  <div>
                    <p className="font-display text-sm font-semibold text-[#17251D]">
                      {msg.subject}
                    </p>
                    <p className="text-xs text-[#66756B]">
                      {msg.name} · {msg.email}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#66756B]">{msg.created_at}</span>
                </div>
                <p className="text-sm text-[#17251D]">{msg.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(cropToDelete)}
        title="Remove Crop Listing"
        description={`Remove "${cropToDelete?.crop_name}" listed by ${cropToDelete?.farmer_name}? This cannot be undone.`}
        confirmLabel="Remove Listing"
        danger
        loading={actionBusy}
        onConfirm={handleDeleteCrop}
        onCancel={() => setCropToDelete(null)}
      />

      <ConfirmModal
        open={Boolean(userToToggle)}
        title={userToToggle?.is_active === 1 ? 'Suspend User Account' : 'Reactivate User Account'}
        description={`Change active status for ${userToToggle?.full_name} (${userToToggle?.email})?`}
        confirmLabel="Confirm Update"
        danger={userToToggle?.is_active === 1}
        loading={actionBusy}
        onConfirm={handleToggleUserStatus}
        onCancel={() => setUserToToggle(null)}
      />
    </DashboardLayout>
  );
}
