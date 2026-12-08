import { Suspense } from 'react';
import Dashboard from '@/features/handoffs/components/dashboard';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <Dashboard initialId={id} />
    </Suspense>
  );
}
