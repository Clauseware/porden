// Vercel Functions entry: one function serves the platform API at the root and the merchant and
// courier APIs under /merchant and /courier. Locally the same handler runs from src/index.ts.
import { reportError } from './src/observability/logger';
import { startApis } from './src/start';

const api = await startApis(process.env).catch((error: unknown) => {
  reportError('startup', error);
  throw error;
});
export default { fetch: api.fetch };
