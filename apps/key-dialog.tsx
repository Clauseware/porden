'use client';

import { runtimeError } from '@porden/sdk/delivery';
import { useEffect, useRef, useState } from 'react';
import { KeyForm } from './model-access';
import { addProviderSettings } from './model-providers';
import { readVisitorModel } from './visitor-model';

// The layout mounts one dialog. It registers itself here, so any page can ask for a key.
let askForKey: ((reason: string) => Promise<boolean>) | undefined;

/** Why the visitor's own key would help with this failure, or undefined when it would not. */
async function keyReason(error: unknown) {
  const failure = runtimeError(error);
  if (await readVisitorModel()) {
    const fromProvider = failure.code === 'HTTP_ERROR' || failure.code === 'INVALID_RESPONSE';
    return fromProvider && [401, 402, 403, 404, 429].includes(failure.status)
      ? `Your AI provider did not accept the request (HTTP ${failure.status}). Check the credit and the model for your key, or enter a different key.`
      : undefined;
  }
  if (['PROVIDER_CREDITS_EXHAUSTED', 'PROVIDER_RATE_LIMITED'].includes(failure.code))
    return 'This site’s free AI allowance is used up for now. Enter your own API key to continue.';
  if (failure.code.startsWith('PROVIDER_') && failure.code !== 'PROVIDER_REQUEST_REJECTED')
    return 'This site’s AI is not available now. Enter your own API key to continue.';
  return undefined;
}

/**
 * Runs one assistant step. When the site's model cannot answer, it asks the visitor for a key and
 * runs the step again. Use it only for steps that end before anything is submitted.
 */
export async function withVisitorKey<T>(
  run: () => Promise<T>,
  onAsk?: (reason: string) => void,
): Promise<T> {
  for (;;) {
    try {
      return await run();
    } catch (error) {
      const reason = await keyReason(error);
      if (reason === undefined || !askForKey) throw error;
      onAsk?.(reason);
      if (!(await askForKey(reason))) throw error;
    }
  }
}

export default function KeyDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<((saved: boolean) => void) | undefined>(undefined);
  const [reason, setReason] = useState<string | null>(null);

  useEffect(() => addProviderSettings(), []);

  useEffect(() => {
    askForKey = (text) =>
      new Promise((resolve) => {
        answer.current?.(false);
        answer.current = resolve;
        setReason(text);
        dialog.current?.showModal();
      });
    return () => {
      askForKey = undefined;
      answer.current?.(false);
    };
  }, []);

  function finish(saved: boolean) {
    const resolve = answer.current;
    answer.current = undefined;
    setReason(null);
    dialog.current?.close();
    resolve?.(saved);
  }

  return (
    <dialog
      ref={dialog}
      className="key-dialog"
      aria-labelledby="key-dialog-title"
      onClose={(event) => {
        // Escape closes the dialog without a button. A dialog that opened again is left alone.
        if (!event.currentTarget.open) finish(false);
      }}
    >
      <h2 id="key-dialog-title">Use your own API key</h2>
      {reason !== null && (
        <>
          <p>{reason}</p>
          <KeyForm submitLabel="Use my key and continue" onSaved={() => finish(true)}>
            <button type="button" className="secondary" onClick={() => finish(false)}>
              Not now
            </button>
          </KeyForm>
        </>
      )}
    </dialog>
  );
}
