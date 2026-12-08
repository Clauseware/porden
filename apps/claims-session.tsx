'use client';

import { createPordenClient, getErrorMessage } from '@porden/sdk/delivery';
import { useEffect, useEffectEvent, useState } from 'react';

type State = { state: 'working' } | { state: 'error'; message: string };

// The demo has no password. A page without a session starts one, then loads again.
export default function ClaimsSession(props: { onStarted: () => void }) {
  const [client] = useState(() => createPordenClient());
  const [state, setState] = useState<State>({ state: 'working' });
  const [attempt, setAttempt] = useState(0);
  // The parent's callback changes on every render; only a retry starts another session.
  const started = useEffectEvent(() => props.onStarted());

  useEffect(() => {
    let current = true;
    client.startSession().then(
      () => {
        if (current) started();
      },
      (cause: unknown) => {
        if (current) setState({ state: 'error', message: getErrorMessage(cause) });
      },
    );
    return () => {
      current = false;
    };
  }, [client, attempt]);

  if (state.state === 'working') return <p role="status">Starting your demo session…</p>;
  return (
    <>
      <p className="notice danger" role="alert">
        {state.message}
      </p>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setState({ state: 'working' });
          setAttempt((value) => value + 1);
        }}
      >
        Try again
      </button>
    </>
  );
}
