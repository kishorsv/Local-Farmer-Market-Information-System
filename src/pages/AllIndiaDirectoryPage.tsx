import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Download,
  Sprout,
  MapPin,
  ArrowUpRight,
  CheckCircle2,
  Layers,
  Scale,
  Building2,
  AlertTriangle,
  Database,
  Loader2,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import IndiaLocationSelector from '../components/IndiaLocationSelector';
import { api } from '../services/api';

interface DirectorySummary {
  states: number;
  unionTerritories: number;
  totalStatesAndUTs: number;
  districts: number;
  taluks: number;
  categories: number;
  catalogCrops: number;
  varieties: number;
  verifiedImages: number;
  placeholderImages: number;
  openProcurementRequests: number;
  activeMarketplaceListings: number;
}

interface CategoryItem {
  slug: string;
  name: string;
  domain: string;
  description: string;
  crop_count: number;
  variety_count: number;
}

interface CatalogCropItem {
  id: number;
  slug: string;
  name: string;
  category_slug: string;
  category_name: string;
  subcategory: string;
  record_kind: string;
  scientific_name: string;
  kannada_name: string;
  hindi_name: string;
  aliases: string[];
  default_unit: string;
  seasons: string;
  suitable_states: string[];
  image_url: string;
  image_status: string;
  varieties: string[];
  variety_count: number;
  completeness: {
    hasTaxonomy: boolean;
    hasMultilingual: boolean;
    hasVarieties: boolean;
    hasVerifiedImage: boolean;
    hasGuide: boolean;
    hasMarketPrice: boolean;
    scorePct: number;
  };
}

interface PriceComparison {
  commodity: string;
  mandiName: string;
  district: string;
  state: string;
  officialModalQuintal: number;
  officialPricePerKg: number;
  sellerAvgPricePerKg: number | null;
  buyerAvgOfferPerKg: number | null;
  spreadVsMandiPct: number | null;
  observationDate: string;
  source: string;
  freshnessLabel: string;
  isVerifiedLive: boolean;
}

interface LocationHubData {
  location: { state: string; district: string };
  isFallbackNearby: boolean;
  isMandiRegionalReference: boolean;
  listings: Array<{
    id: number;
    crop_name: string;
    category: string;
    price: number;
    price_unit: string;
    quantity: number;
    quantity_unit: string;
    district: string;
    state: string;
    farm_name: string;
    farmer_name: string;
    availability_status: string;
  }>;
  priceComparisons: PriceComparison[];
  procurementRequests: Array<{
    id: number;
    company_name: string;
    commodity: string;
    quantity: number;
    unit: string;
    delivery_district: string;
    delivery_state: string;
    target_min_price: number;
    target_max_price: number;
    verification_tier: string;
  }>;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const RECORD_KIND_LABELS: Record<string, string> = {
  biological_crop: 'Biological Crop',
  planting_material: 'Seeds & Nursery',
  agroforestry_product: 'Agroforestry',
  processed_commodity: 'Processed Commodity',
};

export default function AllIndiaDirectoryPage() {
  const [summary, setSummary] = useState<DirectorySummary | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [crops, setCrops] = useState<CatalogCropItem[]>([]);
  const [totalCrops, setTotalCrops] = useState(0);
  const [loadingCrops, setLoadingCrops] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedKind, setSelectedKind] = useState('all');
  const [selectedLetter, setSelectedLetter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [pageOffset, setPageOffset] = useState(0);

  const [hubState, setHubState] = useState('Karnataka');
  const [hubDistrict, setHubDistrict] = useState('Mysuru');
  const [hubData, setHubData] = useState<LocationHubData | null>(null);
  const [loadingHub, setLoadingHub] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get<DirectorySummary>('/directory/summary'),
      api.get<{ categories: CategoryItem[] }>('/directory/categories'),
    ])
      .then(([sum, cats]) => {
        setSummary(sum.data);
        setCategories(cats.data.categories || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingCrops(true);
    const params = new URLSearchParams();
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    if (selectedKind !== 'all') params.set('record_kind', selectedKind);
    if (selectedLetter) params.set('letter', selectedLetter);
    if (searchTerm.trim()) params.set('q', searchTerm.trim());
    params.set('limit', '36');
    params.set('offset', String(pageOffset));

    api
      .get<{ total: number; crops: CatalogCropItem[] }>(`/directory/crops?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setCrops(res.data.crops || []);
        setTotalCrops(res.data.total || 0);
      })
      .catch(() => {
        if (active) setCrops([]);
      })
      .finally(() => {
        if (active) setLoadingCrops(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCategory, selectedKind, selectedLetter, searchTerm, pageOffset]);

  useEffect(() => {
    let active = true;
    setLoadingHub(true);
    const params = new URLSearchParams();
    if (hubState) params.set('state', hubState);
    if (hubDistrict) params.set('district', hubDistrict);

    api
      .get<LocationHubData>(`/directory/location-hub?${params.toString()}`)
      .then((res) => {
        if (active) setHubData(res.data);
      })
      .catch(() => {
        if (active) setHubData(null);
      })
      .finally(() => {
        if (active) setLoadingHub(false);
      });

    return () => {
      active = false;
    };
  }, [hubState, hubDistrict]);

  const exportUrl = (format: 'csv' | 'excel') => {
    const params = new URLSearchParams({ format });
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    return `/api/directory/export?${params.toString()}`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#07130F] text-[#F3F8F4]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Hero Header */}
        <section className="rounded-3xl bg-gradient-to-br from-[#10251C] via-[#0B1D16] to-[#07130F] border border-[#254434] p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#19C37D]">
                <Database className="w-3.5 h-3.5" />
                <span>All-India LGD Geography &amp; 19-Category Crop Taxonomy</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F3F8F4]">
                India Crop Intelligence &amp; Location Directory
              </h1>
              <p className="text-sm sm:text-base text-[#A6B8AC] leading-relaxed">
                Explore normalized biological crops, varieties, planting materials, agroforestry, and processed
                commodities across all {summary?.states ?? 28} States and {summary?.unionTerritories ?? 8} Union
                Territories — backed by official LGD codes and transparent market provenance.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={exportUrl('csv')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#142D22] border border-[#254434] text-xs font-semibold text-[#F3F8F4] hover:border-[#19C37D] transition-colors"
              >
                <Download className="w-4 h-4 text-[#19C37D]" />
                Export CSV
              </a>
              <a
                href={exportUrl('excel')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#19C37D] text-[#07130F] text-xs font-display font-bold hover:bg-[#6EE7B7] transition-colors"
              >
                <Download className="w-4 h-4" />
                Export Excel
              </a>
            </div>
          </div>

          {summary && (
            <div className="mt-6 pt-6 border-t border-[#254434] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {[
                { label: 'States & UTs', value: `${summary.states} + ${summary.unionTerritories}` },
                { label: 'LGD Districts', value: summary.districts.toLocaleString('en-IN') },
                { label: 'Master Categories', value: String(summary.categories) },
                { label: 'Catalog Crops', value: summary.catalogCrops.toLocaleString('en-IN') },
                { label: 'Mapped Varieties', value: summary.varieties.toLocaleString('en-IN') },
                { label: 'Open B2B Requests', value: String(summary.openProcurementRequests) },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl bg-[#0B1D16] border border-[#254434] px-4 py-3"
                >
                  <p className="text-[11px] uppercase tracking-wider text-[#A6B8AC]">{stat.label}</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#F3F8F4] tabular-nums">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Location-Wise Marketplace & Price Comparison Hub */}
        <section className="rounded-3xl bg-[#10251C] border border-[#254434] p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#F3F8F4] flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#19C37D]" />
                State &amp; District Marketplace Intelligence Hub
              </h2>
              <p className="text-xs text-[#A6B8AC] mt-1">
                Dependent LGD selector loads districts lazily per state and compares official mandi rates (1 quintal = 100 kg) against direct seller asking prices and buyer offers.
              </p>
            </div>
            <Link
              to="/procurement"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8B44F] hover:underline"
            >
              <Building2 className="w-4 h-4" />
              Open Company Procurement Network
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <IndiaLocationSelector
            state={hubState}
            district={hubDistrict}
            onStateChange={setHubState}
            onDistrictChange={setHubDistrict}
            showAllOption
          />

          {loadingHub ? (
            <div className="py-8 flex items-center justify-center gap-2 text-sm text-[#A6B8AC]">
              <Loader2 className="w-4 h-4 animate-spin text-[#19C37D]" />
              Loading regional market &amp; seller intelligence…
            </div>
          ) : hubData ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Price Comparison Table */}
              <div className="lg:col-span-7 rounded-2xl bg-[#0B1D16] border border-[#254434] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="font-display text-sm font-bold text-[#F3F8F4] flex items-center gap-2">
                    <Scale className="w-4 h-4 text-[#E8B44F]" />
                    Official Mandi vs Direct Seller Price Comparison
                  </h3>
                  {hubData.isMandiRegionalReference && (
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#E8B44F]/15 text-[#E8B44F] border border-[#E8B44F]/30">
                      Showing nearest tracked APMC reference
                    </span>
                  )}
                </div>

                {hubData.priceComparisons.length === 0 ? (
                  <p className="text-xs text-[#A6B8AC] py-4">
                    No verified mandi price observations available for this selection.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#254434] text-[#A6B8AC] uppercase tracking-wider text-[10px]">
                          <th className="py-2 pr-3">Commodity / Mandi</th>
                          <th className="py-2 px-2 text-right">Mandi ₹/Qtl</th>
                          <th className="py-2 px-2 text-right">Mandi ₹/kg</th>
                          <th className="py-2 px-2 text-right">Seller Avg ₹/kg</th>
                          <th className="py-2 pl-2 text-right">Source &amp; Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#254434]/60">
                        {hubData.priceComparisons.slice(0, 8).map((row) => (
                          <tr key={`${row.commodity}-${row.mandiName}`} className="hover:bg-[#142D22]/40">
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold text-[#F3F8F4]">{row.commodity}</p>
                              <p className="text-[11px] text-[#A6B8AC]">
                                {row.mandiName} · {row.district}
                              </p>
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#F3F8F4]">
                              ₹{row.officialModalQuintal.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#19C37D] font-semibold">
                              ₹{row.officialPricePerKg.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                              {row.sellerAvgPricePerKg !== null ? (
                                <span className="text-[#E8B44F]">₹{row.sellerAvgPricePerKg.toFixed(2)}</span>
                              ) : (
                                <span className="text-[#A6B8AC]/60">—</span>
                              )}
                            </td>
                            <td className="py-2.5 pl-2 text-right">
                              <span className="block text-[11px] text-[#F3F8F4]">{row.observationDate}</span>
                              <span
                                className={`text-[10px] ${
                                  row.isVerifiedLive ? 'text-[#19C37D]' : 'text-[#E8B44F]'
                                }`}
                              >
                                {row.isVerifiedLive ? 'Live AGMARKNET' : row.freshnessLabel.replace(/_/g, ' ')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Local Farmers & Open B2B Requests */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl bg-[#0B1D16] border border-[#254434] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-[#F3F8F4]">
                      Local Farmer Listings ({hubData.listings.length})
                    </h3>
                    {hubData.isFallbackNearby && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#142D22] text-[#E8B44F] border border-[#254434]">
                        Nearby region listings
                      </span>
                    )}
                  </div>
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {hubData.listings.slice(0, 5).map((item) => (
                      <Link
                        key={item.id}
                        to={`/crops/${item.id}`}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#10251C] border border-[#254434] hover:border-[#19C37D] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F3F8F4] truncate">{item.crop_name}</p>
                          <p className="text-[11px] text-[#A6B8AC] truncate">
                            {item.farm_name || item.farmer_name} · {item.district}, {item.state}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-mono font-bold text-[#19C37D]">
                            ₹{item.price}/{item.price_unit}
                          </p>
                          <p className="text-[10px] text-[#A6B8AC]">
                            {item.quantity} {item.quantity_unit}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#0B1D16] border border-[#254434] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-[#F3F8F4]">
                      Active Company Procurement ({hubData.procurementRequests.length})
                    </h3>
                    <Link to="/procurement" className="text-[11px] text-[#19C37D] hover:underline">
                      View all
                    </Link>
                  </div>
                  {hubData.procurementRequests.length === 0 ? (
                    <p className="text-xs text-[#A6B8AC]">
                      No open procurement requests in {hubState || 'selected region'} yet.{' '}
                      <Link to="/procurement" className="text-[#19C37D] underline">
                        Post a requirement
                      </Link>
                      .
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {hubData.procurementRequests.slice(0, 3).map((pr) => (
                        <Link
                          key={pr.id}
                          to="/procurement"
                          className="block p-2.5 rounded-xl bg-[#10251C] border border-[#254434] hover:border-[#E8B44F] transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#F3F8F4] truncate">
                              {pr.commodity} · {pr.quantity} {pr.unit}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#142D22] text-[#E8B44F]">
                              {pr.delivery_district}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#A6B8AC] mt-0.5">{pr.company_name}</p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </section>

        {/* 19-Category Crop Explorer */}
        <section className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F3F8F4] flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#19C37D]" />
                19-Category All-India Crop Explorer
              </h2>
              <p className="text-xs text-[#A6B8AC] mt-1">
                Search by English, Kannada, Hindi, scientific name, local alias, or variety. Strict verified-image policy: unrelated stock photos are never substituted.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-72">
                <Search className="w-4 h-4 text-[#A6B8AC] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setPageOffset(0);
                  }}
                  placeholder="Search crop, ಕನ್ನಡ, हिन्दी, scientific..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#10251C] border border-[#254434] text-sm text-[#F3F8F4] placeholder:text-[#A6B8AC]/60 focus:outline-none focus:border-[#19C37D]"
                />
              </div>

              <select
                value={selectedKind}
                onChange={(e) => {
                  setSelectedKind(e.target.value);
                  setPageOffset(0);
                }}
                aria-label="Filter by record kind"
                className="px-3.5 py-2.5 rounded-xl bg-[#10251C] border border-[#254434] text-xs font-medium text-[#F3F8F4] focus:outline-none focus:border-[#19C37D]"
              >
                <option value="all">All Record Types</option>
                <option value="biological_crop">Biological Crops</option>
                <option value="planting_material">Seeds &amp; Nursery</option>
                <option value="agroforestry_product">Agroforestry</option>
                <option value="processed_commodity">Processed Commodities</option>
              </select>
            </div>
          </div>

          {/* 19 Category Filter Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setPageOffset(0);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#19C37D] text-[#07130F] border-[#19C37D]'
                  : 'bg-[#10251C] text-[#A6B8AC] border-[#254434] hover:border-[#19C37D]/60 hover:text-[#F3F8F4]'
              }`}
            >
              All 19 Categories ({summary?.catalogCrops ?? totalCrops})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.slug);
                  setPageOffset(0);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                  selectedCategory === cat.slug
                    ? 'bg-[#19C37D] text-[#07130F] border-[#19C37D]'
                    : 'bg-[#10251C] text-[#A6B8AC] border-[#254434] hover:border-[#19C37D]/60 hover:text-[#F3F8F4]'
                }`}
              >
                {cat.name} ({cat.crop_count})
              </button>
            ))}
          </div>

          {/* A-Z Quick Filter */}
          <div className="flex items-center gap-1 flex-wrap bg-[#0B1D16] border border-[#254434] rounded-2xl p-2">
            <button
              type="button"
              onClick={() => {
                setSelectedLetter('');
                setPageOffset(0);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                selectedLetter === ''
                  ? 'bg-[#19C37D] text-[#07130F]'
                  : 'text-[#A6B8AC] hover:bg-[#142D22] hover:text-[#F3F8F4]'
              }`}
            >
              ALL
            </button>
            {ALPHABET.map((letter) => (
              <button
                key={letter}
                type="button"
                onClick={() => {
                  setSelectedLetter(letter === selectedLetter ? '' : letter);
                  setPageOffset(0);
                }}
                className={`w-7 h-7 rounded-lg text-[11px] font-mono font-semibold transition-colors ${
                  selectedLetter === letter
                    ? 'bg-[#19C37D] text-[#07130F]'
                    : 'text-[#A6B8AC] hover:bg-[#142D22] hover:text-[#F3F8F4]'
                }`}
              >
                {letter}
              </button>
            ))}
          </div>

          {/* Crop Grid */}
          {loadingCrops ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-60 rounded-2xl bg-[#10251C] border border-[#254434] animate-pulse"
                />
              ))}
            </div>
          ) : crops.length === 0 ? (
            <div className="rounded-2xl bg-[#10251C] border border-[#254434] p-10 text-center space-y-2">
              <AlertTriangle className="w-8 h-8 text-[#E8B44F] mx-auto" />
              <p className="font-display font-semibold text-[#F3F8F4]">No matching crops found</p>
              <p className="text-xs text-[#A6B8AC]">
                Try clearing the alphabet filter, switching categories, or searching with an alias.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {crops.map((crop) => (
                  <Link
                    key={crop.id}
                    to={`/crop-guide/${crop.slug}`}
                    className="group rounded-2xl bg-[#10251C] border border-[#254434] hover:border-[#19C37D] transition-all overflow-hidden flex flex-col shadow-lg"
                  >
                    {/* Strict Verified Image or Botanical Placeholder */}
                    <div className="relative h-36 bg-[#0B1D16] border-b border-[#254434] overflow-hidden flex items-center justify-center">
                      {crop.image_status === 'verified_image' && crop.image_url ? (
                        <img
                          src={crop.image_url}
                          alt={crop.name}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="text-center px-4 space-y-1.5">
                          <div className="w-10 h-10 mx-auto rounded-xl bg-[#142D22] border border-[#254434] flex items-center justify-center text-[#19C37D]">
                            <Sprout className="w-5 h-5" />
                          </div>
                          <p className="text-[11px] font-mono text-[#A6B8AC]">
                            Crop-specific placeholder · {crop.name}
                          </p>
                        </div>
                      )}
                      <span
                        className={`absolute top-2.5 right-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                          crop.image_status === 'verified_image'
                            ? 'bg-[#07130F]/85 text-[#19C37D] border-[#19C37D]/40'
                            : 'bg-[#07130F]/85 text-[#E8B44F] border-[#E8B44F]/40'
                        }`}
                      >
                        {crop.image_status === 'verified_image' ? 'Verified Photo' : 'Awaiting Verified Photo'}
                      </span>
                      <span className="absolute top-2.5 left-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#07130F]/85 text-[#F3F8F4] border border-[#254434]">
                        {RECORD_KIND_LABELS[crop.record_kind] || crop.record_kind}
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-[#F3F8F4] group-hover:text-[#19C37D] transition-colors">
                            {crop.name}
                          </h3>
                          <ArrowUpRight className="w-4 h-4 text-[#A6B8AC] group-hover:text-[#19C37D] shrink-0" />
                        </div>
                        {crop.scientific_name && (
                          <p className="text-[11px] italic text-[#A6B8AC]">{crop.scientific_name}</p>
                        )}
                        {(crop.kannada_name || crop.hindi_name) && (
                          <p className="text-xs text-[#6EE7B7] mt-1">
                            {[crop.kannada_name, crop.hindi_name].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        <p className="text-[11px] text-[#A6B8AC] mt-1.5">
                          {crop.category_name}
                          {crop.subcategory ? ` · ${crop.subcategory}` : ''}
                        </p>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-[#254434]/70">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#A6B8AC]">{crop.seasons}</span>
                          <span className="text-[#E8B44F] font-semibold">
                            {crop.variety_count} {crop.variety_count === 1 ? 'variety' : 'varieties'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-[#A6B8AC]">
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-[#19C37D]" />
                            Profile completeness: {crop.completeness.scorePct}%
                          </span>
                          <span>{crop.completeness.hasMarketPrice ? 'Mandi Linked' : 'Guide Record'}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between pt-3">
                <p className="text-xs text-[#A6B8AC]">
                  Showing {pageOffset + 1}–{Math.min(pageOffset + crops.length, totalCrops)} of {totalCrops} crops
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pageOffset === 0}
                    onClick={() => setPageOffset(Math.max(0, pageOffset - 36))}
                    className="px-3.5 py-2 rounded-xl bg-[#10251C] border border-[#254434] text-xs font-semibold text-[#F3F8F4] disabled:opacity-40 hover:border-[#19C37D]"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pageOffset + 36 >= totalCrops}
                    onClick={() => setPageOffset(pageOffset + 36)}
                    className="px-3.5 py-2 rounded-xl bg-[#10251C] border border-[#254434] text-xs font-semibold text-[#F3F8F4] disabled:opacity-40 hover:border-[#19C37D]"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
