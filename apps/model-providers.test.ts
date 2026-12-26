import { expect, test } from 'bun:test';
import { modelProviders, providerRequestBody } from './model-providers';

test('a listed model gets its provider settings and nothing else changes', () => {
  const body = JSON.stringify({ model: 'deepseek-flash', messages: [], tools: [] });
  expect(
    JSON.parse(providerRequestBody('https://api.deepseek.com/chat/completions', body)),
  ).toEqual({ model: 'deepseek-flash', messages: [], tools: [], thinking: { type: 'disabled' } });
  expect(providerRequestBody('https://shop.example/api/llm/chat/completions', body)).toBe(body);
  const other = JSON.stringify({ model: 'not-listed', messages: [] });
  expect(providerRequestBody('https://api.deepseek.com/chat/completions', other)).toBe(other);
});

test('each provider is an https address with distinct models', () => {
  expect(new Set(modelProviders.map((item) => item.name)).size).toBe(modelProviders.length);
  for (const provider of modelProviders) {
    expect(provider.router).toMatch(/^https:\/\/.*[^/]$/);
    expect(new Set(provider.models.map((item) => item.id)).size).toBe(provider.models.length);
  }
});
