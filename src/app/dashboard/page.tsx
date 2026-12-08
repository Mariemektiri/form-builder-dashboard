'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ROLE_HOME } from '@/config/navigation';
import { readSession } from '@/lib/session';

// /dashboard renvoie vers l'accueil du rôle connecté.
export default function DashboardIndex() {
  const router = useRouter();
  useEffect(() => {
    const session = readSession();
    router.replace(session ? ROLE_HOME[session.role] : '/login');
  }, [router]);
  return null;
}
