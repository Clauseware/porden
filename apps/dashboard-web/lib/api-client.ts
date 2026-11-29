import { createHandoffClient } from '@porden/sdk';

/** The one platform client for this site: same-origin /api/v2, session cookie and CSRF. */
export const apiClient = createHandoffClient();
