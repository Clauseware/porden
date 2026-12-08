import { Suspense } from 'react';
import Dashboard from '@/features/handoffs/components/dashboard';

export default function Page() {
  // The list view reads its filters from the URL, which needs a Suspense boundary.
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}
