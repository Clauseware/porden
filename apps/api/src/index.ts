// Local development: the platform, merchant and courier APIs in one Bun server.
import { reportError } from './observability/logger';
import { startApis } from './start';

try {
  const api = await startApis(process.env);
  // The model route may wait up to 20 s for OpenRouter and 60 s for a fallback rate limit before
  // sending a byte; Bun's default 10 s idle timeout would drop that connection.
  const server = Bun.serve({
    hostname: api.config.host,
    port: api.config.port,
    idleTimeout: 120,
    fetch: api.fetch,
  });
  console.log(
    `Porden API on http://${api.config.host}:${server.port} (merchant at /merchant, courier at /courier)`,
  );
  for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.on(signal, () => {
      void (async () => {
        await server.stop();
        await api.close();
        process.exit(0);
      })().catch((error) => {
        reportError('shutdown', error);
        process.exit(1);
      });
    });
} catch (error) {
  reportError('startup', error);
  process.exitCode = 1;
}
