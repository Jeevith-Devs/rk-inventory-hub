import React, { useRef, useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';

export interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface MobileArcNavProps {
  items: NavItem[];
  currentPath: string;
  onNavigate: (url: string) => void;
}

const ITEM_HEIGHT = 60;

export function MobileArcNav({ items, currentPath, onNavigate }: MobileArcNavProps) {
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
  const lastInitialRef = useRef<number>(-1);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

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
    if (!el || containerHeight <= 0) return;
    if (lastInitialRef.current === initialIndex) return;
    lastInitialRef.current = initialIndex;
    requestAnimationFrame(() => {
      el.scrollTop = initialIndex * ITEM_HEIGHT;
      setScrollIndex(initialIndex);
    });
  }, [initialIndex, containerHeight]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const idx = el.scrollTop / ITEM_HEIGHT;
      setScrollIndex(idx);
      rafRef.current = null;
    });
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
      <div className="px-6 pt-6 pb-2 flex items-start justify-between gap-3 z-10 pr-20">
        <div>
          <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-white">
            Select
            <br />
            Module
          </h2>
          <p className="text-[11px] text-zinc-500 mt-1.5 leading-snug max-w-[190px]">
            Scroll or tap any module along the arc to navigate
          </p>
        </div>
      </div>

      {/* Rotary Arc Scroll Area */}
      <div
        className="relative flex-1 min-h-0 overflow-hidden"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)',
        }}
      >
        {/* Decorative Right-Edge Arc SVG + Center Tick */}
        <svg
          className="pointer-events-none absolute right-0 top-0 h-full w-32 z-0"
          viewBox="0 0 100 400"
          preserveAspectRatio="none"
        >
          <path
            d="M 76 0 Q 34 200 76 400"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.2"
          />
        </svg>

        {/* Center Indicator Pill on the Arc */}
        <div
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-1.5 rounded-full bg-[#0187DE] shadow-[0_0_12px_rgba(1,135,222,0.75)] z-20"
        />

        {/* Scrollable Snap List */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y snap-y snap-proximity no-scrollbar relative z-10 pr-9"
          style={{
            paddingTop: `${verticalPad}px`,
            paddingBottom: `${verticalPad}px`,
          }}
        >
          {items.map((item, idx) => {
            const dist = idx - scrollIndex;
            const absDist = Math.abs(dist);
            const isFocused = idx === focusedIdx;
            const halfH = Math.max(120, containerHeight / 2);
            const u = Math.max(-1, Math.min(1, (dist * ITEM_HEIGHT) / halfH));
            // Matches M 76 0 Q 34 200 76 400 inside w-32 (peak 57.6px -> ends 30.7px from right edge)
            const xShift = 26.9 * u * u;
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
                  transform: `translate3d(${xShift}px, 0, 0)`,
                  opacity,
                }}
                className="snap-center flex items-center justify-end gap-3.5 cursor-pointer select-none"
              >
                <span
                  style={{ transform: `scale(${scale})`, transformOrigin: 'right center' }}
                  className={cn(
                    'text-sm tracking-tight transition-colors duration-150 truncate max-w-[145px] text-right',
                    isFocused ? 'font-bold text-white' : 'font-medium text-zinc-400'
                  )}
                >
                  {item.title}
                </span>

                <div
                  style={{ transform: `scale(${isFocused ? 1.05 : scale})` }}
                  className={cn(
                    'h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors duration-150',
                    isFocused
                      ? 'bg-[#0187DE] border border-white/35 text-white shadow-[0_0_24px_rgba(1,135,222,0.55),inset_0_1px_1px_rgba(255,255,255,0.4)]'
                      : 'bg-[#151A24] border border-white/15 text-zinc-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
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
          className="w-full h-12 rounded-full bg-[#0187DE] hover:bg-[#0277C5] active:scale-[0.98] text-white font-bold text-sm tracking-wide shadow-[0_8px_28px_rgba(1,135,222,0.28)] transition-all"
        >
          Open {focusedItem.title}
        </button>
      </div>
    </div>
  );
}
