import { Link } from 'react-router-dom';
import { Check, ArrowRight } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import CropImage from '../components/CropImage';

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F4] text-[#17251D]">
      <Navbar />

      <section className="bg-[#123B2A] text-white border-b border-[#075B42]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <p className="text-xs font-medium text-[#D5A84B]">Platform Overview</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold mt-2 tracking-tight max-w-2xl [text-wrap:balance]">
            Empowering Farmers. Connecting Markets. Delivering Freshness.
          </h1>
          <p className="text-sm sm:text-base text-[#E8F0E8]/85 mt-3 max-w-2xl leading-relaxed">
            The Local Farmer Market Information System bridges regional growers and everyday
            buyers through real-time crop availability, transparent pricing, and direct enquiries.
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#17251D]">Our Vision & Mission</h2>
              <p className="text-sm sm:text-base text-[#66756B] mt-3 leading-relaxed">
                Agricultural producers routinely lose margin and market visibility across opaque
                multi-tier broker chains, while local households and kitchens struggle to verify
                harvest freshness and true origin.
              </p>
              <p className="text-sm sm:text-base text-[#66756B] mt-3 leading-relaxed">
                Our mission is to provide every farmer—from smallholder vegetable plots to grain
                collectives—with a clean, reliable digital storefront where harvest quantities,
                quality grades, and fair prices are published openly.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="bg-white rounded-xl border border-[#E3EAE3] p-5">
                <h3 className="font-display text-base font-semibold text-[#123B2A]">Vision</h3>
                <p className="text-xs sm:text-sm text-[#66756B] mt-1.5 leading-relaxed">
                  Transparent regional agricultural markets where growers earn fair farm-gate value
                  and buyers access verifiable local harvests.
                </p>
              </div>
              <div className="bg-white rounded-xl border border-[#E3EAE3] p-5">
                <h3 className="font-display text-base font-semibold text-[#123B2A]">Mission</h3>
                <p className="text-xs sm:text-sm text-[#66756B] mt-1.5 leading-relaxed">
                  Equip farmers and consumers with accessible crop discovery, district-level price
                  clarity, and direct communication tools.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E3EAE3] bg-white">
              <CropImage
                src="/src/assets/images/farmer_portrait_harvest_1795954539551.jpg"
                alt="Local farmer holding fresh harvested produce crate"
                title="Regional Farmer Network"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-[#E3EAE3]">
          <div className="bg-white rounded-xl border border-[#E3EAE3] p-8 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#17251D]">Core Objectives</h2>
            <ul className="space-y-3 text-sm text-[#66756B]">
              {[
                'Provide farmers with instant digital tools to publish and update crop inventory',
                'Enable location-based crop discovery across villages, districts, and states',
                'Standardize transparent crop pricing per kg or quintal with quality grading',
                'Facilitate direct farmer-to-consumer quantity enquiries with status tracking',
                'Maintain platform integrity through administrative moderation and verification',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[#17251D]">
                  <Check className="w-4 h-4 text-[#075B42] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-xl border border-[#E3EAE3] p-8 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#17251D]">Future Scope</h2>
            <ul className="space-y-3 text-sm text-[#66756B]">
              {[
                'Regional cooperative aggregation for shared cold-chain transport scheduling',
                'Seasonal harvest forecasting calendars and district crop yield advisories',
                'Multilingual interface support across regional agricultural belts',
                'Verified digital quality certificates and soil-practice badges',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[#17251D]">
                  <Check className="w-4 h-4 text-[#075B42] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="pt-3">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#075B42] hover:text-[#123B2A]"
              >
                <span>Explore Live Crops</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
