import { SignInPage } from '@/features/auth/components/sign-in-page';
import { safeNextPath } from '@/features/auth/redirect';

export const metadata = { title: 'Sign in · Porden' };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <SignInPage next={safeNextPath(next)} />;
}
