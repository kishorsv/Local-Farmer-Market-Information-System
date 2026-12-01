import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Sprout, Check } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import CropCard from '../components/CropCard';
import CropImage from '../components/CropImage';
import { api } from '../services/api';
import type { Crop, FarmerSummary, PlatformStats } from '../types';

const FEATURED_CATEGORIES = [
  {
    name: 'Vegetables',
    subtitle: 'Vine tomatoes, root crops, and daily farm harvest',
    image: '/src/assets/images/crop_heirloom_tomatoes_1795954537819.jpg',
  },
  {
    name: 'Grains & Pulses',
    subtitle: 'Aged basmati rice, Sharbati wheat, and heirloom pulses',
    image: '/src/assets/images/crop_basmati_grains_1795954538550.jpg',
  },
  {
    name: 'Leafy Greens',
    subtitle: 'Morning-cut spinach, Tuscan kale, and fresh herbs',
    image: '/src/assets/images/crop_fresh_greens_1795954538277.jpg',
  },
  {
    name: 'Fruits',
    subtitle: 'Orchard mangoes, coastal stone fruits, and seasonal produce',
    image: '/src/assets/images/crop_orchard_mangoes_1795954539327.jpg',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'Before joining Local Farmer Market, 30% of our heirloom tomato margin went to wholesale brokers. Today, local cooperatives message us directly every Monday and we lock in fair farm-gate rates before harvest.',
    name: 'Ramesh Kulkarni',
    role: 'Founder, Green Valley Natural Farms',
    location: 'Satara, Maharashtra',
  },
  {
    quote:
      'Sourcing traceable leafy greens used to require calling four distributors every morning. Now we check verified farmer stock, compare district prices, and confirm 25 kg kitchen deliveries in minutes.',
    name: 'Vikram Mehta',
    role: 'Procurement Lead, KitchenCo Collective',
    location: 'Bengaluru, Karnataka',
  },
];

export default function HomePage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [recentCrops, setRecentCrops] = useState<Crop[]>([]);
  const [farmers, setFarmers] = useState<FarmerSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadLanding() {
      try {
        const [statsRes, cropsRes, farmersRes] = await Promise.all([
          api.get<PlatformStats>('/stats'),
          api.get<{ crops: Crop[] }>('/crops', { params: { limit: 6, sort: 'latest' } }),
          api.get<{ farmers: FarmerSummary[] }>('/farmers'),
        ]);
        if (!active) return;
        setStats(statsRes.data);
        setRecentCrops(cropsRes.data.crops);
        setFarmers(farmersRes.data.farmers.slice(0, 4));
      } catch {
        // Silent fallback when initial load fails
      } finally {
        if (active) setLoading(false);
      }
    }
    loadLanding();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F4] text-[#17251D]">
      <Navbar />

      {/* Split-Screen Forest Green Hero */}
      <section className="bg-[#123B2A] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium tracking-wide text-[#D5A84B]">
                Direct Agricultural Market Transparency
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold leading-[1.12] tracking-tight [text-wrap:balance]">
                Fresh From Farms. Directly To You.
              </h1>
              <p className="text-base sm:text-lg text-[#E8F0E8]/90 leading-relaxed max-w-xl">
                Discover fresh agricultural products, explore transparent prices and connect directly
                with local farmers.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/marketplace"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#D5A84B] text-[#123B2A] font-semibold text-sm hover:bg-[#e0b861] transition-colors whitespace-nowrap"
                >
                  <span>Explore Marketplace</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/register?role=farmer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-white/30 text-white font-semibold text-sm hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <span>Join as a Farmer</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-white/15 h-72 sm:h-96 lg:h-full min-h-[340px] relative">
                <CropImage
                  src="/src/assets/images/hero_farm_harvest_1795954538392.jpg"
                  alt="Green agricultural crop fields at sunrise"
                  title="Local Farmer Market Network"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/35 to-transparent flex items-end p-6">
                  <p className="text-xs sm:text-sm text-white/95 font-medium">
                    Verified regional harvests · Real-time farm-gate pricing · Zero intermediary markup
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Platform Statistics Strip */}
      <section className="bg-white border-b border-[#E3EAE3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div className="space-y-1">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#123B2A]">
                {stats ? stats.totalFarmers : '—'}
              </p>
              <p className="text-sm text-[#66756B]">Registered Local Farmers</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#123B2A]">
                {stats ? stats.activeCrops : '—'}
              </p>
              <p className="text-sm text-[#66756B]">Active Crop Listings</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#123B2A]">
                {stats ? stats.districtsServed : '—'}
              </p>
              <p className="text-sm text-[#66756B]">Agricultural Districts</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#123B2A]">
                {stats ? stats.totalEnquiries : '—'}
              </p>
              <p className="text-sm text-[#66756B]">Direct Buyer Enquiries</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Crop Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#17251D] tracking-tight">
              Featured Crop Categories
            </h2>
            <p className="text-sm sm:text-base text-[#66756B] mt-1">
              Browse verified farm harvests sorted by agricultural category and season.
            </p>
          </div>
          <Link
            to="/marketplace"
            className="text-sm font-semibold text-[#075B42] hover:text-[#123B2A] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>All Categories</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {FEATURED_CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              to={`/marketplace?category=${encodeURIComponent(cat.name)}`}
              onClick={() => {
                api.post('/analytics/search', { category: cat.name }).catch(() => {});
              }}
              className="group bg-white rounded-xl border border-[#E3EAE3] overflow-hidden hover:shadow-md transition-all duration-150"
            >
              <div className="aspect-[4/3] bg-[#E8F0E8] overflow-hidden">
                <CropImage
                  src={cat.image}
                  alt={cat.name}
                  title={cat.name}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4">
                <h3 className="font-display text-base font-semibold text-[#17251D] group-hover:text-[#075B42] transition-colors">
                  {cat.name}
                </h3>
                <p className="text-xs text-[#66756B] mt-1 line-clamp-2">{cat.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Recently Listed Crops */}
      <section className="bg-white border-y border-[#E3EAE3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#17251D] tracking-tight">
                Recently Listed Harvests
              </h2>
              <p className="text-sm sm:text-base text-[#66756B] mt-1">
                Live inventory and transparent pricing published directly by regional growers.
              </p>
            </div>
            <Link
              to="/marketplace"
              className="text-sm font-semibold text-[#075B42] hover:text-[#123B2A] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>View Full Marketplace</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-80 rounded-xl border border-[#E3EAE3] bg-[#FAF9F4] animate-pulse"
                />
              ))}
            </div>
          ) : recentCrops.length === 0 ? (
            <div className="text-center py-12 border border-[#E3EAE3] rounded-xl bg-[#FAF9F4]">
              <Sprout className="w-8 h-8 text-[#075B42] mx-auto mb-2" />
              <p className="text-sm text-[#66756B]">No crop listings published yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recentCrops.map((crop) => (
                <CropCard key={crop.id} crop={crop} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How It Works & Role Benefits */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#17251D] tracking-tight">
            How Direct Farm Discovery Works
          </h2>
          <p className="text-sm sm:text-base text-[#66756B] mt-2">
            A streamlined three-step exchange connecting regional harvests to households,
            cooperatives, and commercial buyers without broker opacity.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-14 border-b border-[#E3EAE3]">
          <div className="space-y-2.5">
            <p className="font-mono text-sm font-medium text-[#075B42]">01. List Harvest Inventory</p>
            <h3 className="font-display text-lg font-semibold text-[#17251D]">
              Farmers Publish Live Availability
            </h3>
            <p className="text-sm text-[#66756B] leading-relaxed">
              Growers upload crop photography, harvest dates, quality grades, available stock, and
              their preferred price per kg or quintal.
            </p>
          </div>
          <div className="space-y-2.5">
            <p className="font-mono text-sm font-medium text-[#075B42]">02. Compare By District</p>
            <h3 className="font-display text-lg font-semibold text-[#17251D]">
              Consumers Filter Transparently
            </h3>
            <p className="text-sm text-[#66756B] leading-relaxed">
              Buyers search crops by category, district, price range, and real-time availability
              status to compare local options side by side.
            </p>
          </div>
          <div className="space-y-2.5">
            <p className="font-mono text-sm font-medium text-[#075B42]">03. Connect & Fulfill</p>
            <h3 className="font-display text-lg font-semibold text-[#17251D]">
              Direct Enquiries Without Intermediaries
            </h3>
            <p className="text-sm text-[#66756B] leading-relaxed">
              Consumers submit quantity enquiries directly to the farmer, who responds with pickup
              or dispatch details and tracks resolution.
            </p>
          </div>
        </div>

        {/* Benefits for Farmers & Consumers */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 pt-14">
          <div className="bg-white rounded-xl border border-[#E3EAE3] p-8 space-y-5">
            <h3 className="font-display text-xl font-bold text-[#123B2A]">
              Benefits for Local Farmers
            </h3>
            <ul className="space-y-3 text-sm text-[#17251D]">
              {[
                'Set transparent farm-gate prices per kg or quintal with zero broker commission',
                'Update available crop stock and harvest dates in seconds from any device',
                'Manage all consumer quantity enquiries in one organized farmer inbox',
                'Build direct repeat relationships with neighborhood buyers and kitchens',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Check className="w-4 h-4 text-[#075B42] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <Link
                to="/register?role=farmer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#075B42] hover:text-[#123B2A]"
              >
                <span>Create Farmer Account</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E3EAE3] p-8 space-y-5">
            <h3 className="font-display text-xl font-bold text-[#123B2A]">
              Benefits for Consumers & Buyers
            </h3>
            <ul className="space-y-3 text-sm text-[#17251D]">
              {[
                'Verify exact harvest dates, quality grades, and grower locations before buying',
                'Compare transparent farmer-listed rates across nearby agricultural districts',
                'Contact growers directly with custom quantity requests and delivery notes',
                'Track enquiry responses and farmer confirmations in your personal dashboard',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Check className="w-4 h-4 text-[#075B42] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <Link
                to="/register?role=consumer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#075B42] hover:text-[#123B2A]"
              >
                <span>Register as Consumer</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Farmers & Testimonials */}
      <section className="bg-[#E8F0E8]/60 border-t border-[#E3EAE3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-14">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#17251D] tracking-tight">
              Featured Regional Growers
            </h2>
            <p className="text-sm sm:text-base text-[#66756B] mt-1 mb-8">
              Verified producers actively listing fresh seasonal inventory on the exchange.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {farmers.map((farmer) => (
                <div
                  key={farmer.id}
                  className="bg-white rounded-xl border border-[#E3EAE3] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-[#E8F0E8] shrink-0 border border-[#E3EAE3]">
                      <CropImage
                        src={farmer.avatar_url || '/src/assets/images/farmer_portrait_harvest_1795954539551.jpg'}
                        alt={farmer.full_name}
                        title={farmer.full_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-[#17251D] truncate">
                        {farmer.full_name}
                      </p>
                      <p className="text-xs text-[#66756B] truncate">
                        {farmer.farm_name || 'Independent Grower'}
                      </p>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[#E3EAE3] flex items-center justify-between text-xs text-[#66756B]">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {farmer.district}, {farmer.state}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums font-medium text-[#075B42] shrink-0">
                      {farmer.crop_count} crops
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {TESTIMONIALS.map((item) => (
              <blockquote
                key={item.name}
                className="bg-white rounded-xl border border-[#E3EAE3] p-8 flex flex-col justify-between gap-6"
              >
                <p className="text-sm sm:text-base text-[#17251D] leading-relaxed">
                  "{item.quote}"
                </p>
                <footer className="pt-4 border-t border-[#E3EAE3]">
                  <p className="font-display text-sm font-semibold text-[#17251D]">{item.name}</p>
                  <p className="text-xs text-[#66756B] mt-0.5">
                    {item.role} · {item.location}
                  </p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="bg-[#FAF9F4] border-t border-[#E3EAE3]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-5">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#17251D] [text-wrap:balance]">
            Ready to Connect Directly With Local Agriculture?
          </h2>
          <p className="text-sm sm:text-base text-[#66756B] max-w-2xl mx-auto">
            Browse verified crop prices right now or register your farm to publish fresh harvest
            listings to regional buyers.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              to="/marketplace"
              className="px-6 py-3 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors"
            >
              Browse Marketplace
            </Link>
            <Link
              to="/register"
              className="px-6 py-3 rounded-lg border border-[#E3EAE3] bg-white text-[#17251D] text-sm font-semibold hover:bg-[#E8F0E8] transition-colors"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
