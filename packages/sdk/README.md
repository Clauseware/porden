# @porden/sdk

Typed client for the Porden handoff API. One organization hands off a task to another organization
with exact terms. The receiver accepts or refuses those terms. Porden signs a receipt for each
step, and you can verify it.

## Install

The package is published on [npm](https://www.npmjs.com/package/@porden/sdk).

```sh
npm install @porden/sdk
```

## Use

```ts
import { createHandoffClient, HandoffWriteUnknown } from '@porden/sdk';

const porden = createHandoffClient({
  baseUrl: 'https://porden.vercel.app/api/v1',
  token: process.env.PORDEN_TOKEN,
});

try {
  const { handoff, receipt } = await porden.createHandoff({
    receiverOrganizationId: '0f4c1c1e-6c0b-4d0e-9a55-6f1f2f6f0a11',
    terms: {
      goal: 'Inspect the damaged parcel for order 1042',
      constraints: ['Do not contact the customer'],
      acceptanceCriteria: ['A written inspection report'],
    },
  });
  // Porden signed this receipt. Verify it before you trust it.
  const claims = await porden.verifyReceipt(receipt.signedReceipt);
  console.log(handoff.id, handoff.status, claims.action);
} catch (error) {
  if (error instanceof HandoffWriteUnknown) {
    // The result of the write is unknown. Do not send it again. Read what the server recorded.
    const { handoff } = await porden.reconcileOperation(error.operationId);
    console.log('recorded as', handoff.status);
  } else throw error;
}
```

## Keys

- `token` is a Porden API token. It is a secret. Use it only on a server.
- In a browser, do not set `token`. The client then uses the session cookie of the signed-in user.
- The client does not call a language model, so it needs no model key.

## Uncertain writes

The answer to a write can be lost: the connection drops, the server returns a 5xx, or the client
cannot read the answer. Then the client throws `HandoffWriteUnknown`, which has the `operationId`
of the write. The client does not send the write again. Call `reconcileOperation(operationId)` to
read what the server recorded.

## Errors

All other failures are a `PordenError` with a `code`, the HTTP `status` and, if there is one, the
`requestId` from the server. `getErrorMessage(error)` returns a sentence that is safe to show to a
person.
