'use client';

import { useParams } from 'next/navigation';
import FormBuilder from '@/components/form-builder/FormBuilder';

export default function EditFormPage() {
  const params = useParams();
  const formId = Array.isArray(params.formId) ? params.formId[0] : params.formId;

  if (!formId) return <p className="mt-10 text-center text-red-600">Missing form id in the URL.</p>;
  return <FormBuilder formId={formId} />;
}
