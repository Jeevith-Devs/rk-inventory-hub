import { cn } from '@/lib/utils';

export type DockProps = {
  children: React.ReactNode;
  className?: string;
  distance?: number;
  panelHeight?: number;
  magnification?: number;
};

export type DockItemProps = {
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
};

export type DockLabelProps = {
  className?: string;
  children: React.ReactNode;
  side?: 'top' | 'bottom';
};

export type DockIconProps = {
  className?: string;
  children: React.ReactNode;
};

function Dock({
  children,
  className,
  panelHeight = 44,
}: DockProps) {
  return (
    <div className="relative flex items-center justify-center">
      <div
        className={cn(
          'flex items-center gap-1.5 rounded-full px-2.5 py-1 bg-[#0B1437] border border-white/10 shadow-xl',
          className
        )}
        style={{ height: panelHeight }}
        role="toolbar"
        aria-label="Application dock"
      >
        {children}
      </div>
    </div>
  );
}

function DockItem({ children, className, onClick }: DockItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group relative inline-flex h-[34px] w-[34px] items-center justify-center shrink-0 rounded-full cursor-pointer select-none transition-transform duration-150 ease-out hover:scale-125 hover:z-20 active:scale-95',
        className
      )}
    >
      {children}
    </button>
  );
}

function DockLabel({ children, className, side = 'bottom' }: DockLabelProps) {
  return (
    <div
      className={cn(
        'pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-100 absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-[#0B1437] px-2.5 py-1 text-[11px] font-semibold text-white shadow-xl z-50',
        side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2',
        className
      )}
      role="tooltip"
    >
      {children}
    </div>
  );
}

function DockIcon({ children, className }: DockIconProps) {
  return (
    <div className={cn('flex items-center justify-center shrink-0 h-4 w-4 [&>svg]:w-full [&>svg]:h-full', className)}>
      {children}
    </div>
  );
}

export { Dock, DockIcon, DockItem, DockLabel };
