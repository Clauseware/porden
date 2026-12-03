# @porden/sdk

Typed client for the Porden handoff API. One organization hands a task to another with exact terms;
the other accepts or refuses; every step leaves a signed receipt you can verify.

## Install

```sh
npm install @porden/sdk
```

## Use

```ts
import { createHandoffClient, HandoffWriteUnknown } from '@porden/sdk';

const porden = createHandoffClient({
  baseUrl: 'https://porden.example/api/v1',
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
  // The receipt is signed by Porden. Check it before you rely on it.
  const claims = await porden.verifyReceipt(receipt.signedReceipt);
  console.log(handoff.id, handoff.status, claims.action);
} catch (error) {
  if (error instanceof HandoffWriteUnknown) {
    // The write may or may not have happened. Never send it again: ask what was recorded.
    const { handoff } = await porden.reconcileOperation(error.operationId);
    console.log('recorded as', handoff.status);
  } else throw error;
}
```

## Keys

- `token` is a Porden API token. It is a secret: use it on a server only.
- In a browser, leave `token` out. The client then uses the signed-in session cookie.
- The client never calls a language model, so it needs no model key.

## Uncertain writes

A write whose answer was lost (a dropped connection, a 5xx, an unreadable reply) throws
`HandoffWriteUnknown` with the `operationId` it was sent under. The client does not retry writes.
Call `reconcileOperation(operationId)` to read what the server recorded.

## Errors

Every other failure is a `PordenError` with a `code`, the HTTP `status`, and the server's
`requestId` when there is one. `getErrorMessage(error)` gives a sentence that is safe to show.
