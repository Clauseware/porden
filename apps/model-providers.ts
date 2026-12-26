// The providers and models that a visitor can choose with their own key. Each provider accepts
// OpenAI-style chat requests from a browser, and each model can call tools. Checked against the
// providers' documents on 2026-12-26.
//
// The nsDeploy runtime does not send a model's reasoning back with its tool calls. Some models
// refuse the next request without it, or refuse tools while reasoning is on. `request` holds the
// provider's own setting that turns reasoning off for them. Gemini is not listed, because its
// current models cannot turn reasoning off.
type Model = { name: string; id: string; request?: Record<string, unknown> };
type Provider = { name: string; router: string; models: readonly [Model, ...Model[]] };

export const modelProviders: readonly [Provider, ...Provider[]] = [
  {
    name: 'OpenRouter',
    router: 'https://openrouter.ai/api/v1',
    models: [
      { name: 'Nemotron 3.5 Super (free)', id: 'nvidia/nemotron-3.5-super-vl:free' },
      {
        name: 'DeepSeek V4.1 Flash',
        id: 'deepseek/deepseek-v4.1-flash',
        request: { reasoning: { enabled: false } },
      },
      { name: 'Claude Haiku 5.5', id: 'anthropic/claude-haiku-5.5' },
      { name: 'Mistral Small 4', id: 'mistralai/mistral-small-2603' },
    ],
  },
  {
    name: 'DeepSeek',
    router: 'https://api.deepseek.com',
    models: [
      {
        name: 'DeepSeek Flash',
        id: 'deepseek-flash',
        request: { thinking: { type: 'disabled' } },
      },
      {
        name: 'DeepSeek V4 Pro',
        id: 'deepseek-v4-pro',
        request: { thinking: { type: 'disabled' } },
      },
    ],
  },
  {
    name: 'OpenAI',
    router: 'https://api.openai.com/v1',
    models: [
      { name: 'GPT-6 Luna', id: 'gpt-6-luna', request: { reasoning_effort: 'none' } },
      { name: 'GPT-5.4 mini', id: 'gpt-5.4-mini', request: { reasoning_effort: 'none' } },
    ],
  },
  {
    name: 'Claude',
    router: 'https://api.anthropic.com/v1',
    models: [
      { name: 'Claude Haiku 5.5', id: 'claude-haiku-5-5' },
      { name: 'Claude Sonnet 5.6', id: 'claude-sonnet-5-6' },
    ],
  },
  {
    name: 'Groq',
    router: 'https://api.groq.com/openai/v1',
    models: [
      { name: 'GPT-OSS 120B', id: 'openai/gpt-oss-120b' },
      { name: 'GPT-OSS 20B', id: 'openai/gpt-oss-20b' },
    ],
  },
  {
    name: 'Mistral',
    router: 'https://api.mistral.ai/v1',
    models: [
      { name: 'Mistral Small 4', id: 'mistral-small-2603' },
      { name: 'Mistral Large 4', id: 'mistral-large-4-0' },
    ],
  },
];

/** Adds the chosen model's settings to a chat request. Every other request is returned unchanged. */
export function providerRequestBody(url: string, body: string) {
  const provider = modelProviders.find((item) => url === `${item.router}/chat/completions`);
  if (!provider) return body;
  const parsed: unknown = JSON.parse(body);
  if (typeof parsed !== 'object' || parsed === null || !('model' in parsed)) return body;
  const model = provider.models.find((item) => item.id === parsed.model);
  return model?.request ? JSON.stringify({ ...parsed, ...model.request }) : body;
}

/**
 * The runtime has no option for provider settings, so this page adds them as the request leaves.
 * Returns a function that restores the original fetch.
 */
export function addProviderSettings() {
  const original = window.fetch;
  window.fetch = Object.assign(
    (input: RequestInfo | URL, init?: RequestInit) =>
      typeof input === 'string' && typeof init?.body === 'string'
        ? original(input, { ...init, body: providerRequestBody(input, init.body) })
        : original(input, init),
    { preconnect: original.preconnect },
  );
  return () => {
    window.fetch = original;
  };
}
