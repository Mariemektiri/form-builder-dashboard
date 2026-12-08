'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Footer from '@/components/dashboard/Footer';
import Navbar from '@/components/dashboard/Navbar';
import Sidebar from '@/components/dashboard/Sidebar';
import { ROLE_HOME, canAccess } from '@/config/navigation';
import { readSession, type Session } from '@/lib/session';

const COLLAPSE_KEY = 'sidebar:collapsed';

export default function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Garde : connecté, et page autorisée pour le rôle (l'API vérifie aussi chaque requête).
  useEffect(() => {
    const s = readSession();
    if (!s) {
      router.replace('/login');
      return;
    }
    if (!canAccess(s.role, pathname)) {
      router.replace(ROLE_HOME[s.role]);
      return;
    }
    setSession(s);
  }, [pathname, router]);

  useEffect(() => setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1'), []);
  useEffect(() => setMobileOpen(false), [pathname]);

  const allowed = session && canAccess(session.role, pathname);
  if (!allowed) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
      <Sidebar
        role={session.role}
        collapsed={collapsed}
        onToggleCollapse={() =>
          setCollapsed((c) => {
            localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
            return !c;
          })
        }
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar role={session.role} name={session.name} onOpenMenu={() => setMobileOpen(true)} />
        <main className="flex flex-1 flex-col overflow-y-auto">
          <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</div>
          <Footer />
        </main>
      </div>
    </div>
  );
}
