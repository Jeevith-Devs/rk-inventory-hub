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
  LogOut,
  Menu,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Dock,
  DockIcon,
  DockItem,
  DockLabel,
} from '@/components/motion-primitives/dock';
import { cn } from '@/lib/utils';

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
  const { user, userRole, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isCurrent = (url: string) => {
    if (url === '/dashboard') return location.pathname === '/dashboard';
    if (url === '/sales') return location.pathname.startsWith('/sales') || location.pathname.startsWith('/invoice');
    return location.pathname.startsWith(url);
  };

  const userInitial = user?.email ? user.email.charAt(0).toUpperCase() : 'R';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/5 bg-[#080C14]/95 backdrop-blur-md px-3 sm:px-6 py-2 transition-all overflow-visible">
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
            className="gap-1 sm:gap-1.5 px-2.5 py-1 bg-[#0E1524]/90 border border-white/10"
            magnification={50}
            distance={100}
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
                    'border transition-colors duration-150',
                    active
                      ? 'bg-[#00A3FF] text-white border-[#00A3FF] shadow-lg shadow-cyan-500/35 font-bold'
                      : 'bg-[#121826]/80 text-slate-400 border-white/5 hover:text-white hover:bg-white/15 hover:border-white/20'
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

        {/* Right Section: Mobile Hamburger Trigger + User Profile */}
        <div className="flex items-center gap-2 shrink-0">
          
          {/* Mobile Navigation Drawer Trigger (lg:hidden) */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <button 
                type="button" 
                className="lg:hidden h-9 w-9 rounded-full bg-[#121826] border border-white/10 hover:border-white/25 text-slate-300 hover:text-white flex items-center justify-center transition-all active:scale-95 shadow-sm"
                aria-label="Open mobile navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
            </SheetTrigger>
            <SheetContent 
              side="right" 
              className="w-[85vw] max-w-[360px] bg-[#0A0E17] border-l border-white/10 text-white p-0 flex flex-col shadow-2xl z-50 overflow-hidden"
            >
              {/* Drawer Header with Logo */}
              <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#080C14]">
                <div className="flex items-center gap-2.5">
                  <img 
                    src="/logo1.png" 
                    alt="RK Enterprises" 
                    className="h-7 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(0,163,255,0.35)]" 
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-white tracking-wider">RK ENTERPRISES</span>
                    <span className="text-[10px] text-[#00A3FF] font-medium">Inventory & Sales Hub</span>
                  </div>
                </div>
              </div>

              {/* User profile snippet inside mobile drawer */}
              <div className="px-5 py-3.5 bg-[#0E1524] border-b border-white/5 flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#00A3FF] to-[#0284C7] text-white font-bold text-xs flex items-center justify-center shadow-md shrink-0">
                  {userInitial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">
                    {user?.email?.split('@')[0] || 'User'}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {user?.email || 'admin@rkenterprises.com'}
                  </p>
                  <span className="inline-block mt-0.5 text-[9px] uppercase font-bold tracking-wider text-[#00A3FF]">
                    {userRole || 'Administrator'}
                  </span>
                </div>
              </div>

              {/* All 13 Modules in a neat touch-friendly grid */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-1">
                <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400 px-2 py-1">
                  All Modules ({headerNavIcons.length})
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {headerNavIcons.map((item) => {
                    const active = isCurrent(item.url);
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() => {
                          navigate(item.url);
                          setMobileMenuOpen(false);
                        }}
                        className={cn(
                          'flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-all active:scale-[0.98]',
                          active
                            ? 'bg-[#00A3FF] text-white border-[#00A3FF] shadow-lg shadow-cyan-500/25 font-bold'
                            : 'bg-[#121826]/80 text-slate-300 border-white/5 hover:border-white/20 hover:bg-white/5'
                        )}
                      >
                        <div
                          className={cn(
                            'h-7 w-7 rounded-xl flex items-center justify-center shrink-0',
                            active ? 'bg-white/20 text-white' : 'bg-white/5 text-slate-300'
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <span className="text-[11px] font-medium truncate leading-tight">
                          {item.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Actions inside drawer */}
              <div className="p-3.5 border-t border-white/10 space-y-1.5 bg-[#0E1524]">
                <button
                  type="button"
                  onClick={() => {
                    navigate('/settings');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-400" />
                  <span>Account Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5 text-rose-400" />
                  <span>Sign Out</span>
                </button>
              </div>
            </SheetContent>
          </Sheet>

          {/* User Profile Pill Avatar */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button 
                type="button" 
                className="h-9 w-9 rounded-full ring-2 ring-white/20 hover:ring-[#00A3FF] transition-all overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#00A3FF] to-[#0284C7] text-white font-bold text-xs shadow-md"
              >
                {userInitial}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 bg-[#0E1524] border border-white/10 text-slate-200 shadow-2xl rounded-2xl p-2">
              <DropdownMenuLabel className="font-normal px-2 py-1.5">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-semibold text-white leading-none truncate">
                    {user?.email?.split('@')[0] || 'User'}
                  </p>
                  <p className="text-xs leading-none text-slate-400 truncate">
                    {user?.email || 'admin@rkenterprises.com'}
                  </p>
                  <span className="inline-block mt-1 text-[10px] uppercase font-bold tracking-wider text-[#00A3FF]">
                    {userRole || 'Administrator'}
                  </span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-white/10 my-1" />
              <DropdownMenuItem 
                onClick={() => navigate('/settings')} 
                className="cursor-pointer hover:bg-white/5 rounded-xl px-2 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                <Settings className="mr-2 h-3.5 w-3.5" />
                <span>Account Settings</span>
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => navigate('/reports')} 
                className="cursor-pointer hover:bg-white/5 rounded-xl px-2 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                <BarChart3 className="mr-2 h-3.5 w-3.5" />
                <span>Financial Reports</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-white/10 my-1" />
              <DropdownMenuItem 
                onClick={signOut} 
                className="cursor-pointer text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-xl px-2 py-1.5 text-xs"
              >
                <LogOut className="mr-2 h-3.5 w-3.5" />
                <span>Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

      </div>
    </header>
  );
}
