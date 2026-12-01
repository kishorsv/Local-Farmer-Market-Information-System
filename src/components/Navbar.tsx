import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function Navbar() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: t.navIntelligence, to: '/intelligence' },
    { label: t.navOptimizer, to: '/optimizer' },
    { label: t.navTwin, to: '/digital-twin' },
    { label: t.navMarketplace, to: '/marketplace' },
    { label: t.navCopilot, to: '/krishi-ai' },
  ];

  const primaryAction = user
    ? {
        label:
          user.role === 'farmer'
            ? t.farmerPortal
            : user.role === 'admin'
            ? t.adminConsole
            : t.myDashboard,
        to:
          user.role === 'farmer'
            ? '/farmer'
            : user.role === 'admin'
            ? '/admin'
            : '/consumer',
      }
    : {
        label: t.signIn,
        to: '/login',
      };

  const handleNavClick = (to: string) => {
    setMobileOpen(false);
    navigate(to);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#071A13]/95 backdrop-blur-md border-b border-emerald-500/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-400 rounded"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
            <Sprout className="w-4 h-4" />
          </span>
          <span>
            KRISHI SENSE <span className="text-cyan-300">AI</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-emerald-100/75">
          {navLinks.map((item) => {
            const isActive = location.pathname.startsWith(item.to);
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => handleNavClick(item.to)}
                className={`whitespace-nowrap shrink-0 py-1.5 transition-colors border-b-2 ${
                  isActive
                    ? 'text-white border-emerald-400'
                    : 'border-transparent hover:text-white hover:border-emerald-500/40'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to={primaryAction.to}
            className="hidden md:inline-flex items-center justify-center px-4 py-2 rounded-lg bg-emerald-500 text-[#071A13] text-sm font-semibold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            {primaryAction.label}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-emerald-500/30 text-white bg-[#0B241B]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-emerald-500/20 bg-[#071A13] px-4 py-4 space-y-1.5">
          {navLinks.map((item) => (
            <button
              key={item.to}
              type="button"
              onClick={() => handleNavClick(item.to)}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-50 hover:bg-[#0B241B] transition-colors"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-emerald-500/20">
            <Link
              to={primaryAction.to}
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center px-4 py-2.5 rounded-lg bg-emerald-500 text-[#071A13] text-sm font-semibold"
            >
              {primaryAction.label}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
