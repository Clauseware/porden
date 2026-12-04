import type { SQL } from 'bun';
import { reportError } from './observability/logger';
import { startOrganizationApi } from './start';

async function main() {
  let client: SQL | undefined;
  try {
    const api = await startOrganizationApi();
    client = api.client;
    const { config, app } = api;
    // The model route may wait up to 20 s for OpenRouter and 60 s for a Groq rate limit before
    // sending a byte; Bun's default 10 s idle timeout would drop that connection.
    const server = Bun.serve({
      hostname: config.host,
      port: config.port,
      idleTimeout: 120,
      fetch: app.fetch,
    });
    console.log(
      `Porden ${config.role} API on http://${config.host}:${server.port}; public origin ${config.origin}`,
    );
    const database = client;
    async function shutdown() {
      await server.stop();
      await database.close();
      process.exit(0);
    }
    for (const signal of ['SIGINT', 'SIGTERM'] as const)
      process.on(signal, () => {
        void shutdown().catch((error) => {
          reportError('shutdown', error);
          process.exit(1);
        });
      });
  } catch (error) {
    reportError('startup', error);
    if (client) await client.close().catch((cause) => reportError('startup cleanup', cause));
    process.exitCode = 1;
  }
}
await main();
