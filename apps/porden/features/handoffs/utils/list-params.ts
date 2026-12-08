import { HandoffStatus } from '@porden/contracts';
import type { z } from 'zod';
import type { ApprovalSort } from './approval-rows';

export type Tab = 'approvals' | 'handoffs';
export type StatusFilter = '' | z.infer<typeof HandoffStatus>;
export type DirectionFilter = '' | 'sent' | 'received';

export type ListParams = {
  tab: Tab;
  status: StatusFilter;
  direction: DirectionFilter;
  page: number;
  /** Order of the approval inbox. */
  sort: ApprovalSort;
};

export function parseStatus(value: string | null): StatusFilter {
  const status = HandoffStatus.safeParse(value);
  return status.success ? status.data : '';
}

export function parseDirection(value: string | null): DirectionFilter {
  return value === 'sent' || value === 'received' ? value : '';
}

/**
 * Reads the list view from the URL. Anything unknown falls back to the default, so a stale or
 * hand-edited link still opens a valid view.
 */
export function readListParams(params: URLSearchParams): ListParams {
  const page = Number(params.get('page'));
  return {
    tab: params.get('tab') === 'approvals' ? 'approvals' : 'handoffs',
    status: parseStatus(params.get('status')),
    direction: parseDirection(params.get('direction')),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    sort: {
      by: params.get('sort') === 'difference' ? 'difference' : 'waiting',
      ascending: params.get('order') === 'asc',
    },
  };
}

/** Writes the view back, leaving defaults out so the plain dashboard keeps a clean URL. */
export function writeListParams(view: ListParams) {
  const params = new URLSearchParams();
  if (view.tab !== 'handoffs') params.set('tab', view.tab);
  if (view.status) params.set('status', view.status);
  if (view.direction) params.set('direction', view.direction);
  if (view.page !== 1) params.set('page', String(view.page));
  if (view.sort.by !== 'waiting') params.set('sort', view.sort.by);
  if (view.sort.ascending) params.set('order', 'asc');
  const query = params.toString();
  return query ? `?${query}` : '';
}
