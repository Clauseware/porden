import { createHandoffClient } from '@porden/sdk';

/** The one platform client for this site: same-origin /api/v1, session cookie and CSRF. */
export const apiClient = createHandoffClient();
