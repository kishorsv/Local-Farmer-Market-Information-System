import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  to?: string;
  onClick?: () => void;
  active?: boolean;
}

interface DashboardLayoutProps {
  title: string;
  breadcrumb: string;
  navItems: SidebarNavItem[];
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export default function DashboardLayout({
  title,
  breadcrumb,
  navItems,
  headerAction,
  children,
}: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    showToast('Signed out successfully.', 'info');
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full justify-between p-4 bg-[#E8F0E8]/60 border-r border-[#E3EAE3]">
      <div className="space-y-6">
        <div className="px-2 pt-1">
          <Link
            to="/"
            className="font-display text-base font-bold text-[#123B2A] tracking-tight block"
          >
            Local Farmer Market
          </Link>
          <p className="text-xs text-[#66756B] mt-1 truncate">
            {user?.farm_name || user?.full_name || 'Workspace'}
          </p>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const baseClass = `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              item.active
                ? 'bg-[#123B2A] text-white'
                : 'text-[#17251D] hover:bg-white/80 hover:text-[#123B2A]'
            }`;
            if (item.to) {
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={baseClass}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  item.onClick?.();
                }}
                className={baseClass}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-[#E3EAE3] space-y-2">
        <Link
          to="/marketplace"
          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#075B42] hover:bg-white/80 transition-colors"
        >
          <span>Browse Marketplace</span>
          <ChevronRight className="w-4 h-4" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#DC2626] hover:bg-white/80 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF9F4] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full bg-[#FAF9F4] shadow-xl relative z-10">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="absolute top-3 right-3 p-1.5 rounded-lg text-[#66756B] hover:text-[#17251D]"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </div>
          <div
            className="flex-1 bg-[#17251D]/40"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E3EAE3] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation sidebar"
              className="lg:hidden p-2 rounded-lg border border-[#E3EAE3] text-[#17251D]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#66756B] truncate">{breadcrumb}</p>
              <h1 className="font-display text-lg font-bold text-[#17251D] truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">{headerAction}</div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
