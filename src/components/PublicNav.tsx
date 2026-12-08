'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
  { href: '/login', label: 'Login' },
];

// Barre de navigation des pages publiques (accueil, à propos, contact, connexion).
export default function PublicNav() {
  const pathname = usePathname();
  return (
    <nav className="flex w-full items-center justify-between bg-white px-6 py-4 shadow-md">
      <Link href="/" className="text-2xl font-bold text-blue-700">Ezza_Creative</Link>
      <div className="flex gap-6">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={pathname === l.href ? 'page' : undefined}
            className={`transition hover:text-blue-600 ${pathname === l.href ? 'font-medium text-blue-700' : 'text-gray-600'}`}
          >
            {l.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
