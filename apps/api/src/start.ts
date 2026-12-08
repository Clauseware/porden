// Starts the platform, merchant and courier APIs from one environment and joins them with
// apiRouter. Used by the local Bun server (index.ts) and the Vercel entry (../server.ts).
import { SQL } from 'bun';
import { loadConfig } from './config';
import { loadPlatformConfig } from './platform-config';
import { signer } from './security';
import { reportError } from './observability/logger';
import { store } from './db/store';
import { createApp } from './app';
import { handoffService } from './services/handoffs';
import { platformAuth } from './platform-auth';
import { createPlatformApp } from './platform-app';
import { apiRouter, type OrganizationRole } from './router';

type Environment = Record<string, string | undefined>;

// Organization settings that both demo organizations share. Every other organization setting is
// read only from its MERCHANT_ or COURIER_ name, so the two can never share a database by mistake.
const sharedOrganizationSettings = [
  'PARTNER_SECRET',
  'FALLBACK_LLM_BASE_URL',
  'FALLBACK_LLM_API_KEY',
  'FALLBACK_LLM_MODEL',
  'OPENROUTER_API_KEY',
  'OPENROUTER_MODEL',
  'PORDEN_API_ORIGIN',
  'NSDEPLOY_RUNTIME_PATH',
] as const;

/** The environment that loadConfig reads for one organization, built from the combined one. */
export function organizationEnv(env: Environment, role: OrganizationRole): Environment {
  const prefix = `${role.toUpperCase()}_`,
    peer = role === 'merchant' ? 'COURIER_' : 'MERCHANT_';
  return {
    ...Object.fromEntries(sharedOrganizationSettings.map((name) => [name, env[name]])),
    ...Object.fromEntries(
      Object.entries(env)
        .filter(([name]) => name.startsWith(prefix))
        .map(([name, value]) => [name.slice(prefix.length), value]),
    ),
    ORGANIZATION_ROLE: role,
    PEER_ORIGIN: env[`${peer}PUBLIC_ORIGIN`],
    PORDEN_PEER_ORGANIZATION_ID: env[`${peer}PORDEN_ORGANIZATION_ID`],
  };
}

async function withClient<T>(databaseUrl: string, build: (client: SQL) => Promise<T>) {
  // Drizzle serializes JSON itself; prepared Bun JSONB parameters would encode it twice.
  const client = new SQL({ url: databaseUrl, prepare: false });
  try {
    return { client, ...(await build(client)) };
  } catch (error) {
    await client.close().catch((cause) => reportError('startup cleanup', cause));
    throw error;
  }
}

/** The merchant or courier API. Fails if the database is not migrated for this role. */
async function startOrganizationApi(env: Environment) {
  const config = loadConfig(env),
    signing = signer(config);
  return withClient(config.databaseUrl, async (client) => {
    const db = store(client, config, signing);
    await db.ready();
    if (!(await Bun.file(`${config.runtimePath}/engine.js`).exists()))
      throw Error('Pinned official nsDeploy runtime missing');
    return { app: createApp(config, db, signing) };
  });
}

/** The platform API. Fails if the platform database is not migrated. */
async function startPlatformApi(env: Environment) {
  const config = loadPlatformConfig(env),
    signing = signer(config);
  return withClient(config.databaseUrl, async (client) => {
    const db = handoffService(client, signing);
    await db.ready();
    return { config, app: createPlatformApp(config, db, platformAuth(client, config), signing) };
  });
}

/** All three APIs behind one fetch handler. If one fails to start, the others are closed. */
export async function startApis(env: Environment) {
  const results = await Promise.allSettled([
    startPlatformApi(env),
    startOrganizationApi(organizationEnv(env, 'merchant')),
    startOrganizationApi(organizationEnv(env, 'courier')),
  ]);
  const [platform, merchant, courier] = results;
  if (
    platform.status === 'fulfilled' &&
    merchant.status === 'fulfilled' &&
    courier.status === 'fulfilled'
  ) {
    const clients = [platform.value.client, merchant.value.client, courier.value.client];
    return {
      config: platform.value.config,
      fetch: apiRouter(platform.value.app.fetch, {
        merchant: merchant.value.app.fetch,
        courier: courier.value.app.fetch,
      }),
      close: () => Promise.all(clients.map((client) => client.close())),
    };
  }
  const names = ['platform', 'merchant', 'courier'];
  await Promise.all(
    results.map(async (result, index) => {
      if (result.status === 'rejected') reportError(`${names[index]} startup`, result.reason);
      else
        await result.value.client.close().catch((cause) => reportError('startup cleanup', cause));
    }),
  );
  throw new Error('Porden API startup failed');
}
