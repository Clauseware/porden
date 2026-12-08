'use client';
import { useState } from 'react';
import { getErrorMessage } from '@porden/sdk';
import { apiClient } from '@/lib/api-client';

/** Signs in, then opens `next` with a full navigation so the proxy sees the new session. */
export function useSignIn(next: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(form: FormData) {
    setBusy(true);
    setError('');
    try {
      await apiClient.signIn({
        login: String(form.get('login')),
        password: String(form.get('password')),
      });
    } catch (cause) {
      setError(getErrorMessage(cause));
      setBusy(false);
      return;
    }
    window.location.assign(next);
  }

  return { busy, error, submit };
}
