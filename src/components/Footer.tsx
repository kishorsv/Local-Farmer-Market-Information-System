import { Link } from 'react-router-dom';
import { Sprout, ArrowUpRight } from 'lucide-react';
import { SUPPORTED_LANGUAGES, useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { language, setLanguage } = useLanguage();

  return (
    <footer className="bg-[#05120D] text-[#F4F8F5] border-t border-[#8CE6B4]/14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#8CE6B4]/12">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#F4F8F5]"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#42D392]/15 border border-[#42D392]/35 text-[#42D392]">
                <Sprout className="w-4 h-4" />
              </span>
              <span>
                KRISHI SENSE <span className="text-[#42D392]">AI</span>
              </span>
            </Link>

            <p className="font-display text-sm font-medium text-[#D7B878] tracking-wide">
              Grow Smarter. Harvest Better.
            </p>

            <p className="text-sm text-[#B6C8BD] max-w-md leading-relaxed">
              An agricultural intelligence ecosystem uniting Karnataka APMC market analytics,
              transparent price forecasting, net-return mandi optimization, live weather advisories,
              multilingual AI guidance, and direct farm-to-buyer commerce.
            </p>

            <div className="pt-2 flex flex-wrap gap-2">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    language === lang.code
                      ? 'bg-[#42D392] text-[#071A13] font-semibold'
                      : 'bg-[#0B2118] text-[#B6C8BD] border border-[#8CE6B4]/16 hover:border-[#42D392]/45 hover:text-[#F4F8F5]'
                  }`}
                >
                  {lang.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Intelligence Links */}
          <div className="md:col-span-2 space-y-3.5">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#8CE6B4]">
              Intelligence
            </p>
            <ul className="space-y-2.5 text-sm text-[#B6C8BD]">
              <li>
                <Link to="/intelligence" className="hover:text-[#F4F8F5] transition-colors">
                  Market Insights
                </Link>
              </li>
              <li>
                <Link
                  to="/intelligence?tab=forecast"
                  className="hover:text-[#F4F8F5] transition-colors"
                >
                  AI Price Forecasting
                </Link>
              </li>
              <li>
                <Link to="/optimizer" className="hover:text-[#F4F8F5] transition-colors">
                  Smart Mandi Optimizer
                </Link>
              </li>
              <li>
                <Link
                  to="/intelligence?tab=weather"
                  className="hover:text-[#F4F8F5] transition-colors"
                >
                  Weather Intelligence
                </Link>
              </li>
              <li>
                <Link to="/digital-twin" className="hover:text-[#F4F8F5] transition-colors">
                  Maps & 3D Digital Twin
                </Link>
              </li>
              <li>
                <Link to="/krishi-ai" className="hover:text-[#F4F8F5] transition-colors">
                  KRISHI AI Assistant
                </Link>
              </li>
            </ul>
          </div>

          {/* Ecosystem Links */}
          <div className="md:col-span-2 space-y-3.5">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#8CE6B4]">
              Marketplace
            </p>
            <ul className="space-y-2.5 text-sm text-[#B6C8BD]">
              <li>
                <Link to="/marketplace" className="hover:text-[#F4F8F5] transition-colors">
                  Direct Farm Listings
                </Link>
              </li>
              <li>
                <Link
                  to="/register?role=farmer"
                  className="hover:text-[#F4F8F5] transition-colors"
                >
                  Join as a Farmer
                </Link>
              </li>
              <li>
                <Link
                  to="/register?role=consumer"
                  className="hover:text-[#F4F8F5] transition-colors"
                >
                  Buyer Registration
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#F4F8F5] transition-colors">
                  About & Data Trust
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#F4F8F5] transition-colors">
                  Contact Desk
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#F4F8F5] transition-colors">
                  Admin Governance
                </Link>
              </li>
            </ul>
          </div>

          {/* Launch Hub Info */}
          <div className="md:col-span-3 space-y-3.5">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#8CE6B4]">
              Mysuru Launch Hub
            </p>
            <p className="text-sm text-[#B6C8BD] leading-relaxed">
              Bandipalya APMC & Cauvery Basin Network
              <br />
              Mysuru, Karnataka · Expanding Across India
              <br />
              Mon – Sat, 5:30 AM – 7:00 PM IST
            </p>
            <Link
              to="/optimizer"
              className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-[#42D392] hover:text-[#8CE6B4] transition-colors pt-1"
            >
              <span>Calculate Net Return Now</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#B6C8BD]/65">
          <p>© {new Date().getFullYear()} KRISHI SENSE AI · Agricultural Intelligence Platform.</p>
          <p>Transparent Source Provenance · Decision-Support Estimates Only</p>
        </div>
      </div>
    </footer>
  );
}
