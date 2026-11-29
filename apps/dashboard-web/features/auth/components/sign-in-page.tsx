'use client';
import { useState } from 'react';
import { createHandoffClient, getErrorMessage } from '@porden/sdk';
import { SignIn } from './sign-in';

const client = createHandoffClient();

/** Signs in, then opens the page the visitor was sent here from. */
export function SignInPage({ next }: { next: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(form: FormData) {
    setBusy(true);
    setError('');
    try {
      await client.signIn({
        login: String(form.get('login')),
        password: String(form.get('password')),
      });
    } catch (cause) {
      setError(getErrorMessage(cause));
      setBusy(false);
      return;
    }
    // A full navigation, so the proxy sees the new session cookie.
    window.location.assign(next);
  }

  return <SignIn busy={busy} error={error} onSubmit={submit} />;
}
