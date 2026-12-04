import type { SQL } from 'bun';
import { reportError } from './observability/logger';
import { startPlatformApi } from './start';

async function main() {
  let client: SQL | undefined;
  try {
    const api = await startPlatformApi();
    client = api.client;
    const { config, app } = api;
    const server = Bun.serve({ hostname: config.host, port: config.port, fetch: app.fetch });
    console.log(`Porden platform API on http://${config.host}:${server.port}`);
    const database = client;
    for (const signal of ['SIGINT', 'SIGTERM'] as const)
      process.on(signal, () => {
        void (async () => {
          await server.stop();
          await database.close();
          process.exit(0);
        })().catch((error) => {
          reportError('platform shutdown', error);
          process.exit(1);
        });
      });
  } catch (error) {
    reportError('platform startup', error);
    await client?.close().catch((cause) => reportError('platform cleanup', cause));
    process.exitCode = 1;
  }
}
await main();
