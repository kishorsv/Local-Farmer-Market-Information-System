import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw, Sprout, ChevronLeft, ChevronRight } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import CropCard from '../components/CropCard';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Crop, PaginationMeta } from '../types';

export default function MarketplacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { recordSearchTerm } = useAuth();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [district, setDistrict] = useState(searchParams.get('district') || 'All');
  const [stateFilter, setStateFilter] = useState(searchParams.get('state') || 'All');
  const [availability, setAvailability] = useState(searchParams.get('availability') || 'all');
  const [minPrice, setMinPrice] = useState(searchParams.get('min_price') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'latest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  const [crops, setCrops] = useState<Crop[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 9,
    totalPages: 1,
  });
  const [categories, setCategories] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCrops = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{
        crops: Crop[];
        pagination: PaginationMeta;
        filters: { categories: string[]; districts: string[]; states: string[] };
      }>('/crops', {
        params: {
          search: search.trim() || undefined,
          category: category !== 'All' ? category : undefined,
          district: district !== 'All' ? district : undefined,
          state: stateFilter !== 'All' ? stateFilter : undefined,
          availability: availability !== 'all' ? availability : undefined,
          min_price: minPrice || undefined,
          max_price: maxPrice || undefined,
          sort,
          page,
          limit: 9,
        },
      });
      setCrops(res.data.crops);
      setPagination(res.data.pagination);
      setCategories(res.data.filters.categories);
      setDistricts(res.data.filters.districts);
      setStates(res.data.filters.states);
    } catch {
      setCrops([]);
    } finally {
      setLoading(false);
    }
  }, [search, category, district, stateFilter, availability, minPrice, maxPrice, sort, page]);

  useEffect(() => {
    fetchCrops();
  }, [fetchCrops]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = search.trim();
    if (trimmed) {
      recordSearchTerm(trimmed);
      api
        .post('/analytics/search', {
          category: category !== 'All' ? category : undefined,
          search_term: trimmed,
          district,
        })
        .catch(() => {});
    }
    setPage(1);
    const next = new URLSearchParams();
    if (trimmed) next.set('search', trimmed);
    if (category !== 'All') next.set('category', category);
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setDistrict('All');
    setStateFilter('All');
    setAvailability('all');
    setMinPrice('');
    setMaxPrice('');
    setSort('latest');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F4] text-[#17251D]">
      <Navbar />

      <div className="bg-[#123B2A] text-white border-b border-[#075B42]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Crop Marketplace
          </h1>
          <p className="text-sm sm:text-base text-[#E8F0E8]/85 mt-2 max-w-2xl">
            Search live agricultural produce by crop name, category, district, or price per unit and
            connect directly with farmers.
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Search & Filter Toolbar */}
        <div className="bg-white rounded-xl border border-[#E3EAE3] p-5 space-y-5">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#66756B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search crops, varieties, districts, or farmers..."
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#E3EAE3] bg-[#FAF9F4] text-sm text-[#17251D] placeholder:text-[#66756B] focus:outline-none focus:border-[#075B42]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors whitespace-nowrap"
            >
              Search Crops
            </button>
          </form>

          {/* Interactive Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#66756B] mr-1 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Category:</span>
            </span>
            {['All', ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setPage(1);
                  if (cat !== 'All') {
                    api
                      .post('/analytics/search', {
                        category: cat,
                        search_term: search.trim(),
                        district,
                      })
                      .catch(() => {});
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-[#123B2A] text-white'
                    : 'bg-[#E8F0E8]/70 text-[#17251D] hover:bg-[#E8F0E8]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Secondary Filters Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-3 border-t border-[#E3EAE3]">
            <div>
              <label className="block text-xs text-[#66756B] mb-1">District</label>
              <select
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm text-[#17251D]"
              >
                <option value="All">All Districts</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#66756B] mb-1">State</label>
              <select
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm text-[#17251D]"
              >
                <option value="All">All States</option>
                {states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#66756B] mb-1">Availability</label>
              <select
                value={availability}
                onChange={(e) => {
                  setAvailability(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm text-[#17251D]"
              >
                <option value="all">All Statuses</option>
                <option value="available">Available</option>
                <option value="limited">Limited Stock</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#66756B] mb-1">Min Price (₹)</label>
              <input
                type="number"
                min="0"
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="0"
                className="w-full px-3 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm font-mono tabular-nums text-[#17251D]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#66756B] mb-1">Max Price (₹)</label>
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Any"
                className="w-full px-3 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm font-mono tabular-nums text-[#17251D]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#66756B] mb-1">Sort Listings</label>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm text-[#17251D]"
              >
                <option value="latest">Latest Harvest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Result Count & Reset */}
        <div className="flex items-center justify-between text-sm text-[#66756B]">
          <p className="font-mono tabular-nums">
            Showing {crops.length} of {pagination.total} crop listings
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#075B42] hover:text-[#123B2A]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-84 rounded-xl border border-[#E3EAE3] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : crops.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E3EAE3] py-16 px-6 text-center space-y-3">
            <Sprout className="w-10 h-10 text-[#075B42] mx-auto" />
            <h2 className="font-display text-lg font-semibold text-[#17251D]">
              No matching crop listings found
            </h2>
            <p className="text-sm text-[#66756B] max-w-md mx-auto">
              Try clearing location or price filters, or search with a broader crop keyword.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 px-4 py-2 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors"
            >
              Show All Crops
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {crops.map((crop) => (
              <CropCard key={crop.id} crop={crop} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm font-medium text-[#17251D] disabled:opacity-40 hover:bg-[#E8F0E8] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <span className="font-mono tabular-nums text-xs text-[#66756B]">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-[#E3EAE3] bg-white text-sm font-medium text-[#17251D] disabled:opacity-40 hover:bg-[#E8F0E8] transition-colors"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
