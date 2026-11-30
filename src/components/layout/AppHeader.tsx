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
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Dock,
  DockIcon,
  DockItem,
  DockLabel,
} from '@/components/motion-primitives/dock';
import { cn } from '@/lib/utils';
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
    <header className="sticky top-0 z-40 w-full border-b border-white/5 bg-[#0B0F14] px-3 sm:px-6 py-2 overflow-visible">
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
              className="h-8 sm:h-9 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(0,163,255,0.25)]"
            />
          </NavLink>
        </div>

        {/* Center: Motion-Primitives Interactive Dock (Visible on Desktop lg+) */}
        <div className="hidden lg:flex flex-1 justify-center overflow-visible py-0.5">
          <Dock
            className="gap-1.5 px-2.5 py-1 bg-[#0B1437] border border-white/10"
            panelHeight={46}
          >
            {headerNavIcons.map((item) => {
              const active = isCurrent(item.url);
              const Icon = item.icon;

              return (
                <DockItem
                  key={item.title}
                  onClick={() => navigate(item.url)}
                  className={cn(
                    'border',
                    active
                      ? 'bg-[#0187DE] text-white border-[#0187DE] shadow-lg font-bold'
                      : 'bg-[#121826] text-slate-400 border-white/5 hover:text-white hover:bg-white/15 hover:border-white/20'
                  )}
                >
                  <DockIcon>
                    <Icon className="h-4 w-4" />
                  </DockIcon>
                  <DockLabel side="bottom">{item.title}</DockLabel>
                </DockItem>
              );
            })}
          </Dock>
        </div>

        {/* Right Section: Mobile Hamburger Menu Overlay with MobileArcNav (lg:hidden) */}
        <div className="lg:hidden flex items-center shrink-0 w-10 h-9">
          <HamburgerMenuOverlay
            open={mobileMenuOpen}
            onOpenChange={setMobileMenuOpen}
            buttonTop="26px"
            buttonRight="28px"
            buttonSize="md"
            buttonColor="#121826"
            buttonClassName="border border-white/15 hover:border-white/30 shadow-lg"
            overlayBackground="#0B0F14"
            textColor="#ffffff"
            animationDuration={0.5}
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
      </div>

    </div>
    </header >
  );
}
