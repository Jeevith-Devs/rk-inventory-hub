import { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  Truck,
  Users,
  TrendingUp,
  TrendingDown,
  Send,
  FileCheck,
  FileText,
  BarChart3,
  IndianRupee,
  Calculator,
  Settings,
  Menu,
  X,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { TubelightNavbar } from '@/components/ui/tubelight-navbar';
import { HamburgerMenuOverlay } from '@/components/lightswind/hamburger-menu-overlay';
import { MobileArcNav } from '@/components/layout/MobileArcNav';

interface AppHeaderProps {
  title?: string;
}

// Exactly the 13 modules requested by the user:
const headerNavIcons = [
  { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard },
  { title: 'Products', url: '/products', icon: Package },
  { title: 'Suppliers', url: '/suppliers', icon: Truck },
  { title: 'Customers', url: '/customers', icon: Users },
  { title: 'Purchase', url: '/purchases', icon: TrendingUp },
  { title: 'Sales', url: '/sales', icon: TrendingDown },
  { title: 'Delivery Challan', url: '/delivery-challans', icon: Send },
  { title: 'Quotations', url: '/quotations', icon: FileCheck },
  { title: 'Purchase Orders', url: '/purchase-orders', icon: FileText },
  { title: 'Reports', url: '/reports', icon: BarChart3 },
  { title: 'Payment Status', url: '/mis-report', icon: IndianRupee },
  { title: 'Expense Calculator', url: '/expenses', icon: Calculator },
  { title: 'Settings', url: '/settings', icon: Settings },
];

export function AppHeader({ title }: AppHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isCurrent = (url: string) => {
    if (url === '/dashboard') return location.pathname === '/dashboard';
    if (url === '/sales') return location.pathname.startsWith('/sales') || location.pathname.startsWith('/invoice');
    return location.pathname.startsWith(url);
  };

  return (
    <>
      {/* Desktop Header (lg+) */}
      <header className="hidden lg:block sticky top-0 z-40 w-full border-b border-white/5 bg-[#0B0F14] px-6 py-2 overflow-visible">
        <div className="flex items-center justify-between gap-3 max-w-[1750px] mx-auto overflow-visible">
          {/* Left: Brand Logo */}
          <div className="flex items-center shrink-0">
            <NavLink
              to="/dashboard"
              className="flex items-center gap-2 group transition-transform hover:scale-[1.02]"
              title="RK Enterprises"
            >
              <img
                src="/logo1.png"
                alt="RK Enterprises"
                className="h-9 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(0,163,255,0.25)]"
              />
            </NavLink>
          </div>

          {/* Center: Tubelight Navbar */}
          <div className="flex flex-1 justify-center overflow-visible py-0.5">
            <TubelightNavbar
              items={headerNavIcons.map((item) => ({
                name: item.title,
                url: item.url,
                icon: item.icon,
              }))}
              isActive={isCurrent}
              onNavigate={(url) => navigate(url)}
            />
          </div>

          <div className="w-9 shrink-0" />
        </div>
      </header>

      {/* Mobile Floating White Pill Navbar (< lg) */}
      <div className="lg:hidden sticky top-3 z-40 w-full flex justify-center px-4 pt-2 pb-1 pointer-events-none">
        <div className="pointer-events-auto w-[92vw] max-w-[420px] flex items-center justify-between gap-6 bg-white text-slate-900 rounded-full px-6 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] border border-slate-200/80">
          <NavLink
            to="/dashboard"
            className="flex items-center shrink-0"
            title="RK Enterprises"
          >
            <img
              src="/logo1.png"
              alt="RK Enterprises"
              className="h-7 w-auto object-contain"
            />
          </NavLink>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="h-8 w-8 rounded-full flex items-center justify-center text-slate-800 hover:bg-slate-100 active:scale-95 transition-all"
            aria-label="Open mobile navigation menu"
          >
            <Menu className="h-5 w-5 stroke-[2.2]" />
          </button>
        </div>
      </div>

      {/* Mobile Fullscreen Arc Overlay */}
      <div className="lg:hidden">
        <HamburgerMenuOverlay
          open={mobileMenuOpen}
          onOpenChange={setMobileMenuOpen}
          hideButton={true}
          buttonTop="44px"
          buttonRight="56px"
          overlayBackground="#0B0F14"
          textColor="#ffffff"
          animationDuration={0.45}
          enableBlur={true}
          zIndex={60}
        >
          <MobileArcNav
            items={headerNavIcons}
            currentPath={location.pathname}
            onNavigate={(url) => {
              navigate(url);
              setMobileMenuOpen(false);
            }}
          />
        </HamburgerMenuOverlay>

        {/* Close Button aligned in the exact same position as the pill's hamburger button */}
        {mobileMenuOpen && (
          <div className="fixed top-3 left-0 right-0 z-[70] w-full flex justify-center px-4 pt-2 pb-1 pointer-events-none">
            <div className="w-[92vw] max-w-[420px] flex items-center justify-end px-6 py-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="pointer-events-auto h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center shadow-lg active:scale-95 transition-all"
                aria-label="Close mobile navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
