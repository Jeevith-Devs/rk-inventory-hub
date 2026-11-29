import { ReactNode } from 'react';
import { AppHeader } from './AppHeader';

interface PageContainerProps {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}

export function PageContainer({ title, children, actions }: PageContainerProps) {
  return (
    <div className="flex flex-col min-h-screen bg-[#0B0F14] text-slate-100">
      <AppHeader title={title} />
      <div className="flex-1 p-3 sm:p-6 lg:p-8 max-w-[1750px] w-full mx-auto">
        {actions && (
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <div />
            <div className="flex items-center gap-2 flex-wrap justify-end">{actions}</div>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
