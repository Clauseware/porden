# @porden/contracts

Zod schemas for the Porden handoff API: task terms, versions, revisions, approvals, signed receipt
claims and the error envelope. `@porden/sdk` validates every request and response with them.

```sh
npm install @porden/contracts
```

```ts
import { HandoffDetail, TaskTerms } from '@porden/contracts';

const terms = TaskTerms.parse(input);
```

Most integrations only need `@porden/sdk`. Use this package directly when you validate
Porden payloads yourself, for example on your own server or in a test.
