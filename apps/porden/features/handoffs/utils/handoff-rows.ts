import { HandoffStatus, type HandoffList } from '@porden/contracts';
import type { z } from 'zod';
import { formatTime, humanize } from './format';

export const statusFilterItems = [
  { label: 'All statuses', value: '' },
  ...HandoffStatus.options.map((value) => ({ label: humanize(value), value })),
];

export const directionFilterItems = [
  { label: 'Sent and received', value: '' },
  { label: 'Sent', value: 'sent' },
  { label: 'Received', value: 'received' },
];

export type HandoffRow = ReturnType<typeof handoffRows>[number];

/** Table rows for the handoff list, seen from the signed-in organization. */
export function handoffRows(list: z.infer<typeof HandoffList>, organizationId: string) {
  return list.items.map((item) => {
    const sent = item.senderOrganizationId === organizationId;
    return {
      id: item.id,
      href: `/dashboard/handoffs/${item.id}`,
      goal: item.goal,
      sent,
      counterparty: sent ? `Sent to ${item.receiverName}` : `Received from ${item.senderName}`,
      status: item.status,
      version: `v${item.currentVersion}`,
      updated: formatTime(item.updatedAt),
    };
  });
}
