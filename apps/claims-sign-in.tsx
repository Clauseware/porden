'use client';

import { PordenError } from '@porden/sdk';
import { createPordenClient, getErrorMessage } from '@porden/sdk/delivery';
import { useState, type FormEvent } from 'react';

type State = { state: 'idle' } | { state: 'working' } | { state: 'error'; message: string };

const SITE = { merchant: 'Merchant', courier: 'Courier' };

export default function ClaimsSignIn(props: {
  site: 'merchant' | 'courier';
  onSignedIn: () => void;
}) {
  const [client] = useState(() => createPordenClient());
  const [state, setState] = useState<State>({ state: 'idle' });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password'));
    setState({ state: 'working' });
    try {
      await client.signIn(password);
    } catch (cause) {
      const rejected = cause instanceof PordenError && cause.code === 'UNAUTHORIZED_ACTION';
      setState({
        state: 'error',
        message: rejected
          ? `That password is incorrect. Check the ${props.site} demo password and try again.`
          : getErrorMessage(cause),
      });
      return;
    }
    props.onSignedIn();
  }

  return (
    <form className="claims-step" onSubmit={submit}>
      <h2>Sign in to continue</h2>
      <label htmlFor="claims-password">{SITE[props.site]} demo password</label>
      <input
        id="claims-password"
        name="password"
        type="password"
        required
        maxLength={256}
        autoComplete="current-password"
        aria-invalid={state.state === 'error'}
        aria-describedby={state.state === 'error' ? 'claims-password-error' : undefined}
      />
      <button type="submit" disabled={state.state === 'working'}>
        {state.state === 'working' ? 'Signing in…' : 'Sign in'}
      </button>
      {state.state === 'error' && (
        <p className="notice danger" id="claims-password-error" role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}
