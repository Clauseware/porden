// Builds each API from its environment: config, signing key, database client and Hono app.
// Used by the local Bun servers (index.ts, platform-index.ts) and the Vercel entry (../server.ts).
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
export async function startOrganizationApi() {
  const config = loadConfig(),
    signing = signer(config);
  return withClient(config.databaseUrl, async (client) => {
    const db = store(client, config, signing);
    await db.ready();
    if (!(await Bun.file(`${config.runtimePath}/engine.js`).exists()))
      throw Error('Pinned official nsDeploy runtime missing');
    return { config, app: createApp(config, db, signing) };
  });
}

/** The platform API. Fails if the platform database is not migrated. */
export async function startPlatformApi() {
  const config = loadPlatformConfig(),
    signing = signer(config);
  return withClient(config.databaseUrl, async (client) => {
    const db = handoffService(client, signing);
    await db.ready();
    return { config, app: createPlatformApp(config, db, platformAuth(client, config), signing) };
  });
}
