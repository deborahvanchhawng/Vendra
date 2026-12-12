import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Bot,
  ShoppingBag,
  Receipt,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  ClipboardCheck,
  Store,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import ThemedBackground from '../common/ThemedBackground';

const MANAGER_NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/inventory', label: 'Inventory', icon: Package },
  { to: '/dashboard/ai-assistant', label: 'AI Assistant', icon: Bot },
  { to: '/dashboard/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/dashboard/shopping-tracker', label: 'Shopping Tracker', icon: Receipt },
  { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
];

const EMPLOYEE_NAV = [
  { to: '/dashboard/tasks', label: 'Packing Tasks', icon: ClipboardCheck },
  { to: '/dashboard/inventory', label: 'Stock Lookup', icon: Package },
  { to: '/dashboard/settings', label: 'Account', icon: Settings },
];

export default function DashboardLayout() {
  const { user, business, logout, isEmployee } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const navItems = isEmployee ? EMPLOYEE_NAV : MANAGER_NAV;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F5F2EB] flex relative">
      <ThemedBackground
        variant="light"
        className="fixed inset-0 z-0 opacity-45"
        style={{ position: 'fixed', inset: 0, width: '100%', height: '100%' }}
      />
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#171614]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#FAF8F4] border-r border-[#DFD8CA] flex flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#DFD8CA]">
          <NavLink to="/" className="flex flex-col">
            <span className="font-display font-bold text-2xl tracking-[0.06em] uppercase text-[#171614] leading-none">
              VENDRA
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#6E675D] mt-0.5">
              AutoCommerce
            </span>
          </NavLink>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#6E675D] hover:bg-[#ECE7DC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-3.5 border-b border-[#DFD8CA] bg-[#F5F2EB]/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#171614] text-[#F5F2EB] flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#171614] truncate">
                {business?.name || 'My Local Store'}
              </p>
              <p className="text-[11px] text-[#6E675D] truncate">
                {business?.category || 'Local Business'} ·{' '}
                <span className="capitalize font-semibold text-[#171614]">{user?.role}</span>
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-[0.08em] transition-all ${
                    isActive
                      ? 'bg-[#171614] text-[#F5F2EB] shadow-sm'
                      : 'text-[#544E46] hover:bg-[#ECE7DC] hover:text-[#171614]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#DFD8CA]">
          <div className="px-3 py-2 mb-1">
            <p className="text-xs font-semibold text-[#171614] truncate">{user?.name}</p>
            <p className="text-[11px] text-[#6E675D] truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold uppercase tracking-[0.08em] text-rose-700 hover:bg-rose-50 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-[#FAF8F4]/95 backdrop-blur-sm border-b border-[#DFD8CA] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#3B3630] hover:bg-[#ECE7DC]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-800 bg-emerald-50/80 border border-emerald-200 px-3 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
              Live Inventory Sync Active
            </div>
          </div>

          <div className="flex items-center gap-3">
            {business?.socialIntegrations?.instagramConnected && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#544E46] bg-[#ECE7DC] border border-[#DFD8CA] px-3 py-1 rounded-full">
                IG: {business.socialIntegrations.instagramHandle || 'Connected'}
              </span>
            )}
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] px-3 py-1 rounded-full bg-[#171614] text-[#F5F2EB] capitalize">
              {user?.role} View
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
