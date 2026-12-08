import type { IconType } from 'react-icons';
import {
  FiBarChart2,
  FiEdit,
  FiFileText,
  FiInbox,
  FiSettings,
  FiUserPlus,
  FiUsers,
  FiBriefcase,
} from 'react-icons/fi';

export type Role = 'superadmin' | 'commercial' | 'assistance';

export interface NavItem {
  name: string;
  href: string;
  icon: IconType;
  /** Autres préfixes d'URL pour lesquels ce lien est « actif » */
  match?: string[];
}

export const ROLE_LABEL: Record<Role, string> = {
  superadmin: 'Super admin',
  commercial: 'Commercial',
  assistance: 'Assistance',
};

export const ROLE_HOME: Record<Role, string> = {
  superadmin: '/dashboard/super-admin',
  commercial: '/dashboard/commercial',
  assistance: '/dashboard/assistance',
};

const ANALYTICS: NavItem = { name: 'Analytics', href: '/dashboard/analytics', icon: FiBarChart2 };
const RESPONSES: NavItem = { name: 'Responses', href: '/dashboard/commercial/forms/responses', icon: FiInbox };

export const NAV: Record<Role, NavItem[]> = {
  superadmin: [
    {
      name: 'Forms',
      href: '/dashboard/super-admin',
      icon: FiFileText,
      match: ['/dashboard/super-admin/forms/view', '/dashboard/super-admin/forms/edit'],
    },
    ANALYTICS,
    { name: 'Fill a form', href: '/dashboard/super-admin/forms', icon: FiEdit, match: ['/dashboard/commercial/forms/fill'] },
    RESPONSES,
    { name: 'Clients', href: '/dashboard/super-admin/clients', icon: FiBriefcase },
    { name: 'Users', href: '/dashboard/super-admin/users-management', icon: FiUsers },
    { name: 'Settings', href: '/dashboard/super-admin/settings', icon: FiSettings },
  ],
  commercial: [
    { name: 'Forms', href: '/dashboard/commercial', icon: FiFileText },
    ANALYTICS,
    RESPONSES,
    { name: 'Clients', href: '/dashboard/commercial/clients', icon: FiBriefcase },
    { name: 'New client', href: '/dashboard/commercial/clients/new', icon: FiUserPlus },
  ],
  assistance: [
    { name: 'Forms', href: '/dashboard/assistance', icon: FiFileText, match: ['/dashboard/commercial/forms/responses'] },
    ANALYTICS,
    { name: 'Clients', href: '/dashboard/assistance/clients', icon: FiBriefcase },
    { name: 'Settings', href: '/dashboard/assistance/settings', icon: FiSettings },
  ],
};

/** Préfixes d'URL autorisés par rôle (l'API applique aussi ses propres contrôles). */
const ALLOWED: Record<Role, string[]> = {
  superadmin: ['/dashboard'],
  commercial: ['/dashboard/commercial', '/dashboard/analytics'],
  assistance: ['/dashboard/assistance', '/dashboard/analytics', '/dashboard/commercial/forms/responses'],
};

const startsWithPath = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export const isRole = (value: string | null): value is Role => value !== null && value in ROLE_HOME;

export function canAccess(role: Role, path: string) {
  return ALLOWED[role].some((prefix) => startsWithPath(path, prefix));
}

/** Lien actif : celui dont le préfixe correspondant est le plus long. */
export function activeItem(role: Role, path: string): NavItem | undefined {
  let best: { item: NavItem; length: number } | undefined;
  for (const item of NAV[role]) {
    for (const prefix of [item.href, ...(item.match ?? [])]) {
      if (startsWithPath(path, prefix) && (!best || prefix.length > best.length)) {
        best = { item, length: prefix.length };
      }
    }
  }
  return best?.item;
}
