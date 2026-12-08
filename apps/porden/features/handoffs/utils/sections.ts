import { writeListParams, type ListParams } from './list-params';

/**
 * The dashboard sections. On an open handoff the section it belongs to is marked as its parent
 * (`true`) instead of the current page.
 */
export function dashboardSections({
  view,
  openId,
  canApprove,
  approvalIds,
}: {
  view: ListParams;
  openId?: string;
  canApprove: boolean;
  approvalIds: string[];
}) {
  const inInbox = openId ? approvalIds.includes(openId) : view.tab === 'approvals';
  const active = canApprove && inInbox ? 'approvals' : 'handoffs';
  const mark = openId ? ('true' as const) : ('page' as const);
  const section = (key: ListParams['tab'], label: string, count: number) => ({
    key,
    label,
    count,
    href: `/dashboard${writeListParams({ ...view, tab: key })}`,
    current: key === active ? mark : undefined,
  });
  return [
    section('handoffs', 'Handoffs', 0),
    ...(canApprove ? [section('approvals', 'Approvals', approvalIds.length)] : []),
  ];
}
