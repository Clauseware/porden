import { expect, test } from 'bun:test';
import { freeAllowanceMessage } from '@porden/contracts';
import { proposeClaimAction, type ClaimTask } from './claims-agent';

const task: ClaimTask = {
  task: 'file_claim',
  customerMessage: 'The vase arrived shattered. Please refund it. I have no photo.',
  order: {
    orderReference: 'DEMO-1042',
    parcelClass: 'standard',
    declaredValueMinor: 8_000,
    currency: 'USD',
    description: 'Glass vase',
  },
  courierPolicy: {
    id: 'redwharf-v1',
    currency: 'USD',
    maxRefundMinor: { standard: 10_000, fragile: 5_000, electronics: 20_000 },
    photoRequiredAboveMinor: 2_500,
    reshipClasses: ['standard', 'fragile'],
  },
};

const binding = {
  action: 'https://merchant.example/merchant#merchant_file_claim',
  arguments: {
    damageDescription: 'The vase arrived shattered.',
    photoProvided: false,
    remedy: 'full_refund',
  },
};

type EngineResult = {
  turnId: string;
  text: string;
  presentation?: { components: Array<{ id: string; kind?: string }> };
  presentationIssues?: string[];
};

function engine(result: EngineResult) {
  return {
    resetHistory() {},
    async runTurn() {
      return result;
    },
    async submitActions() {
      throw new Error('A proposal test must not submit an action.');
    },
  };
}

test('claim proposal accepts a valid CRUSE presentation and keeps the action reviewable', async () => {
  const turn = await proposeClaimAction(
    engine({
      turnId: 'turn-valid',
      text: 'Review this claim.',
      presentation: { components: [{ id: 'claim', kind: 'action' }] },
    }),
    (component) => (component.id === 'claim' ? [binding] : []),
    task,
  );

  expect(turn).toEqual({
    kind: 'proposal',
    turnId: 'turn-valid',
    componentId: 'claim',
    action: binding.action,
    arguments: binding.arguments,
    text: 'Review this claim.',
  });
});

test('claim proposal turns observed malformed CRUSE text into a safe fallback', async () => {
  const turn = await proposeClaimAction(
    engine({
      turnId: 'turn-malformed',
      text: '<cruse-ui>{"kind":"action","action":"merchant_file_claim"}</cruse-ui>',
    }),
    () => [],
    task,
  );

  expect(turn).toEqual({
    kind: 'none',
    reason: 'INVALID_OUTPUT',
    text: 'The assistant returned an invalid action format. Nothing was sent. Try again.',
  });
});

test('a spent free allowance is an error, not a reply from the assistant', async () => {
  const spent = engine({ turnId: 'turn', text: freeAllowanceMessage });
  await expect(proposeClaimAction(spent, () => [], task)).rejects.toMatchObject({
    code: 'PROVIDER_CREDITS_EXHAUSTED',
  });
});
