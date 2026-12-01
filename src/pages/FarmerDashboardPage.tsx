import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  LayoutDashboard,
  Sprout,
  PlusCircle,
  MessageSquare,
  User as UserIcon,
  Settings,
  Pencil,
  Trash2,
  Upload,
  Camera,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import DashboardLayout, { type SidebarNavItem } from '../layouts/DashboardLayout';
import CropImage from '../components/CropImage';
import { AvailabilityText } from '../components/CropCard';
import ConfirmModal from '../components/ConfirmModal';
import CameraCaptureModal from '../components/CameraCaptureModal';
import AnalyticsChart from '../components/AnalyticsChart';
import CategorySearchBarChart, {
  type CategorySupplyItem,
  type SearchCategoryDemandItem,
  type TopSearchTermItem,
} from '../components/CategorySearchBarChart';
import FarmerCommandWidgets from '../components/FarmerCommandWidgets';
import { api, extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { compressImageFile } from '../utils/imageCompression';
import type { AvailabilityStatus, Crop, Enquiry, EnquiryStatus } from '../types';

type FarmerTab = 'overview' | 'crops' | 'add-crop' | 'edit-crop' | 'enquiries' | 'profile' | 'settings';

const CROP_CATEGORIES = [
  'Vegetables',
  'Grains & Pulses',
  'Leafy Greens',
  'Fruits',
  'Spices & Herbs',
  'Oilseeds',
];

const GALLERY_IMAGES = [
  { label: 'Heirloom Tomatoes', path: '/src/assets/images/crop_heirloom_tomatoes_1795954537819.jpg' },
  { label: 'Basmati & Grains', path: '/src/assets/images/crop_basmati_grains_1795954538550.jpg' },
  { label: 'Fresh Leafy Greens', path: '/src/assets/images/crop_fresh_greens_1795954538277.jpg' },
  { label: 'Orchard Mangoes & Fruit', path: '/src/assets/images/crop_orchard_mangoes_1795954539327.jpg' },
];

export default function FarmerDashboardPage({ initialTab = 'overview' }: { initialTab?: FarmerTab }) {
  const { id: editCropIdParam } = useParams();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<FarmerTab>(initialTab);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [demandData, setDemandData] = useState<SearchCategoryDemandItem[]>([]);
  const [supplyData, setSupplyData] = useState<CategorySupplyItem[]>([]);
  const [topSearchTerms, setTopSearchTerms] = useState<TopSearchTermItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Crop Form State
  const [editingId, setEditingId] = useState<number | null>(
    editCropIdParam ? Number(editCropIdParam) : null
  );
  const [cropName, setCropName] = useState('');
  const [category, setCategory] = useState('Vegetables');
  const [imagePath, setImagePath] = useState(GALLERY_IMAGES[0].path);
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [priceUnit, setPriceUnit] = useState('kg');
  const [quantity, setQuantity] = useState('');
  const [quantityUnit, setQuantityUnit] = useState('kg');
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().slice(0, 10));
  const [quality, setQuality] = useState('Organic Grade A');
  const [village, setVillage] = useState(user?.village || '');
  const [district, setDistrict] = useState(user?.district || '');
  const [stateVal, setStateVal] = useState(user?.state || '');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [savingCrop, setSavingCrop] = useState(false);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<Crop | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Enquiry Reply State
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [updatingEnquiryId, setUpdatingEnquiryId] = useState<number | null>(null);

  // Profile Form State
  const [profName, setProfName] = useState(user?.full_name || '');
  const [profFarm, setProfFarm] = useState(user?.farm_name || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');
  const [profAddress, setProfAddress] = useState(user?.address || '');
  const [profVillage, setProfVillage] = useState(user?.village || '');
  const [profDistrict, setProfDistrict] = useState(user?.district || '');
  const [profState, setProfState] = useState(user?.state || '');
  const [profPincode, setProfPincode] = useState(user?.pincode || '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (user) {
      setProfName(user.full_name || '');
      setProfFarm(user.farm_name || '');
      setProfPhone(user.phone || '');
      setProfAddress(user.address || '');
      setProfVillage(user.village || '');
      setProfDistrict(user.district || '');
      setProfState(user.state || '');
      setProfPincode(user.pincode || '');
      if (!editingId) {
        setVillage((v) => v || user.village || '');
        setDistrict((d) => d || user.district || '');
        setStateVal((s) => s || user.state || '');
      }
    }
  }, [user, editingId]);

  const loadFarmerData = useCallback(async () => {
    if (!user || (user.role !== 'farmer' && user.role !== 'admin')) return;
    setLoadingData(true);
    try {
      const [cropsRes, enquiriesRes, demandRes] = await Promise.all([
        api.get<{ crops: Crop[] }>('/farmers/my-crops'),
        api.get<{ enquiries: Enquiry[] }>('/enquiries'),
        api.get<{
          searchCategoryDemand: SearchCategoryDemandItem[];
          categorySupply: CategorySupplyItem[];
          topSearchTerms: TopSearchTermItem[];
        }>('/analytics/demand'),
      ]);
      setCrops(cropsRes.data.crops);
      setEnquiries(enquiriesRes.data.enquiries);
      setDemandData(demandRes.data.searchCategoryDemand || []);
      setSupplyData(demandRes.data.categorySupply || []);
      setTopSearchTerms(demandRes.data.topSearchTerms || []);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load farmer data.'), 'error');
    } finally {
      setLoadingData(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadFarmerData();
  }, [loadFarmerData]);

  // Populate edit form if editingId matches loaded crop
  useEffect(() => {
    if (tab === 'edit-crop' && editingId && crops.length > 0) {
      const target = crops.find((c) => c.id === editingId);
      if (target) {
        setCropName(target.crop_name);
        setCategory(target.category);
        setImagePath(target.image_path);
        setDescription(target.description);
        setPrice(String(target.price));
        setPriceUnit(target.price_unit);
        setQuantity(String(target.quantity));
        setQuantityUnit(target.quantity_unit);
        setHarvestDate(target.harvest_date);
        setQuality(target.quality);
        setVillage(target.village);
        setDistrict(target.district);
        setStateVal(target.state);
      }
    }
  }, [tab, editingId, crops]);

  const resetCropForm = () => {
    setEditingId(null);
    setCropName('');
    setCategory('Vegetables');
    setImagePath(GALLERY_IMAGES[0].path);
    setDescription('');
    setPrice('');
    setPriceUnit('kg');
    setQuantity('');
    setQuantityUnit('kg');
    setHarvestDate(new Date().toISOString().slice(0, 10));
    setQuality('Organic Grade A');
    setVillage(user?.village || '');
    setDistrict(user?.district || '');
    setStateVal(user?.state || '');
  };

  const openAddCrop = () => {
    resetCropForm();
    setTab('add-crop');
    navigate('/farmer/add-crop');
  };

  const openEditCrop = (crop: Crop) => {
    setEditingId(crop.id);
    setCropName(crop.crop_name);
    setCategory(crop.category);
    setImagePath(crop.image_path);
    setDescription(crop.description);
    setPrice(String(crop.price));
    setPriceUnit(crop.price_unit);
    setQuantity(String(crop.quantity));
    setQuantityUnit(crop.quantity_unit);
    setHarvestDate(crop.harvest_date);
    setQuality(crop.quality);
    setVillage(crop.village);
    setDistrict(crop.district);
    setStateVal(crop.state);
    setTab('edit-crop');
    navigate(`/farmer/edit-crop/${crop.id}`);
  };

  const uploadCropImageFile = async (file: File) => {
    setUploadingImg(true);
    try {
      const compressed = await compressImageFile(file, { maxDimension: 1280, quality: 0.8 });
      const formData = new FormData();
      formData.append('image', compressed.file);
      const res = await api.post<{ image_path: string }>('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImagePath(res.data.image_path);
      const savedPct =
        compressed.originalBytes > compressed.compressedBytes
          ? Math.round((1 - compressed.compressedBytes / compressed.originalBytes) * 100)
          : 0;
      showToast(
        savedPct > 5
          ? `Crop photo optimized (-${savedPct}% size) and uploaded.`
          : 'Crop photo uploaded successfully.',
        'success'
      );
    } catch (err) {
      showToast(extractApiError(err, 'Image upload failed.'), 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadCropImageFile(file);
  };

  const saveCrop = async (statusOverride: AvailabilityStatus) => {
    if (!cropName.trim() || !description.trim() || !price || !quantity || !village.trim() || !district.trim() || !stateVal.trim()) {
      showToast('Please fill in all required crop and location fields.', 'error');
      return;
    }

    setSavingCrop(true);
    try {
      const payload = {
        crop_name: cropName.trim(),
        category,
        image_path: imagePath,
        description: description.trim(),
        price: Number(price),
        price_unit: priceUnit,
        quantity: Number(quantity),
        quantity_unit: quantityUnit,
        harvest_date: harvestDate,
        quality,
        village: village.trim(),
        district: district.trim(),
        state: stateVal.trim(),
        availability_status: statusOverride,
      };

      if (editingId) {
        await api.put(`/crops/${editingId}`, payload);
        showToast('Crop listing updated.', 'success');
      } else {
        await api.post('/crops', payload);
        showToast(
          statusOverride === 'draft' ? 'Crop saved as draft.' : 'Crop listing published.',
          'success'
        );
      }
      await loadFarmerData();
      resetCropForm();
      setTab('crops');
      navigate('/farmer/crops');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSavingCrop(false);
    }
  };

  const handleQuickStatusUpdate = async (crop: Crop, nextStatus: AvailabilityStatus) => {
    try {
      await api.put(`/crops/${crop.id}`, { availability_status: nextStatus });
      setCrops((prev) =>
        prev.map((c) => (c.id === crop.id ? { ...c, availability_status: nextStatus } : c))
      );
      showToast(`${crop.crop_name} marked ${nextStatus}.`, 'success');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  const handleDeleteCrop = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/crops/${deleteTarget.id}`);
      setCrops((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      showToast('Crop listing removed.', 'info');
      setDeleteTarget(null);
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleEnquiryUpdate = async (enquiry: Enquiry, nextStatus: EnquiryStatus) => {
    setUpdatingEnquiryId(enquiry.id);
    try {
      const replyText = replyDrafts[enquiry.id] ?? enquiry.farmer_reply;
      await api.put(`/enquiries/${enquiry.id}`, {
        status: nextStatus,
        farmer_reply: replyText,
      });
      setEnquiries((prev) =>
        prev.map((e) =>
          e.id === enquiry.id ? { ...e, status: nextStatus, farmer_reply: replyText } : e
        )
      );
      showToast('Enquiry updated.', 'success');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setUpdatingEnquiryId(null);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', {
        full_name: profName.trim(),
        farm_name: profFarm.trim(),
        phone: profPhone.trim(),
        address: profAddress.trim(),
        village: profVillage.trim(),
        district: profDistrict.trim(),
        state: profState.trim(),
        pincode: profPincode.trim(),
      });
      updateUser(res.data.user);
      showToast('Farmer profile updated.', 'success');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const analyticsData = useMemo(() => {
    const map = new Map<string, { count: number; totalValue: number }>();
    for (const c of crops) {
      const curr = map.get(c.category) || { count: 0, totalValue: 0 };
      curr.count += 1;
      curr.totalValue += Number(c.price) * Number(c.quantity);
      map.set(c.category, curr);
    }
    return Array.from(map.entries()).map(([cat, info]) => ({
      label: cat,
      value: info.count,
      secondary: `₹${Math.round(info.totalValue).toLocaleString('en-IN')} est.`,
    }));
  }, [crops]);

  if (!user || (user.role !== 'farmer' && user.role !== 'admin')) {
    return (
      <div className="min-h-screen bg-[#FAF9F4] flex items-center justify-center px-4">
        <div className="bg-white rounded-xl border border-[#E3EAE3] max-w-md w-full p-8 text-center space-y-4">
          <Sprout className="w-10 h-10 text-[#075B42] mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#17251D]">Farmer Portal Sign In</h1>
          <p className="text-sm text-[#66756B]">
            Sign in with a Farmer account to publish crop listings, manage inventory, and reply to
            consumer enquiries.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg bg-[#123B2A] text-white text-sm font-semibold"
            >
              Sign In
            </Link>
            <Link
              to="/register?role=farmer"
              className="px-4 py-2 rounded-lg border border-[#E3EAE3] text-sm font-semibold text-[#17251D]"
            >
              Register as Farmer
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeCount = crops.filter(
    (c) => c.availability_status === 'available' || c.availability_status === 'limited'
  ).length;
  const unavailableCount = crops.filter((c) => c.availability_status === 'unavailable').length;

  const navItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      active: tab === 'overview',
      onClick: () => {
        setTab('overview');
        navigate('/farmer');
      },
    },
    {
      id: 'crops',
      label: 'My Crops',
      icon: <Sprout className="w-4 h-4 shrink-0" />,
      active: tab === 'crops',
      onClick: () => {
        setTab('crops');
        navigate('/farmer/crops');
      },
    },
    {
      id: 'add-crop',
      label: 'Add New Crop',
      icon: <PlusCircle className="w-4 h-4 shrink-0" />,
      active: tab === 'add-crop' || tab === 'edit-crop',
      onClick: openAddCrop,
    },
    {
      id: 'enquiries',
      label: `Enquiries (${enquiries.filter((e) => e.status === 'pending').length})`,
      icon: <MessageSquare className="w-4 h-4 shrink-0" />,
      active: tab === 'enquiries',
      onClick: () => {
        setTab('enquiries');
        navigate('/farmer/enquiries');
      },
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: <UserIcon className="w-4 h-4 shrink-0" />,
      active: tab === 'profile',
      onClick: () => {
        setTab('profile');
        navigate('/farmer/profile');
      },
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-4 h-4 shrink-0" />,
      active: tab === 'settings',
      onClick: () => {
        setTab('settings');
        navigate('/farmer/settings');
      },
    },
  ];

  const tabTitles: Record<FarmerTab, string> = {
    overview: 'Farmer Overview',
    crops: 'My Crop Listings',
    'add-crop': 'Add New Crop Listing',
    'edit-crop': 'Edit Crop Listing',
    enquiries: 'Customer Enquiries',
    profile: 'Farm & Grower Profile',
    settings: 'Account Settings',
  };

  return (
    <DashboardLayout
      title={tabTitles[tab]}
      breadcrumb={`Farmer Portal / ${tabTitles[tab]}`}
      navItems={navItems}
      headerAction={
        <button
          type="button"
          onClick={openAddCrop}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#123B2A] text-white text-xs sm:text-sm font-semibold hover:bg-[#075B42] transition-colors whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add New Crop</span>
        </button>
      }
    >
      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <FarmerCommandWidgets district={user?.district || 'Mysuru'} />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-5">
              <p className="text-xs text-[#66756B]">Total Crop Listings</p>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#123B2A] mt-2">
                {crops.length}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-5">
              <p className="text-xs text-[#66756B]">Active Crops</p>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#075B42] mt-2">
                {activeCount}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-5">
              <p className="text-xs text-[#66756B]">Unavailable Crops</p>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#17251D] mt-2">
                {unavailableCount}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-5">
              <p className="text-xs text-[#66756B]">Customer Enquiries</p>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#D5A84B] mt-2">
                {enquiries.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6">
              <AnalyticsChart
                title="Listings & Estimated Stock Value by Category"
                subtitle="Calculated live from your active and saved crop listings"
                data={analyticsData}
                emptyMessage="Add your first crop listing to see category inventory analytics."
              />
            </div>

            <div className="lg:col-span-6 bg-white rounded-xl border border-[#E3EAE3] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-[#17251D]">
                  Recent Enquiry Activity
                </h3>
                <button
                  type="button"
                  onClick={() => setTab('enquiries')}
                  className="text-xs font-semibold text-[#075B42] hover:underline inline-flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {enquiries.length === 0 ? (
                <p className="text-sm text-[#66756B] py-8 text-center">
                  No buyer enquiries yet. Publish crops to start receiving enquiries.
                </p>
              ) : (
                <div className="divide-y divide-[#E3EAE3]">
                  {enquiries.slice(0, 4).map((enq) => (
                    <div key={enq.id} className="py-3 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#17251D] truncate">
                          {enq.consumer_name} · {enq.crop_name}
                        </p>
                        <p className="text-xs text-[#66756B] line-clamp-1 mt-0.5">{enq.message}</p>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-medium text-[#075B42] shrink-0">
                        {enq.requested_quantity} {enq.quantity_unit} · {enq.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <CategorySearchBarChart
            demand={demandData}
            supply={supplyData}
            topTerms={topSearchTerms}
            title="Market Demand Trends: Most Searched Categories"
            subtitle="Live consumer search interest across the marketplace to help plan your next harvest."
          />
        </div>
      )}

      {/* MY CROPS TAB */}
      {tab === 'crops' && (
        <div className="space-y-4">
          {loadingData ? (
            <div className="h-64 rounded-xl border border-[#E3EAE3] bg-white animate-pulse" />
          ) : crops.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-12 text-center space-y-3">
              <Sprout className="w-10 h-10 text-[#075B42] mx-auto" />
              <h2 className="font-display text-lg font-semibold text-[#17251D]">
                No crop listings created yet
              </h2>
              <p className="text-sm text-[#66756B]">
                Publish your first crop with price, quantity, and harvest date.
              </p>
              <button
                type="button"
                onClick={openAddCrop}
                className="px-4 py-2 rounded-lg bg-[#123B2A] text-white text-sm font-semibold"
              >
                Add New Crop
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#E3EAE3] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E3EAE3] bg-[#FAF9F4] text-xs font-semibold text-[#66756B]">
                      <th className="py-3 px-4">Crop</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Price</th>
                      <th className="py-3 px-4 text-right">Quantity</th>
                      <th className="py-3 px-4">Availability</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3EAE3] text-sm">
                    {crops.map((crop) => (
                      <tr key={crop.id} className="hover:bg-[#FAF9F4]/60">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-9 rounded overflow-hidden bg-[#E8F0E8] shrink-0">
                              <CropImage
                                src={crop.image_path}
                                alt={crop.crop_name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-[#17251D] truncate">{crop.crop_name}</p>
                              <p className="text-xs text-[#66756B]">
                                {crop.district}, {crop.state}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#66756B]">{crop.category}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                          ₹{Number(crop.price).toLocaleString('en-IN')} / {crop.price_unit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {Number(crop.quantity).toLocaleString('en-IN')} {crop.quantity_unit}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Availability for ${crop.crop_name}`}
                            value={crop.availability_status}
                            onChange={(e) =>
                              handleQuickStatusUpdate(crop, e.target.value as AvailabilityStatus)
                            }
                            className="px-2.5 py-1 rounded border border-[#E3EAE3] bg-white text-xs font-medium text-[#17251D]"
                          >
                            <option value="available">Available</option>
                            <option value="limited">Limited Stock</option>
                            <option value="unavailable">Unavailable</option>
                            <option value="draft">Draft</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditCrop(crop)}
                              aria-label={`Edit ${crop.crop_name}`}
                              className="p-1.5 rounded-lg border border-[#E3EAE3] text-[#17251D] hover:bg-[#E8F0E8]"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(crop)}
                              aria-label={`Delete ${crop.crop_name}`}
                              className="p-1.5 rounded-lg border border-[#E3EAE3] text-[#DC2626] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ADD / EDIT CROP TAB */}
      {(tab === 'add-crop' || tab === 'edit-crop') && (
        <div className="bg-white rounded-xl border border-[#E3EAE3] p-6 sm:p-8 max-w-4xl">
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Crop Name *
                </label>
                <input
                  type="text"
                  required
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  placeholder="e.g. Organic Heirloom Tomatoes"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                >
                  {CROP_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Crop Image Upload + Gallery */}
            <div className="space-y-3 pt-2 border-t border-[#E3EAE3]">
              <label className="block text-xs font-medium text-[#17251D]">Crop Photo</label>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 aspect-[4/3] rounded-lg overflow-hidden border border-[#E3EAE3] bg-[#E8F0E8]">
                  <CropImage src={imagePath} alt="Selected crop preview" className="w-full h-full object-cover" />
                </div>
                <div className="md:col-span-8 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={uploadingImg}
                      onClick={() => setCameraOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#123B2A] text-white text-xs font-semibold hover:bg-[#075B42] transition-colors whitespace-nowrap disabled:opacity-60"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Take Photo (Camera)</span>
                    </button>

                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-xs font-semibold text-[#123B2A] hover:bg-[#E8F0E8] cursor-pointer transition-colors whitespace-nowrap">
                      <Upload className="w-4 h-4" />
                      <span>{uploadingImg ? 'Uploading Image...' : 'Upload Photo (JPEG/PNG/WebP)'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <div>
                    <p className="text-xs text-[#66756B] mb-2">Or select a curated crop photo:</p>
                    <div className="flex flex-wrap gap-2">
                      {GALLERY_IMAGES.map((g) => (
                        <button
                          key={g.path}
                          type="button"
                          onClick={() => setImagePath(g.path)}
                          className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                            imagePath === g.path
                              ? 'bg-[#123B2A] text-white border-[#123B2A]'
                              : 'bg-white text-[#17251D] border-[#E3EAE3] hover:bg-[#E8F0E8]'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                Description & Farming Notes *
              </label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe variety, growing practices, packaging, and pickup notes..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">Price (₹) *</label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">Price Unit</label>
                <select
                  value={priceUnit}
                  onChange={(e) => setPriceUnit(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                >
                  <option value="kg">per kg</option>
                  <option value="quintal">per quintal</option>
                  <option value="ton">per ton</option>
                  <option value="dozen">per dozen</option>
                  <option value="crate">per crate</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Available Quantity *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Quantity Unit
                </label>
                <select
                  value={quantityUnit}
                  onChange={(e) => setQuantityUnit(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                >
                  <option value="kg">kg</option>
                  <option value="quintal">quintal</option>
                  <option value="ton">ton</option>
                  <option value="dozen">dozen</option>
                  <option value="crate">crate</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Harvest Date *
                </label>
                <input
                  type="date"
                  required
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">
                  Quality Grade
                </label>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                >
                  <option value="Organic Grade A">Organic Grade A</option>
                  <option value="Export Grade A+">Export Grade A+</option>
                  <option value="Grade A">Grade A</option>
                  <option value="Farm Fresh Certified">Farm Fresh Certified</option>
                  <option value="Standard">Standard</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">Village *</label>
                <input
                  type="text"
                  required
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">District *</label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1.5">State *</label>
                <input
                  type="text"
                  required
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E3EAE3] flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={savingCrop}
                onClick={() => saveCrop('available')}
                className="px-5 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors disabled:opacity-60"
              >
                {savingCrop ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Crop'}
              </button>
              <button
                type="button"
                disabled={savingCrop}
                onClick={() => saveCrop('draft')}
                className="px-4 py-2.5 rounded-lg border border-[#E3EAE3] bg-white text-sm font-medium text-[#17251D] hover:bg-[#E8F0E8] transition-colors"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => {
                  resetCropForm();
                  setTab('crops');
                  navigate('/farmer/crops');
                }}
                className="px-4 py-2.5 rounded-lg text-sm font-medium text-[#66756B] hover:text-[#17251D]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ENQUIRIES TAB */}
      {tab === 'enquiries' && (
        <div className="space-y-4">
          {enquiries.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E3EAE3] p-12 text-center space-y-2">
              <MessageSquare className="w-9 h-9 text-[#075B42] mx-auto" />
              <h2 className="font-display text-lg font-semibold text-[#17251D]">
                No customer enquiries yet
              </h2>
              <p className="text-sm text-[#66756B]">
                Incoming consumer messages and quantity requests will appear here.
              </p>
            </div>
          ) : (
            enquiries.map((enq) => (
              <div
                key={enq.id}
                className="bg-white rounded-xl border border-[#E3EAE3] p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E3EAE3]">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#17251D]">
                      {enq.crop_name} — Requested {enq.requested_quantity} {enq.quantity_unit}
                    </h3>
                    <p className="text-xs text-[#66756B] mt-0.5">
                      From {enq.consumer_name} · {enq.consumer_phone} · {enq.consumer_email}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold uppercase tracking-wide text-[#075B42]">
                    {enq.status}
                  </span>
                </div>

                <p className="text-sm text-[#17251D] leading-relaxed">{enq.message}</p>

                <div className="space-y-3 pt-2">
                  <textarea
                    rows={2}
                    value={replyDrafts[enq.id] ?? enq.farmer_reply}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))
                    }
                    placeholder="Write your response, farm pickup timings, or transport availability..."
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={updatingEnquiryId === enq.id}
                      onClick={() => handleEnquiryUpdate(enq, 'responded')}
                      className="px-4 py-2 rounded-lg bg-[#123B2A] text-white text-xs font-semibold hover:bg-[#075B42] transition-colors"
                    >
                      Send Response
                    </button>
                    <button
                      type="button"
                      disabled={updatingEnquiryId === enq.id}
                      onClick={() => handleEnquiryUpdate(enq, 'resolved')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E3EAE3] text-xs font-semibold text-[#075B42] hover:bg-[#E8F0E8]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Resolved</span>
                    </button>
                    <button
                      type="button"
                      disabled={updatingEnquiryId === enq.id}
                      onClick={() => handleEnquiryUpdate(enq, 'declined')}
                      className="px-3.5 py-2 rounded-lg border border-[#E3EAE3] text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* PROFILE & SETTINGS TABS */}
      {(tab === 'profile' || tab === 'settings') && (
        <div className="bg-white rounded-xl border border-[#E3EAE3] p-6 sm:p-8 max-w-3xl">
          <form onSubmit={handleProfileSave} className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#17251D]">
              {tab === 'profile' ? 'Grower & Farm Details' : 'Notification & Account Preferences'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">Farm Name</label>
                <input
                  type="text"
                  value={profFarm}
                  onChange={(e) => setProfFarm(e.target.value)}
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
                  value={profPhone}
                  onChange={(e) => setProfPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">Address</label>
                <input
                  type="text"
                  value={profAddress}
                  onChange={(e) => setProfAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">Village</label>
                <input
                  type="text"
                  value={profVillage}
                  onChange={(e) => setProfVillage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">District</label>
                <input
                  type="text"
                  value={profDistrict}
                  onChange={(e) => setProfDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">State</label>
                <input
                  type="text"
                  value={profState}
                  onChange={(e) => setProfState(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17251D] mb-1">PIN Code</label>
                <input
                  type="text"
                  value={profPincode}
                  onChange={(e) => setProfPincode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Crop Listing"
        description={`Are you sure you want to permanently remove "${deleteTarget?.crop_name}" from the marketplace?`}
        confirmLabel="Delete Listing"
        danger
        loading={deleting}
        onConfirm={handleDeleteCrop}
        onCancel={() => setDeleteTarget(null)}
      />

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={uploadCropImageFile}
      />
    </DashboardLayout>
  );
}
