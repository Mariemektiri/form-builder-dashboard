import { isRole, type Role } from '@/config/navigation';

// La session vit dans sessionStorage (onglet courant) ; le JWT est vérifié par l'API.
export interface Session {
  role: Role;
  name: string | null;
}

export function readSession(): Session | null {
  if (typeof window === 'undefined') return null;
  const role = sessionStorage.getItem('userRole');
  if (!isRole(role) || !sessionStorage.getItem('userToken')) return null;
  return { role, name: sessionStorage.getItem('userName') };
}

export function saveSession(data: { token: string; role: string; fullName?: string }) {
  sessionStorage.setItem('userToken', data.token);
  sessionStorage.setItem('userRole', data.role);
  if (data.fullName) sessionStorage.setItem('userName', data.fullName);
  else sessionStorage.removeItem('userName');
}

export function clearSession() {
  for (const key of ['userToken', 'userRole', 'userName', 'pendingEmail']) sessionStorage.removeItem(key);
}
