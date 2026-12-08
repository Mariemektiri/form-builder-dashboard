'use client';

import ClientForm from '@/components/clients/ClientForm';

export default function Page() {
  return <ClientForm doneHref="/dashboard/super-admin/clients" />;
}
