import { resolve } from 'node:path';
import { z } from 'zod';
import { Origin } from '@porden/contracts';
import { signingKeySource } from './security';

export const PlatformEnvironment = z.object({
  PORDEN_DATABASE_URL: z
    .url()
    .refine((value) => ['postgres:', 'postgresql:'].includes(new URL(value).protocol)),
  PORDEN_PUBLIC_ORIGIN: Origin,
  PORDEN_ALLOWED_ORIGINS: z
    .string()
    .transform((value) => value.split(','))
    .pipe(z.array(Origin).min(1)),
  PORDEN_SESSION_SECRET: z.string().min(32),
  PORDEN_SIGNING_KEY_PATH: z.string().min(1).optional(),
  PORDEN_SIGNING_KEY_BASE64: z.string().min(1).optional(),
  PORDEN_SIGNING_KEY_ID: z.string().min(1).default('porden-platform-v1'),
  PORDEN_SIGNING_RETIRED_KEYS_PATH: z.string().min(1).optional(),
  // Optional: the login of a human principal that anyone may sign in as with one click (demo only).
  PORDEN_DEMO_LOGIN: z.string().trim().min(1).max(200).optional(),
  PORDEN_PORT: z.coerce.number().int().min(1).max(65535).default(5300),
  PORDEN_HOST: z.string().min(1).default('127.0.0.1'),
});
export function loadPlatformConfig(env: Record<string, string | undefined> = process.env) {
  const parsed = PlatformEnvironment.safeParse(env);
  if (!parsed.success)
    throw Object.assign(new Error('Invalid platform configuration'), {
      code: 'CONFIGURATION_INVALID',
      configurationField: parsed.error.issues[0]?.path[0],
    });
  const value = parsed.data;
  if (!value.PORDEN_ALLOWED_ORIGINS.includes(value.PORDEN_PUBLIC_ORIGIN))
    throw Object.assign(new Error('Dashboard origin must be allowed'), {
      code: 'CONFIGURATION_INVALID',
      configurationField: 'PORDEN_ALLOWED_ORIGINS',
    });
  return {
    databaseUrl: value.PORDEN_DATABASE_URL,
    origin: value.PORDEN_PUBLIC_ORIGIN,
    allowedOrigins: value.PORDEN_ALLOWED_ORIGINS,
    sessionSecret: value.PORDEN_SESSION_SECRET,
    ...signingKeySource(
      { name: 'PORDEN_SIGNING_KEY_BASE64', value: value.PORDEN_SIGNING_KEY_BASE64 },
      { name: 'PORDEN_SIGNING_KEY_PATH', value: value.PORDEN_SIGNING_KEY_PATH },
    ),
    keyId: value.PORDEN_SIGNING_KEY_ID,
    retiredKeysPath: value.PORDEN_SIGNING_RETIRED_KEYS_PATH
      ? resolve(value.PORDEN_SIGNING_RETIRED_KEYS_PATH)
      : undefined,
    demoLogin: value.PORDEN_DEMO_LOGIN,
    port: value.PORDEN_PORT,
    host: value.PORDEN_HOST,
  };
}
export type PlatformConfig = ReturnType<typeof loadPlatformConfig>;
