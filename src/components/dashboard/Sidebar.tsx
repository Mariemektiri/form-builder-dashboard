'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FiChevronsLeft, FiChevronsRight, FiX } from 'react-icons/fi';
import { NAV, ROLE_LABEL, activeItem, type Role } from '@/config/navigation';

interface SidebarProps {
  role: Role;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function NavLinks({ role, collapsed }: Readonly<{ role: Role; collapsed: boolean }>) {
  const pathname = usePathname();
  const active = activeItem(role, pathname);

  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main">
      {NAV[role].map((item) => {
        const isActive = item === active;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            title={collapsed ? item.name : undefined}
            className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              collapsed ? 'justify-center' : ''
            } ${isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
          >
            <Icon size={18} className={`shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
            {!collapsed && <span className="truncate">{item.name}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ collapsed, role }: Readonly<{ collapsed: boolean; role: Role }>) {
  return (
    <div className={`flex h-16 shrink-0 items-center gap-3 border-b border-white/10 ${collapsed ? 'justify-center px-2' : 'px-5'}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white shadow">
        EZ
      </span>
      {!collapsed && (
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">Ezza Creative</p>
          <p className="text-xs text-slate-400">{ROLE_LABEL[role]} workspace</p>
        </div>
      )}
    </div>
  );
}

export default function Sidebar({ role, collapsed, onToggleCollapse, mobileOpen, onCloseMobile }: Readonly<SidebarProps>) {
  return (
    <>
      {/* Bureau */}
      <aside className={`hidden shrink-0 flex-col bg-slate-900 transition-[width] duration-200 lg:flex ${collapsed ? 'w-[72px]' : 'w-64'}`}>
        <Brand collapsed={collapsed} role={role} />
        <NavLinks role={role} collapsed={collapsed} />
        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-white/5 hover:text-white ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            {collapsed ? <FiChevronsRight size={18} /> : <FiChevronsLeft size={18} />}
            {!collapsed && 'Collapse'}
          </button>
        </div>
      </aside>

      {/* Mobile : tiroir */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-slate-900/50" onClick={onCloseMobile} />
          <aside className="relative flex h-full w-72 flex-col bg-slate-900 shadow-2xl">
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <FiX size={18} />
            </button>
            <Brand collapsed={false} role={role} />
            <NavLinks role={role} collapsed={false} />
          </aside>
        </div>
      )}
    </>
  );
}
