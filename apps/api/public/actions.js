// Runs only inside an official merchant or courier action bridge.
export async function registerActions(actions) {
  // The demo has no password: a window without a session on this site starts one before it writes.
  const siteSession = async (signal) => {
    let auth = await fetch('/api/v1/session', { credentials: 'include', signal });
    if (auth.status === 401)
      auth = await fetch('/api/v1/session', { method: 'POST', credentials: 'include', signal });
    if (!auth.ok) throw Error('This site could not start a session');
    return (await auth.json()).csrf;
  };
  const operationId = async (value) => {
    if (typeof value !== 'string' || !value || value.length > 500)
      throw Error('A valid operation ID is required');
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))
      return value;
    // nsDeploy IDs contain ':'; preserve their identity as a deterministic UUID for REST reconciliation.
    const bytes = new Uint8Array(
      await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode('porden-runtime-operation:' + value),
      ),
    );
    bytes[6] = (bytes[6] & 15) | 128;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes.slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join(
      '',
    );
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  };
  const policy = await fetch('/action-policy.json');
  if (!policy.ok) throw Error('Porden action discovery unavailable');
  const { callerOrigins, role } = await policy.json();

  // "Share and send" on the merchant claim page runs this action in the courier's own window. It is
  // the only action that another site may call; the courier server checks the signed approval.
  if (role === 'courier') {
    const caseTypes = await fetch('/api/v1/case-types');
    if (!caseTypes.ok) throw Error('Courier case discovery unavailable');
    const { actionSchema } = await caseTypes.json();
    actions.register({
      name: 'create_damage_case',
      description: 'Create the delivery damage case that the customer approved.',
      effect: 'write',
      availability: 'bridge',
      callerOrigins,
      inputSchema: actionSchema,
      async execute(args, context) {
        const csrf = await siteSession(context.signal);
        const response = await fetch('/api/v1/cases', {
          method: 'POST',
          credentials: 'include',
          signal: context.signal,
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
          body: JSON.stringify({ ...args, requestId: context.requestId }),
        });
        if (!response.ok)
          throw Error(
            `Courier write returned HTTP ${response.status}; check status before trying again`,
          );
        return response.json();
      },
    });
  }

  // Claim actions stay on their own site; the server enforces consent, pricing and policy.
  const siteWrite = async (path, body, signal) => {
    const csrf = await siteSession(signal);
    let response;
    try {
      response = await fetch(path, {
        method: 'POST',
        credentials: 'include',
        signal,
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify(body),
      });
    } catch (cause) {
      throw Object.assign(Error('Claim write outcome is unknown'), { unknown: true, cause });
    }
    if (response.status >= 500)
      throw Object.assign(Error('Claim write outcome is unknown'), { unknown: true });
    const result = await response.json().catch((cause) => {
      throw Object.assign(Error('Claim write response is unknown'), { unknown: true, cause });
    });
    if (!response.ok)
      throw Error(`Claim request refused: ${result?.error?.code || response.status}`);
    return result;
  };
  const claimWrite = async (path, body, signal) => {
    try {
      return await siteWrite(path, body, signal);
    } catch (error) {
      if (error?.unknown)
        throw Error(
          `Write outcome unknown. Check /api/v1/claims/operations/${body.requestId}; do not retry this write.`,
        );
      throw error;
    }
  };
  // The runtime carries action results into later model calls. Signed receipt tokens and the copy
  // of the latest receipt are for verifiers, not the model; the handoff keeps every receipt's claims,
  // approvals, versions and executions, and the server keeps the signed receipts.
  const withoutSignedReceipts = ({ receipt: _receipt, ...result }) =>
    result.handoff?.receipts
      ? {
          ...result,
          handoff: {
            ...result.handoff,
            receipts: result.handoff.receipts.map(
              ({ signedReceipt: _signed, ...claims }) => claims,
            ),
          },
        }
      : result;
  if (role === 'courier')
    actions.register({
      name: 'courier_claim_decision',
      description:
        'Record the courier decision on a damaged-parcel claim: accept, reject, clarify (ask for missing information), counter (offer partial_refund or reship; the server computes the amount and terms), or complete after the case exists. The courier server refuses any decision its claims policy does not allow.',
      effect: 'write',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['handoffId', 'version', 'decision', 'reason'],
        properties: {
          handoffId: { type: 'string', minLength: 36, maxLength: 36 },
          version: { type: 'integer', minimum: 1 },
          decision: {
            type: 'string',
            enum: ['accept', 'reject', 'clarify', 'counter', 'complete'],
          },
          reason: { type: 'string', minLength: 1, maxLength: 2000 },
          missingInformation: {
            type: 'array',
            minItems: 1,
            items: { type: 'string', enum: ['photo_of_damage'] },
          },
          remedy: { type: 'string', enum: ['partial_refund', 'reship'] },
        },
      },
      async execute(args, context) {
        const { handoffId, ...decision } = args;
        return withoutSignedReceipts(
          await claimWrite(
            `/api/v1/claims/${encodeURIComponent(handoffId)}/decisions`,
            { ...decision, requestId: await operationId(context.requestId) },
            context.signal,
          ),
        );
      },
    });
  if (role === 'merchant') {
    actions.register({
      name: 'merchant_file_claim',
      description:
        "File the customer's damaged-parcel claim for order DEMO-1042 with the courier. Submitting it is the customer's consent to share the listed fields. Order facts and refund amounts come from the merchant's order system; partialRefundMinor is only the customer's own stated amount in cents.",
      effect: 'write',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['damageDescription', 'photoProvided', 'remedy'],
        properties: {
          damageDescription: { type: 'string', minLength: 8, maxLength: 500 },
          deliveryAddress: { type: 'string', minLength: 5, maxLength: 250 },
          photoProvided: { type: 'boolean' },
          photoId: { type: 'string' },
          remedy: { type: 'string', enum: ['full_refund', 'partial_refund', 'reship'] },
          partialRefundMinor: { type: 'integer', minimum: 1 },
        },
      },
      async execute(args, context) {
        const data = {
          orderReference: 'DEMO-1042',
          damageDescription: args.damageDescription,
          ...(args.deliveryAddress ? { deliveryAddress: args.deliveryAddress } : {}),
        };
        if (args.remedy === 'partial_refund' && !args.partialRefundMinor)
          throw Error('A partial refund needs the amount the customer asked for');
        return claimWrite(
          '/api/v1/claims',
          {
            requestId: await operationId(context.requestId),
            data,
            approvedFields: Object.keys(data),
            photoProvided: args.photoProvided,
            ...(args.photoId ? { photoId: args.photoId } : {}),
            requestedResolution:
              args.remedy === 'partial_refund'
                ? { remedy: 'partial_refund', amountMinor: args.partialRefundMinor }
                : { remedy: args.remedy },
          },
          context.signal,
        );
      },
    });
    actions.register({
      name: 'merchant_answer_clarification',
      description:
        "Send the customer's answer to the courier's clarification request. The answer supplies information only; it never changes the claim terms.",
      effect: 'write',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['handoffId', 'version', 'clarificationId', 'response'],
        properties: {
          handoffId: { type: 'string', minLength: 36, maxLength: 36 },
          version: { type: 'integer', minimum: 1 },
          clarificationId: { type: 'string', minLength: 36, maxLength: 36 },
          response: { type: 'string', minLength: 1, maxLength: 4000 },
        },
      },
      async execute(args, context) {
        const { handoffId, ...answer } = args;
        return withoutSignedReceipts(
          await claimWrite(
            `/api/v1/claims/${encodeURIComponent(handoffId)}/clarifications/resolve`,
            { ...answer, requestId: await operationId(context.requestId) },
            context.signal,
          ),
        );
      },
    });
  }
}
