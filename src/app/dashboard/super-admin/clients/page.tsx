'use client';

import ClientsTable from '@/components/clients/ClientsTable';

export default function Page() {
  return <ClientsTable newClientHref="/dashboard/super-admin/clients/new" canDelete />;
}
