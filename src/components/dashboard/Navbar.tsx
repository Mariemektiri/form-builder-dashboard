'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FiLogOut, FiMenu, FiPlus } from 'react-icons/fi';
import { ROLE_LABEL, activeItem, type Role } from '@/config/navigation';
import { clearSession } from '@/lib/session';

interface NavbarProps {
  role: Role;
  name: string | null;
  onOpenMenu: () => void;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

export default function Navbar({ role, name, onOpenMenu }: Readonly<NavbarProps>) {
  const router = useRouter();
  const pathname = usePathname();
  const title = activeItem(role, pathname)?.name ?? 'Dashboard';
  const displayName = name || ROLE_LABEL[role];

  const logout = () => {
    clearSession();
    router.push('/login');
  };

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
      <button type="button" onClick={onOpenMenu} aria-label="Open menu" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden">
        <FiMenu size={20} />
      </button>
      <h1 className="truncate text-base font-semibold text-slate-900">{title}</h1>

      <div className="ml-auto flex items-center gap-2">
        {role === 'superadmin' && (
          <Link
            href="/form_builder"
            className="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 sm:inline-flex"
          >
            <FiPlus size={15} /> New form
          </Link>
        )}
        <div className="flex items-center gap-2.5 rounded-lg py-1 pl-2 pr-1">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
            {initials(displayName) || '?'}
          </span>
          <span className="hidden text-right leading-tight md:block">
            <span className="block text-sm font-medium text-slate-900">{displayName}</span>
            <span className="block text-xs text-slate-500">{ROLE_LABEL[role]}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={logout}
          title="Log out"
          aria-label="Log out"
          className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
        >
          <FiLogOut size={18} />
        </button>
      </div>
    </header>
  );
}
