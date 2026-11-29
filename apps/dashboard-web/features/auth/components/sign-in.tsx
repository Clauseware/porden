import { Bricolage_Grotesque } from 'next/font/google';
import { CircleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** The landing site's display face, used only for the sign-in heading. */
const display = Bricolage_Grotesque({ subsets: ['latin'], weight: ['700'] });

/** Signed-out page: the two halves of the Porden mark join on load above a single centred form. */
export function SignIn({
  busy,
  error,
  onSubmit,
}: {
  busy: boolean;
  error: string;
  onSubmit: (form: FormData) => void;
}) {
  return (
    <main className="flex flex-1 items-center justify-center py-12">
      <div className="w-full max-w-sm">
        <svg
          className="mx-auto h-20 w-auto text-primary"
          viewBox="0 0 64 60"
          fill="currentColor"
          aria-hidden="true"
        >
          <path className="seal-piece-a" d="M33 0H45A19 19 0 0 1 45 38H43V14H33Z" />
          <path
            className="seal-piece-b"
            d="M0 31A14 14 0 0 1 14 17H39V38H20V56A4 4 0 0 1 16 60H4A4 4 0 0 1 0 56Z"
          />
        </svg>
        <div className="seal-copy">
          <h1
            className={cn(
              display.className,
              'mt-8 text-balance text-center font-bold text-4xl tracking-tight',
            )}
          >
            Sign in to Porden
          </h1>
          <p className="mt-3 text-center text-muted-foreground">
            Review and decide your organization&apos;s handoffs.
          </p>
          <form action={onSubmit} className="mt-10 space-y-5">
            {error && (
              <Alert variant="error" role="alert">
                <CircleAlert aria-hidden="true" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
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
            <Button type="submit" className="w-full" size="xl" loading={busy}>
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
