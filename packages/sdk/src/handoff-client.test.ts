import { expect, test } from 'bun:test';
import { createHandoffClient, hashParameters, HandoffWriteUnknown } from './handoff-client';
import { PordenError } from './error';
import { generateKeyPairSync, sign } from 'node:crypto';
import { HandoffReceiptClaims } from '@porden/contracts';
test('new SDK rejects invalid input without network calls',async()=>{
  let calls=0;
  const client=createHandoffClient({token:'test-token',fetch:async()=>{calls++;throw Error('Must not fetch');}});
  expect(()=>client.getHandoff('invalid')).toThrow(PordenError);
  expect(calls).toBe(0);
});

test('action parameter hashes use canonical JSON and reject non-JSON values',async()=>{
  expect(await hashParameters({b:2,a:1})).toBe('43258cff783fe7036d8a43033f830adfc60ec037382473548ac742b888292777');
  expect(await hashParameters({a:1,b:2})).toBe(await hashParameters({b:2,a:1}));
  await expect(hashParameters({unsupported:undefined})).rejects.toMatchObject({code:'INVALID_INPUT'});
});
test('uncertain writes retain operation identity without automatic retries',async()=>{
  let calls=0;const requestId=crypto.randomUUID();
  const client=createHandoffClient({token:'test-token',fetch:async()=>{calls++;throw Error('Connection lost');}});
  await expect(client.createHandoff({requestId,receiverOrganizationId:crypto.randomUUID(),terms:{goal:'Task',constraints:[],acceptanceCriteria:['Receipt']}})).rejects.toMatchObject({operationId:requestId,code:'OUTCOME_UNKNOWN'});
  expect(calls).toBe(1);
});
test('invalid write acknowledgements remain unknown while reads expose safe protocol errors',async()=>{
  const client=createHandoffClient({token:'test-token',fetch:async()=>Response.json({unexpected:'not a valid receipt'})});
  await expect(client.createHandoff({requestId:crypto.randomUUID(),receiverOrganizationId:crypto.randomUUID(),terms:{goal:'Task',constraints:[],acceptanceCriteria:['Receipt']}})).rejects.toBeInstanceOf(HandoffWriteUnknown);
  await expect(client.getHandoff(crypto.randomUUID())).rejects.toMatchObject({code:'INVALID_RESPONSE'});
});
test('uncertain server failures preserve diagnostic references without exposing response bodies',async()=>{
  const requestId=crypto.randomUUID(),reference=crypto.randomUUID();
  const client=createHandoffClient({token:'test-token',fetch:async()=>Response.json({private:'must not surface'},{status:503,headers:{'X-Request-Id':reference}})});
  await expect(client.createHandoff({requestId,receiverOrganizationId:crypto.randomUUID(),terms:{goal:'Task',constraints:[],acceptanceCriteria:['Receipt']}})).rejects.toMatchObject({code:'OUTCOME_UNKNOWN',status:503,requestId:reference,operationId:requestId});
});

test('automatic operation IDs survive uncertain writes and supplied IDs are preserved',async()=>{
  const sent:string[]=[];
  const client=createHandoffClient({token:'test-token',fetch:async(_,init)=>{sent.push(JSON.parse(String(init?.body)).requestId);throw Error('Lost acknowledgement');}});
  await expect(client.acceptHandoff(crypto.randomUUID(),{version:1})).rejects.toMatchObject({operationId:expect.any(String),code:'OUTCOME_UNKNOWN'});
  expect(sent[0]).toMatch(/^[0-9a-f-]{36}$/);
  const supplied=crypto.randomUUID();
  await expect(client.acceptHandoff(crypto.randomUUID(),{version:1,requestId:supplied})).rejects.toMatchObject({operationId:supplied});
  expect(sent).toHaveLength(2);
  expect(sent[1]).toBe(supplied);
});

test('public receipt verification trusts configured keys and detects event tampering',async()=>{
  const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const claims=HandoffReceiptClaims.parse({receiptId:crypto.randomUUID(),handoffId:crypto.randomUUID(),workflowId:crypto.randomUUID(),principalId:crypto.randomUUID(),organizationId:crypto.randomUUID(),principalKind:'integration',requestId:crypto.randomUUID(),action:'completed',version:1,termsSha256:'a'.repeat(64),occurredAt:new Date().toISOString(),event:{type:'completion',criterionResults:[{criterionIndex:0,met:true}]}});
  const header=Buffer.from(JSON.stringify({alg:'ES256',typ:'porden-handoff-receipt+jwt',kid:'test'})).toString('base64url');
  const payload=Buffer.from(JSON.stringify(claims)).toString('base64url');
  const data=header+'.'+payload;
  const signature=sign('sha256',Buffer.from(data),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
  const client=createHandoffClient({baseUrl:'https://platform.example/api/v1',fetch:async url=>{
    expect(url).toBe('https://platform.example/.well-known/jwks.json');
    return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test',alg:'ES256',use:'sig'}]});
  }});
  expect(await client.verifyReceipt(data+'.'+signature)).toEqual(claims);
  const tampered=Buffer.from(JSON.stringify({...claims,event:{type:'completion',criterionResults:[{criterionIndex:0,met:false,reason:'Changed'}]}})).toString('base64url');
  await expect(client.verifyReceipt(header+'.'+tampered+'.'+signature)).rejects.toMatchObject({code:'SIGNATURE_INVALID'});
});

// A server that keeps one record per request ID, as the platform does. No database is needed.
function operationServer() {
  const committed = new Map<string, unknown>();
  let writes = 0;
  let lose: 'before-commit' | 'after-commit' | undefined;
  const mutation = (requestId: string, terms: unknown) => {
    const now = new Date().toISOString();
    const ids = Array.from({ length: 7 }, () => crypto.randomUUID());
    const sha = 'a'.repeat(64);
    return {
      handoff: {
        id: ids[0], senderOrganizationId: ids[1], receiverOrganizationId: ids[2],
        senderName: 'Sender', receiverName: 'Receiver', goal: 'Task', status: 'approved',
        currentVersion: 1, approvedVersion: 1, acceptedVersion: null, pendingRevisionId: null,
        workflowId: ids[3], previousHandoffId: null, createdAt: now, updatedAt: now,
        versions: [{ version: 1, terms, termsSha256: sha, createdBy: ids[4], createdAt: now }],
        revisions: [], receipts: [], clarifications: [], executions: [],
      },
      receipt: {
        receiptId: ids[5], handoffId: ids[0], workflowId: ids[3], principalId: ids[4],
        organizationId: ids[1], principalKind: 'integration', requestId, action: 'created',
        version: 1, termsSha256: sha, occurredAt: now, signedReceipt: 'header.payload.signature',
      },
    };
  };
  return {
    loseNext(mode: 'before-commit' | 'after-commit') { lose = mode; },
    get writes() { return writes; },
    get stored() { return committed.size; },
    async fetch(input: string, init?: RequestInit): Promise<Response> {
      const operation = input.match(/\/operations\/([0-9a-f-]{36})$/);
      if (operation) {
        const found = committed.get(operation[1]);
        return found
          ? Response.json(found)
          : Response.json({ error: { code: 'NOT_FOUND' } }, { status: 404 });
      }
      if (init?.method !== 'POST') throw Error(`Unexpected request ${input}`);
      const body = JSON.parse(String(init.body));
      const mode = lose;
      lose = undefined;
      if (mode === 'before-commit') throw Error('Connection lost before the server read the write');
      writes++;
      // An exact replay returns the first record. It never makes a second one.
      if (!committed.has(body.requestId)) committed.set(body.requestId, mutation(body.requestId, body.terms));
      if (mode === 'after-commit') throw Error('Acknowledgement lost after commit');
      return Response.json(committed.get(body.requestId), { status: 201 });
    },
  };
}
const createInput = () => ({
  requestId: crypto.randomUUID(),
  receiverOrganizationId: crypto.randomUUID(),
  terms: { goal: 'Task', constraints: [], acceptanceCriteria: ['Receipt'] },
});

test('unknown write that committed: one read finds the record and no second write is sent', async () => {
  const server = operationServer();
  const client = createHandoffClient({ token: 'test-token', fetch: server.fetch });
  const input = createInput();
  server.loseNext('after-commit');
  await expect(client.createHandoff(input)).rejects.toMatchObject({ code: 'OUTCOME_UNKNOWN', operationId: input.requestId });
  const found = await client.reconcileOperation(input.requestId);
  expect(found.receipt.requestId).toBe(input.requestId);
  expect(found.handoff.versions[0].terms).toEqual(input.terms);
  expect(server.writes).toBe(1);
  expect(server.stored).toBe(1);
});

test('unknown write that never arrived: the read says not found, and a caller resend keeps the same request ID', async () => {
  const server = operationServer();
  const client = createHandoffClient({ token: 'test-token', fetch: server.fetch });
  const input = createInput();
  server.loseNext('before-commit');
  // The client cannot tell this failure from a lost acknowledgement. Both are unknown.
  await expect(client.createHandoff(input)).rejects.toBeInstanceOf(HandoffWriteUnknown);
  expect(server.writes).toBe(0);
  await expect(client.reconcileOperation(input.requestId)).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  // Only now does the caller send again, with the same request ID. A replay cannot make two records.
  const created = await client.createHandoff(input);
  const replay = await client.createHandoff(input);
  expect(replay.receipt.receiptId).toBe(created.receipt.receiptId);
  expect(server.writes).toBe(2);
  expect(server.stored).toBe(1);
});

test('a refused write is a known outcome, and a failed reconcile read is not reported as a write result', async () => {
  const refused = createHandoffClient({
    token: 'test-token',
    fetch: async () => Response.json({ error: { code: 'REQUEST_CONFLICT' } }, { status: 409 }),
  });
  const error = await refused.createHandoff(createInput()).catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(PordenError);
  expect(error).not.toBeInstanceOf(HandoffWriteUnknown);
  expect(error).toMatchObject({ code: 'REQUEST_CONFLICT', status: 409 });
  let calls = 0;
  const offline = createHandoffClient({
    token: 'test-token',
    fetch: async () => { calls++; throw Error('Offline'); },
  });
  await expect(offline.reconcileOperation(crypto.randomUUID())).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  expect(calls).toBe(1);
});
