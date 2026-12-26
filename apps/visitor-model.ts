// A visitor's own model key (BYOK), kept by the nsDeploy runtime in this tab's sessionStorage.
// It must only ever be sent to the chosen router, never to this site or the peer site.
export type VisitorModel = { key: string; router: string; model: string };

/** Sent on `window` when the key in this tab changes, so every panel shows the current one. */
export const VISITOR_MODEL_CHANGED = 'porden:visitor-model';

const load = (file: string): Promise<unknown> =>
  import(/* webpackIgnore: true */ /* @vite-ignore */ `/runtime/${file}`);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function tabStorage() {
  const runtime = await load('byok.js');
  if (
    !isObject(runtime) ||
    typeof runtime.loadTabByokSetup !== 'function' ||
    typeof runtime.saveTabByokSetup !== 'function'
  )
    throw new Error('RUNTIME_UNAVAILABLE');
  return { read: runtime.loadTabByokSetup, write: runtime.saveTabByokSetup };
}

export function routerProblem(router: string): string | null {
  if (!URL.canParse(router))
    return 'Enter the full API address, for example https://api.example.com/v1.';
  const url = new URL(router);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:'))
    return 'The API address must use https.';
  if (url.username || url.password || url.search || url.hash)
    return 'The API address must not contain credentials or parameters.';
  if (url.origin === location.origin)
    return 'Do not send your key to this site. Enter the API address of your model provider.';
  return null;
}

export async function readVisitorModel(): Promise<VisitorModel | null> {
  const { read } = await tabStorage();
  // null: profiles saved by other nsDeploy pages are ignored. Only a setup applied in this tab counts.
  const setup: unknown = read(null);
  if (!isObject(setup)) return null;
  const { key, router, model } = setup;
  if (typeof key !== 'string' || typeof router !== 'string' || typeof model !== 'string')
    return null;
  if (!key || !model || routerProblem(router) !== null) return null;
  return { key, router, model };
}

export async function saveVisitorModel(setup: VisitorModel) {
  const { write } = await tabStorage();
  write(setup);
  // The runtime drops a setup it could not store completely, so read it back.
  if ((await readVisitorModel()) === null) throw new Error('STORAGE_UNAVAILABLE');
  window.dispatchEvent(new Event(VISITOR_MODEL_CHANGED));
}

export async function clearVisitorModel() {
  const { write } = await tabStorage();
  write(null);
  window.dispatchEvent(new Event(VISITOR_MODEL_CHANGED));
}
