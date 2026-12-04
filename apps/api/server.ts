// Vercel Functions entry: one deployment of apps/api per service, chosen by PORDEN_SERVICE.
// Locally the APIs run as Bun servers from src/index.ts and src/platform-index.ts instead.
import { reportError } from './src/observability/logger';
import { startOrganizationApi, startPlatformApi } from './src/start';

async function start() {
  const service = process.env.PORDEN_SERVICE;
  if (service === 'platform') return (await startPlatformApi()).app;
  if (service === 'organization') return (await startOrganizationApi()).app;
  throw Object.assign(new Error('PORDEN_SERVICE must be platform or organization'), {
    code: 'CONFIGURATION_INVALID',
    configurationField: 'PORDEN_SERVICE',
  });
}

const app = await start().catch((error: unknown) => {
  reportError('startup', error);
  throw error;
});
export default app;
