// Vercel Functions entry: one function serves the platform API at the root and the merchant and
// courier APIs under /merchant and /courier. Locally the same handler runs from src/index.ts.
// Vercel's Hono preset takes the first candidate entry file that imports `hono`, so the handler is
// mounted on a Hono app here; otherwise the preset picks src/app.ts, which exports no handler.
import { Hono } from 'hono';
import { reportError } from './src/observability/logger';
import { startApis } from './src/start';

const api = await startApis(process.env).catch((error: unknown) => {
  reportError('startup', error);
  throw error;
});
export default new Hono().mount('/', api.fetch);
