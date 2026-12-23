'use client';

import { PublicConfig } from '@porden/contracts';
import { useEffect, useId, useState } from 'react';
import {
  clearVisitorModel,
  readVisitorModel,
  routerProblem,
  saveVisitorModel,
  type VisitorModel,
} from './visitor-model';

type Note = { tone: 'ok' | 'error'; text: string };

const modelPresets = [
  { label: 'OpenRouter', router: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { label: 'OpenAI', router: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
] as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function publishedRouter() {
  const response = await fetch('/agent-manifest.json');
  if (!response.ok) return '';
  const manifest: unknown = await response.json();
  if (!isObject(manifest) || !isObject(manifest.llm_router)) return '';
  const router = manifest.llm_router.byok_router;
  return typeof router === 'string' ? router : '';
}

async function siteModel() {
  const response = await fetch('/api/config');
  if (!response.ok) return '';
  const config = PublicConfig.safeParse(await response.json());
  return config.success ? config.data.openrouterModel : '';
}

export default function ModelAccess() {
  const id = useId();
  const [active, setActive] = useState<VisitorModel | null>(null);
  const [ready, setReady] = useState(false);
  const [router, setRouter] = useState('');
  const [model, setModel] = useState('');
  const [key, setKey] = useState('');
  const [note, setNote] = useState<Note | null>(null);

  useEffect(() => {
    let current = true;
    Promise.all([readVisitorModel(), publishedRouter(), siteModel()]).then(
      ([stored, defaultRouter, defaultModel]) => {
        if (!current) return;
        setActive(stored);
        setRouter(stored?.router ?? defaultRouter);
        setModel(stored?.model ?? defaultModel);
        setReady(true);
      },
      () => {
        if (!current) return;
        setNote({
          tone: 'error',
          text: 'This page could not load the model settings. Reload the page to try again.',
        });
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
    const problem = routerProblem(setup.router);
    if (problem !== null) return setNote({ tone: 'error', text: problem });
    if (!setup.model) return setNote({ tone: 'error', text: 'Enter the model to use.' });
    if (!setup.key) return setNote({ tone: 'error', text: 'Enter your API key.' });
    try {
      await saveVisitorModel(setup);
    } catch {
      return setNote({
        tone: 'error',
        text: 'This tab could not keep your key, so your key is not in use. Check that the browser allows site storage.',
      });
    }
    setActive(setup);
    setRouter(setup.router);
    setModel(setup.model);
    setKey('');
    setNote({ tone: 'ok', text: 'The assistant in this tab now uses your key.' });
  }

  async function remove() {
    try {
      await clearVisitorModel();
    } catch {
      return setNote({
        tone: 'error',
        text: 'This tab could not remove your key. Close this tab to remove it.',
      });
    }
    setActive(null);
    setKey('');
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
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label htmlFor={`${id}-preset`}>Provider preset</label>
        <select
          id={`${id}-preset`}
          defaultValue=""
          onChange={(event) => {
            const preset = modelPresets.find((item) => item.label === event.target.value);
            if (!preset) return;
            setRouter(preset.router);
            setModel(preset.model);
          }}
        >
          <option value="">Choose a provider</option>
          {modelPresets.map((preset) => (
            <option key={preset.label} value={preset.label}>
              {preset.label}
            </option>
          ))}
        </select>
        <label htmlFor={`${id}-router`}>Router base URL</label>
        <input
          id={`${id}-router`}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          maxLength={300}
          value={router}
          onChange={(event) => setRouter(event.target.value)}
        />
        <label htmlFor={`${id}-model`}>Model</label>
        <input
          id={`${id}-model`}
          autoComplete="off"
          spellCheck={false}
          maxLength={200}
          value={model}
          onChange={(event) => setModel(event.target.value)}
        />
        <label htmlFor={`${id}-key`}>API key</label>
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
          Your key stays in this browser tab. Your browser sends it only to the router above, never
          to this site or to the other organization. Close the tab to remove it.
        </p>
        <div className="actions">
          <button type="submit" disabled={!ready}>
            {active ? 'Replace my key' : 'Use my key'}
          </button>
          {active && (
            <button type="button" className="secondary" onClick={() => void remove()}>
              Remove my key
            </button>
          )}
        </div>
      </form>
      {note && <p role={note.tone === 'error' ? 'alert' : 'status'}>{note.text}</p>}
    </details>
  );
}
