import React from 'react';
import { motion } from 'motion/react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TubelightNavItem {
  name: string;
  url: string;
  icon: LucideIcon;
}

interface TubelightNavbarProps {
  items: TubelightNavItem[];
  isActive: (url: string) => boolean;
  onNavigate: (url: string) => void;
  className?: string;
}

export function TubelightNavbar({
  items,
  isActive,
  onNavigate,
  className,
}: TubelightNavbarProps) {
  return (
    <nav
      aria-label="Primary desktop navigation"
      className={cn(
        'flex items-center gap-1 bg-[#0B1437]/90 border border-white/10 backdrop-blur-md px-2 py-1 rounded-full shadow-xl',
        className
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.url);

        return (
          <button
            key={item.name}
            type="button"
            onClick={() => onNavigate(item.url)}
            title={item.name}
            className={cn(
              'relative cursor-pointer text-xs font-semibold px-2.5 xl:px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5 whitespace-nowrap',
              active
                ? 'text-white'
                : 'text-slate-400 hover:text-white'
            )}
          >
            <Icon className={cn('h-4 w-4 shrink-0', active && 'text-[#0187DE]')} />
            <span className={cn(active ? 'hidden xl:inline' : 'hidden 2xl:inline')}>
              {item.name}
            </span>

            {active && (
              <motion.div
                layoutId="tubelight-lamp"
                className="absolute inset-0 w-full bg-[#0187DE]/15 border border-[#0187DE]/35 rounded-full -z-10"
                initial={false}
                transition={{
                  type: 'spring',
                  stiffness: 350,
                  damping: 30,
                }}
              >
                {/* Signature Top Tubelight Glow */}
                <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-7 h-1 bg-[#0187DE] rounded-t-full shadow-[0_0_12px_#0187DE]">
                  <div className="absolute w-10 h-5 bg-[#0187DE]/35 rounded-full blur-md -top-1.5 -left-1.5" />
                  <div className="absolute w-6 h-4 bg-[#0187DE]/45 rounded-full blur-sm -top-1 left-0.5" />
                </div>
              </motion.div>
            )}
          </button>
        );
      })}
    </nav>
  );
}
