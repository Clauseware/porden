'use client';

import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  clearVisitorModel,
  readVisitorModel,
  routerProblem,
  saveVisitorModel,
  VISITOR_MODEL_CHANGED,
  type VisitorModel,
} from './visitor-model';
import { modelProviders } from './model-providers';

type Note = { tone: 'ok' | 'error'; text: string };

const OTHER = 'other';

/** Provider, model and key. Only "Other provider" needs typing. Saving keeps them in this tab only. */
export function KeyForm({
  submitLabel,
  onSaved,
  children,
}: {
  submitLabel: string;
  onSaved: () => void;
  children?: ReactNode;
}) {
  const id = useId();
  const [ready, setReady] = useState(false);
  const [router, setRouter] = useState<string>(modelProviders[0].router);
  const [model, setModel] = useState<string>(modelProviders[0].models[0].id);
  const [other, setOther] = useState(false);
  const [key, setKey] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    readVisitorModel().then(
      (stored) => {
        if (!current) return;
        if (stored) {
          setRouter(stored.router);
          setModel(stored.model);
          setOther(
            !modelProviders.some(
              (item) =>
                item.router === stored.router &&
                item.models.some((entry) => entry.id === stored.model),
            ),
          );
        }
        setReady(true);
      },
      () => {
        if (current)
          setProblem('This page could not load the model settings. Reload the page to try again.');
      },
    );
    return () => {
      current = false;
    };
  }, []);

  async function save() {
    const setup = {
      key: key.trim(),
      router: router.trim().replace(/\/$/, ''),
      model: model.trim(),
    };
    const invalid = routerProblem(setup.router);
    if (invalid !== null) return setProblem(invalid);
    if (!setup.model) return setProblem('Enter the model name.');
    if (!setup.key) return setProblem('Enter your API key.');
    try {
      await saveVisitorModel(setup);
    } catch {
      return setProblem(
        'This tab could not keep your key, so your key is not in use. Check that the browser allows site storage.',
      );
    }
    setRouter(setup.router);
    setModel(setup.model);
    setKey('');
    setProblem(null);
    onSaved();
  }

  const provider = other ? undefined : modelProviders.find((item) => item.router === router);

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label htmlFor={`${id}-provider`}>Provider</label>
        <select
          id={`${id}-provider`}
          value={provider?.name ?? OTHER}
          onChange={(event) => {
            const next = modelProviders.find((item) => item.name === event.target.value);
            setOther(!next);
            setRouter(next?.router ?? '');
            setModel(next?.models[0].id ?? '');
          }}
        >
          {modelProviders.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name}
            </option>
          ))}
          <option value={OTHER}>Other provider</option>
        </select>
        {provider ? (
          <>
            <label htmlFor={`${id}-model`}>Model</label>
            <select
              id={`${id}-model`}
              value={model}
              onChange={(event) => setModel(event.target.value)}
            >
              {provider.models.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </>
        ) : (
          <>
            <label htmlFor={`${id}-router`}>API address</label>
            <input
              id={`${id}-router`}
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              maxLength={300}
              placeholder="https://api.example.com/v1"
              value={router}
              onChange={(event) => setRouter(event.target.value)}
            />
            <label htmlFor={`${id}-model-name`}>Model name</label>
            <input
              id={`${id}-model-name`}
              autoComplete="off"
              spellCheck={false}
              maxLength={200}
              value={model}
              onChange={(event) => setModel(event.target.value)}
            />
            <p className="hint">Use an address that accepts OpenAI-style chat requests.</p>
          </>
        )}
        <label htmlFor={`${id}-key`}>{provider ? `${provider.name} API key` : 'API key'}</label>
        <input
          id={`${id}-key`}
          type="password"
          autoComplete="off"
          spellCheck={false}
          maxLength={400}
          value={key}
          onChange={(event) => setKey(event.target.value)}
          aria-describedby={`${id}-hint`}
        />
        <p className="hint" id={`${id}-hint`}>
          Your key stays in this browser tab. Your browser sends it only to{' '}
          {provider?.name ?? 'the address above'}, never to this site or to the other organization.
          Close the tab to remove it.
        </p>
        <div className="actions">
          <button type="submit" disabled={!ready}>
            {submitLabel}
          </button>
          {children}
        </div>
      </form>
      {problem && <p role="alert">{problem}</p>}
    </>
  );
}

export default function ModelAccess() {
  const [active, setActive] = useState<VisitorModel | null>(null);
  const [note, setNote] = useState<Note | null>(null);

  // The key can also change in the key dialog, so the panel reads it again on each change.
  useEffect(() => {
    let current = true;
    const read = () =>
      readVisitorModel().then(
        (stored) => {
          if (current) setActive(stored);
        },
        () => {
          if (current)
            setNote({
              tone: 'error',
              text: 'This page could not load the model settings. Reload the page to try again.',
            });
        },
      );
    void read();
    window.addEventListener(VISITOR_MODEL_CHANGED, read);
    return () => {
      current = false;
      window.removeEventListener(VISITOR_MODEL_CHANGED, read);
    };
  }, []);

  async function remove() {
    try {
      await clearVisitorModel();
    } catch {
      return setNote({
        tone: 'error',
        text: 'This tab could not remove your key. Close this tab to remove it.',
      });
    }
    setNote({
      tone: 'ok',
      text: 'This tab no longer has your key. The assistant uses this site’s model again.',
    });
  }

  return (
    <details>
      <summary>Use your own model{active ? ': your key is in use' : ''}</summary>
      <p>
        {active
          ? `The assistant in this tab uses your key with ${new URL(active.router).host}, model ${active.model}.`
          : 'The assistant uses the model this site pays for. You can use your own key instead.'}
      </p>
      <KeyForm
        submitLabel={active ? 'Replace my key' : 'Use my key'}
        onSaved={() =>
          setNote({ tone: 'ok', text: 'The assistant in this tab now uses your key.' })
        }
      >
        {active && (
          <button type="button" className="secondary" onClick={() => void remove()}>
            Remove my key
          </button>
        )}
      </KeyForm>
      {note && <p role={note.tone === 'error' ? 'alert' : 'status'}>{note.text}</p>}
    </details>
  );
}
