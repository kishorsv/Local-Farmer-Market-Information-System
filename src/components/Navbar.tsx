import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, Globe2, Menu, Sprout, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_LANGUAGES, useLanguage } from '../context/LanguageContext';

interface NavbarProps {
  transparentOverHero?: boolean;
}

export default function Navbar({ transparentOverHero = false }: NavbarProps) {
  const { user } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const navLinks = [
    { label: t.navHome, to: '/', match: (p: string, s: string) => p === '/' && !s },
    {
      label: t.navIntelligence,
      to: '/intelligence',
      match: (p: string, s: string) => p === '/intelligence' && !s.includes('tab=weather'),
    },
    {
      label: t.navMarketInsights,
      to: '/marketplace',
      match: (p: string) => p.startsWith('/marketplace') || p.startsWith('/crops/'),
    },
    {
      label: t.navOptimizer,
      to: '/optimizer',
      match: (p: string) => p.startsWith('/optimizer') || p.startsWith('/digital-twin'),
    },
    {
      label: t.navWeather,
      to: '/intelligence?tab=weather',
      match: (p: string, s: string) => p === '/intelligence' && s.includes('tab=weather'),
    },
    {
      label: t.navAbout,
      to: '/about',
      match: (p: string) => p === '/about' || p === '/contact',
    },
  ];

  const accountAction = user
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

  const activeLang = SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];

  const isTransparent = transparentOverHero && !scrolled && !mobileOpen;

  const handleNavClick = (to: string) => {
    setMobileOpen(false);
    navigate(to);
  };

  return (
    <header
      className={`${
        transparentOverHero ? 'fixed top-0 left-0 right-0' : 'sticky top-0'
      } z-40 transition-all duration-300 ${
        isTransparent
          ? 'bg-gradient-to-b from-[#071A13]/80 via-[#071A13]/35 to-transparent border-b border-transparent'
          : 'bg-[#071A13]/92 backdrop-blur-md border-b border-[#8CE6B4]/14 shadow-[0_12px_32px_-18px_rgba(0,0,0,0.75)]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[70px] flex items-center justify-between gap-4">
        {/* Brand Wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 font-display text-[15px] sm:text-base font-bold tracking-tight text-[#F4F8F5] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#42D392] rounded-lg"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#42D392]/15 border border-[#42D392]/35 text-[#42D392]">
            <Sprout className="w-4 h-4" />
          </span>
          <span className="tracking-tight">
            KRISHI SENSE <span className="text-[#42D392]">AI</span>
          </span>
        </Link>

        {/* Primary Desktop Navigation */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6">
          {navLinks.map((item) => {
            const isActive = item.match(location.pathname, location.search);
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => handleNavClick(item.to)}
                className={`relative py-2 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#42D392] rounded ${
                  isActive
                    ? 'text-[#F4F8F5]'
                    : 'text-[#B6C8BD] hover:text-[#F4F8F5]'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="ksNavActiveLine"
                    className="absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full bg-[#42D392]"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Language Switcher */}
          <div ref={langRef} className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={langMenuOpen}
              aria-label="Select interface language"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#B6C8BD] hover:text-[#F4F8F5] hover:bg-white/5 border border-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#42D392]"
            >
              <Globe2 className="w-3.5 h-3.5 text-[#8CE6B4]" />
              <span>{activeLang.shortCode}</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {langMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.16 }}
                  role="listbox"
                  className="absolute right-0 mt-2 w-48 rounded-xl bg-[#0B2118] border border-[#8CE6B4]/20 shadow-2xl py-1.5 z-50"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      role="option"
                      aria-selected={language === lang.code}
                      onClick={() => {
                        setLanguage(lang.code);
                        setLangMenuOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition-colors ${
                        language === lang.code
                          ? 'bg-[#42D392]/15 text-[#42D392] font-semibold'
                          : 'text-[#F4F8F5] hover:bg-white/5'
                      }`}
                    >
                      <span>{lang.nativeLabel}</span>
                      <span className="text-[11px] text-[#B6C8BD]">{lang.label}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Account / Sign In Link */}
          <Link
            to={accountAction.to}
            className="hidden sm:inline-flex items-center px-3 py-2 rounded-lg text-[13px] font-medium text-[#F4F8F5]/90 hover:text-[#42D392] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#42D392]"
          >
            {accountAction.label}
          </Link>

          {/* Primary Explore Platform CTA */}
          <Link
            to="/intelligence"
            className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#42D392] text-[#071A13] text-[13px] font-display font-semibold hover:bg-[#8CE6B4] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#42D392]"
          >
            <span>{t.explorePlatform}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#8CE6B4]/20 text-[#F4F8F5] bg-[#0B2118]/90 hover:border-[#42D392]/50 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Smooth Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="lg:hidden overflow-hidden border-t border-[#8CE6B4]/15 bg-[#071A13]/98 backdrop-blur-lg"
          >
            <div className="px-4 py-5 space-y-1.5 max-w-7xl mx-auto">
              {navLinks.map((item) => {
                const isActive = item.match(location.pathname, location.search);
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => handleNavClick(item.to)}
                    className={`flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#102B20] text-[#42D392]'
                        : 'text-[#F4F8F5]/90 hover:bg-[#0B2118]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#42D392]" />}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleNavClick('/krishi-ai')}
                className="flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#8CE6B4] hover:bg-[#0B2118]"
              >
                <span>KRISHI AI Assistant</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('/digital-twin')}
                className="flex items-center justify-between w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#B6C8BD] hover:bg-[#0B2118]"
              >
                <span>Maps & 3D Digital Twin</span>
              </button>

              <div className="pt-3 mt-2 border-t border-[#8CE6B4]/15 grid grid-cols-2 gap-2.5">
                <Link
                  to={accountAction.to}
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-2.5 rounded-xl bg-[#0B2118] border border-[#8CE6B4]/20 text-[#F4F8F5] text-sm font-semibold"
                >
                  {accountAction.label}
                </Link>
                <Link
                  to="/intelligence"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-4 py-2.5 rounded-xl bg-[#42D392] text-[#071A13] text-sm font-display font-semibold"
                >
                  {t.explorePlatform}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
