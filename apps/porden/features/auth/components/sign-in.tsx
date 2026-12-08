'use client';
import { CircleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useSignIn } from '../hooks/use-sign-in';

/** Signed-out page: the two halves of the Porden mark join on load above a single centred form. */
export function SignIn({ next }: { next: string }) {
  const { busy, error, submit, demo } = useSignIn(next);
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <svg
          className="mx-auto size-20 text-primary"
          viewBox="0 0 32 32"
          fill="currentColor"
          aria-hidden="true"
        >
          <path className="seal-piece-b" d="M2 30V20A10 10 0 0 1 12 10H14V20H10V30Z" />
          <path
            className="seal-piece-a"
            d="M14 2H20A10 10 0 0 1 30 12A10 10 0 0 1 20 22H14V17H20V10H14Z"
          />
        </svg>
        <div className="seal-copy">
          <h1 className="font-heading mt-8 text-balance text-center font-bold text-4xl tracking-tight">
            Sign in to Porden
          </h1>
          <p className="mt-3 text-center text-muted-foreground">
            Review and decide your organization&apos;s handoffs.
          </p>
          {error && (
            <Alert variant="error" role="alert" className="mt-10">
              <CircleAlert aria-hidden="true" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="mt-10 space-y-3">
            <Button
              type="button"
              className="w-full"
              size="xl"
              loading={busy === 'demo'}
              disabled={busy !== null}
              onClick={() => void demo()}
            >
              Sign in as the demo approver
            </Button>
            <p className="text-center text-muted-foreground text-sm">
              No password. You approve handoffs for the demo merchant.
            </p>
          </div>
          <p className="mt-10 text-center text-muted-foreground text-sm">
            Or sign in with your account.
          </p>
          <form action={submit} className="mt-4 space-y-5">
            <Field>
              <FieldLabel>Login</FieldLabel>
              <Input name="login" size="lg" autoComplete="username" required maxLength={200} />
            </Field>
            <Field>
              <FieldLabel>Password</FieldLabel>
              <Input
                name="password"
                type="password"
                size="lg"
                autoComplete="current-password"
                required
                maxLength={256}
              />
            </Field>
            <Button
              type="submit"
              variant="outline"
              className="w-full"
              size="xl"
              loading={busy === 'form'}
              disabled={busy !== null}
            >
              Sign in
            </Button>
          </form>
          <p className="mt-8 text-center text-muted-foreground text-sm">
            Accounts are issued by your organization&apos;s Porden administrator.
          </p>
        </div>
      </div>
    </main>
  );
}
