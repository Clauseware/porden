import { Origin } from '@porden/contracts';
import { z } from 'zod';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signingKeySource } from './security';

export type Config = ReturnType<typeof loadConfig>;
export function loadConfig(env: Record<string, string | undefined> = process.env) {
  function required(name: string) {
    const value = env[name];
    if (!value)
      throw Object.assign(new Error(`${name} is required`), {
        code: 'CONFIGURATION_INVALID',
        configurationField: name,
      });
    return value;
  }
  const role = required('ORGANIZATION_ROLE');
  if (role !== 'merchant' && role !== 'courier')
    throw new Error('ORGANIZATION_ROLE must be merchant or courier');
  const origin = Origin.parse(required('PUBLIC_ORIGIN'));
  const peerOrigin = Origin.parse(required('PEER_ORIGIN'));
  if (origin === peerOrigin) throw new Error('Organizations must have different origins');
  const databaseUrl = required('DATABASE_URL');
  if (!['postgres:', 'postgresql:'].includes(new URL(databaseUrl).protocol))
    throw new Error('PostgreSQL is required');
  const sessionSecret = required('SESSION_SECRET');
  const partnerSecret = required('PARTNER_SECRET');
  if (sessionSecret.length < 32 || partnerSecret.length < 32)
    throw new Error('Secrets must have at least 32 characters');
  const platformConfigured = [
    'PORDEN_API_ORIGIN',
    'PORDEN_INTEGRATION_TOKEN',
    'PORDEN_ORGANIZATION_ID',
    'PORDEN_PEER_ORGANIZATION_ID',
  ].some((name) => env[name]);
  const platform = platformConfigured
    ? {
        origin: Origin.parse(required('PORDEN_API_ORIGIN')),
        token: required('PORDEN_INTEGRATION_TOKEN'),
        organizationId: z.uuid().parse(required('PORDEN_ORGANIZATION_ID')),
        peerOrganizationId: z.uuid().parse(required('PORDEN_PEER_ORGANIZATION_ID')),
      }
    : undefined;
  if (
    platform &&
    (platform.token.length < 16 ||
      platform.token.length > 256 ||
      !/^[A-Za-z0-9_-]+$/.test(platform.token) ||
      platform.organizationId === platform.peerOrganizationId)
  )
    throw new Error('Invalid platform integration configuration');
  // The fallback for the OpenRouter model route: any OpenAI-compatible chat API, for example Groq,
  // Gemini or NVIDIA. The key is sent only to this base URL, so it must use https.
  const fallbackBaseUrl = required('FALLBACK_LLM_BASE_URL').replace(/\/$/, '');
  const base = URL.canParse(fallbackBaseUrl) ? new URL(fallbackBaseUrl) : undefined;
  if (
    !base ||
    base.protocol !== 'https:' ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  )
    throw Object.assign(new Error('FALLBACK_LLM_BASE_URL must be a plain https URL'), {
      code: 'CONFIGURATION_INVALID',
      configurationField: 'FALLBACK_LLM_BASE_URL',
    });
  const fallback = {
    name: base.host,
    url: `${fallbackBaseUrl}/chat/completions`,
    key: required('FALLBACK_LLM_API_KEY'),
    model: required('FALLBACK_LLM_MODEL'),
  };
  return {
    role,
    platform,
    origin,
    peerOrigin,
    databaseUrl,
    sessionSecret,
    partnerSecret,
    ...signingKeySource(
      { name: 'SIGNING_KEY_BASE64', value: env.SIGNING_KEY_BASE64 },
      { name: 'SIGNING_KEY_PATH', value: env.SIGNING_KEY_PATH },
    ),
    keyId: env.SIGNING_KEY_ID || `porden-${role}-v1`,
    // Optional JSON file {keys:[public JWK]} of retired keys kept published for old receipts.
    retiredKeysPath: env.SIGNING_RETIRED_KEYS_PATH
      ? resolve(env.SIGNING_RETIRED_KEYS_PATH)
      : undefined,
    // Found from this file, not the working directory, which differs between Bun, Docker and Vercel.
    runtimePath: env.NSDEPLOY_RUNTIME_PATH
      ? resolve(env.NSDEPLOY_RUNTIME_PATH)
      : fileURLToPath(new URL('../../../vendor/nsdeploy/nsdeploy/runtime', import.meta.url)),
    openrouterKey: env.OPENROUTER_API_KEY || env.openrouter_api_key || '',
    model: env.OPENROUTER_MODEL || env.openrouter_model || '',
    fallback,
  } as const;
}
