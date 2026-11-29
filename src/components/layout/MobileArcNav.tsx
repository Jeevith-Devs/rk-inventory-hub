import { useRef, useState, useEffect, useCallback } from 'react';
import { LucideIcon, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface NavItem {
  title: string;
  url: string;
  icon: LucideIcon;
}

interface MobileArcNavProps {
  items: NavItem[];
  currentPath: string;
  onNavigate: (url: string) => void;
  onSignOut: () => void;
}

const ITEM_HEIGHT = 60;

export function MobileArcNav({ items, currentPath, onNavigate, onSignOut }: MobileArcNavProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const initialIndex = Math.max(
    0,
    items.findIndex((item) =>
      item.url === '/dashboard'
        ? currentPath === '/dashboard'
        : currentPath.startsWith(item.url)
    )
  );

  const [scrollIndex, setScrollIndex] = useState<number>(initialIndex);
  const [containerHeight, setContainerHeight] = useState<number>(420);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateHeight = () => {
      if (el.clientHeight > 0) {
        setContainerHeight(el.clientHeight);
      }
    };
    updateHeight();

    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = initialIndex * ITEM_HEIGHT;
    setScrollIndex(initialIndex);
  }, [initialIndex]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = el.scrollTop / ITEM_HEIGHT;
    setScrollIndex(idx);
  }, []);

  const scrollToIndex = (idx: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: idx * ITEM_HEIGHT,
      behavior: 'smooth',
    });
  };

  const focusedIdx = Math.min(items.length - 1, Math.max(0, Math.round(scrollIndex)));
  const focusedItem = items[focusedIdx] || items[0];
  const verticalPad = Math.max(0, containerHeight / 2 - ITEM_HEIGHT / 2);

  return (
    <div className="flex flex-col h-full bg-[#0B0F14] text-white select-none relative overflow-hidden">
      {/* Top Header */}
      <div className="px-6 pt-6 pb-2 flex items-start justify-between gap-3 z-10">
        <div>
          <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-white">
            Select
            <br />
            Module
          </h2>
          <p className="text-[11px] text-zinc-500 mt-1.5 leading-snug max-w-[170px]">
            Scroll or tap any module along the arc to navigate
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          title="Sign Out"
          className="mt-1 mr-6 h-8 px-3 rounded-full bg-white/5 hover:bg-rose-500/15 border border-white/10 text-zinc-400 hover:text-rose-400 text-[11px] font-medium flex items-center gap-1.5 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Rotary Arc Scroll Area */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        {/* Decorative Right-Edge Arc SVG + Center Tick */}
        <svg
          className="pointer-events-none absolute right-0 top-0 h-full w-24 z-0"
          viewBox="0 0 100 400"
          preserveAspectRatio="none"
        >
          <path
            d="M 100 0 Q 25 200 100 400"
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.2"
          />
        </svg>

        {/* Center Indicator Pill on the Arc */}
        <div
          className="pointer-events-none absolute right-[18px] top-1/2 -translate-y-1/2 w-5 h-1.5 rounded-full bg-[#D4F53C] shadow-[0_0_12px_rgba(212,245,60,0.75)] z-20"
        />

        {/* Scrollable Snap List */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto snap-y snap-mandatory no-scrollbar relative z-10 pr-10"
          style={{
            paddingTop: `${verticalPad}px`,
            paddingBottom: `${verticalPad}px`,
          }}
        >
          {items.map((item, idx) => {
            const dist = idx - scrollIndex;
            const absDist = Math.abs(dist);
            const isFocused = idx === focusedIdx;
            const xShift = Math.min(52, dist * dist * 5.2);
            const scale = Math.max(0.76, 1 - absDist * 0.06);
            const opacity = Math.max(0.24, 1 - absDist * 0.21);
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                onClick={() => {
                  if (isFocused) {
                    onNavigate(item.url);
                  } else {
                    scrollToIndex(idx);
                  }
                }}
                style={{
                  height: `${ITEM_HEIGHT}px`,
                  transform: `translateX(${xShift}px) scale(${scale})`,
                  opacity,
                }}
                className="snap-center flex items-center justify-end gap-3.5 cursor-pointer transition-opacity duration-75 pr-2"
              >
                <span
                  className={cn(
                    'text-sm tracking-tight transition-all truncate max-w-[145px] text-right',
                    isFocused ? 'font-bold text-white text-base' : 'font-medium text-zinc-400'
                  )}
                >
                  {item.title}
                </span>

                <div
                  className={cn(
                    'h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-200',
                    isFocused
                      ? 'bg-[#D4F53C] text-[#0B0F14] shadow-[0_0_24px_rgba(212,245,60,0.45)] scale-105'
                      : 'bg-[#18181D] text-zinc-300 border border-white/10'
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Continue / Open Pill Button */}
      <div className="px-6 pb-6 pt-3 z-10">
        <button
          type="button"
          onClick={() => onNavigate(focusedItem.url)}
          className="w-full h-12 rounded-full bg-[#D4F53C] hover:bg-[#dff96a] active:scale-[0.98] text-[#0B0F14] font-bold text-sm tracking-wide shadow-[0_8px_28px_rgba(212,245,60,0.28)] transition-all"
        >
          Open {focusedItem.title}
        </button>
      </div>
    </div>
  );
}
