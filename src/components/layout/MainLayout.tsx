import { Outlet } from 'react-router-dom';

export function MainLayout() {
  return (
    <div className="min-h-screen w-full bg-[#0B0F14]">
      <main className="w-full bg-[#0B0F14] text-foreground min-h-screen">
        <Outlet />
      </main>
    </div>
  );
}
