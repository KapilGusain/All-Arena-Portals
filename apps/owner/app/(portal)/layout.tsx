import Sidebar from '@/components/Sidebar';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-base">
      <Sidebar />
      <main className="flex-1 overflow-x-hidden pb-[72px] md:pb-0">
        {children}
      </main>
    </div>
  );
}
