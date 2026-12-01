import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'Marketplace', to: '/marketplace' },
    { label: 'How It Works', to: '/#how-it-works' },
    { label: 'About', to: '/about' },
    { label: 'Contact', to: '/contact' },
  ];

  const primaryAction = user
    ? {
        label:
          user.role === 'farmer'
            ? 'Farmer Portal'
            : user.role === 'admin'
            ? 'Admin Console'
            : 'My Dashboard',
        to:
          user.role === 'farmer'
            ? '/farmer'
            : user.role === 'admin'
            ? '/admin'
            : '/consumer',
      }
    : {
        label: 'Sign In',
        to: '/login',
      };

  const handleNavClick = (to: string) => {
    setMobileOpen(false);
    if (to.startsWith('/#')) {
      const id = to.slice(2);
      if (location.pathname === '/') {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      } else {
        navigate('/');
        setTimeout(() => {
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
      return;
    }
    navigate(to);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F4]/95 backdrop-blur-sm border-b border-[#E3EAE3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-[#123B2A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#075B42] rounded"
        >
          Local Farmer Market
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#66756B]">
          {navLinks.map((item) => {
            const isActive =
              item.to === '/'
                ? location.pathname === '/'
                : !item.to.includes('#') && location.pathname.startsWith(item.to);
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.to)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#123B2A] border-[#123B2A]'
                    : 'border-transparent hover:text-[#17251D] hover:border-[#E3EAE3]'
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
            className="hidden md:inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123B2A]"
          >
            {primaryAction.label}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E3EAE3] text-[#17251D] bg-white"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E3EAE3] bg-[#FAF9F4] px-4 py-4 space-y-2">
          {navLinks.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNavClick(item.to)}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#17251D] hover:bg-[#E8F0E8] transition-colors"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[#E3EAE3]">
            <Link
              to={primaryAction.to}
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center px-4 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold"
            >
              {primaryAction.label}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
