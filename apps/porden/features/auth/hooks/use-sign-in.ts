'use client';
import { useState } from 'react';
import { ErrorResponse } from '@porden/contracts';
import { getErrorMessage, PordenError } from '@porden/sdk';
import { apiClient } from '@/lib/api-client';

/** Signs in, then opens `next` with a full navigation so the proxy sees the new session. */
export function useSignIn(next: string) {
  const [busy, setBusy] = useState<'form' | 'demo' | null>(null);
  const [error, setError] = useState('');

  async function run(kind: 'form' | 'demo', signIn: () => Promise<unknown>) {
    setBusy(kind);
    setError('');
    try {
      await signIn();
    } catch (cause) {
      setError(
        cause instanceof PordenError && cause.status === 404
          ? 'The demo approver is not available on this server. Sign in with your account.'
          : getErrorMessage(cause),
      );
      setBusy(null);
      return;
    }
    window.location.assign(next);
  }

  function submit(form: FormData) {
    return run('form', () =>
      apiClient.signIn({
        login: String(form.get('login')),
        password: String(form.get('password')),
      }),
    );
  }

  /** Demo only: the server signs in as its configured demo approver, without a password. */
  function demo() {
    return run('demo', async () => {
      const response = await fetch('/api/v1/session/demo', { method: 'POST' });
      if (response.ok) return;
      const body = ErrorResponse.safeParse(await response.json().catch(() => null));
      throw new PordenError(
        body.success ? body.data.error.code : 'HTTP_ERROR',
        response.status,
        body.success ? body.data.error.requestId : undefined,
      );
    });
  }

  return { busy, error, submit, demo };
}
