import { Link } from 'react-router-dom';
import { SUPPORTED_LANGUAGES, useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { language, setLanguage } = useLanguage();

  return (
    <footer className="bg-[#05110C] text-white border-t border-emerald-500/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-emerald-500/15">
          <div className="md:col-span-5 space-y-3">
            <p className="font-display text-xl font-bold tracking-tight">
              KRISHI SENSE <span className="text-cyan-300">AI</span>
            </p>
            <p className="text-sm text-emerald-100/75 max-w-md leading-relaxed">
              Intelligence That Grows With Every Farmer. Combining Karnataka APMC market analytics,
              probabilistic price forecasting, net-return mandi optimization, live weather risk
              advisories, and direct farmer-to-buyer commerce.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                    language === lang.code
                      ? 'bg-emerald-500 text-[#071A13]'
                      : 'bg-[#0B241B] text-emerald-100/80 border border-emerald-500/20 hover:border-emerald-400/50'
                  }`}
                >
                  {lang.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">Intelligence</p>
            <ul className="space-y-2 text-sm text-emerald-100/75">
              <li>
                <Link to="/intelligence" className="hover:text-white transition-colors">
                  Market Brain & Forecasts
                </Link>
              </li>
              <li>
                <Link to="/optimizer" className="hover:text-white transition-colors">
                  Smart Mandi Optimizer
                </Link>
              </li>
              <li>
                <Link to="/digital-twin" className="hover:text-white transition-colors">
                  Maps & 3D Digital Twin
                </Link>
              </li>
              <li>
                <Link to="/krishi-ai" className="hover:text-white transition-colors">
                  KRISHI AI Copilot
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">Marketplace</p>
            <ul className="space-y-2 text-sm text-emerald-100/75">
              <li>
                <Link to="/marketplace" className="hover:text-white transition-colors">
                  Direct Farm Listings
                </Link>
              </li>
              <li>
                <Link to="/register?role=farmer" className="hover:text-white transition-colors">
                  Join as a Farmer
                </Link>
              </li>
              <li>
                <Link to="/register?role=consumer" className="hover:text-white transition-colors">
                  Buyer Registration
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About & Data Trust
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact Desk
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-white transition-colors">
                  Admin Governance
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              Mysuru Launch Hub
            </p>
            <p className="text-sm text-emerald-100/75 leading-relaxed">
              Bandipalya APMC & Cauvery Basin Network
              <br />
              Mysuru, Karnataka · Expanding Across India
              <br />
              Mon – Sat, 5:30 AM – 7:00 PM IST
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-emerald-100/55">
          <p>© {new Date().getFullYear()} KRISHI SENSE AI · Upgraded Local Farmer Market System.</p>
          <p>Decision-Support Estimates Only · Transparent Source Provenance</p>
        </div>
      </div>
    </footer>
  );
}
