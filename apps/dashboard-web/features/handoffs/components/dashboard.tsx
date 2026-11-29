'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  Inbox,
  LogOut,
  TriangleAlert,
} from 'lucide-react';
import PordenSymbol from '../../../../logo';
import {
  createHandoffClient,
  getErrorMessage,
  HandoffWriteUnknown,
  PordenError,
} from '@porden/sdk';
import {
  HandoffStatus,
  type Principal,
  type HandoffDetail as Detail,
  type HandoffMutation,
  type HandoffList,
  type Organization,
} from '@porden/contracts';
import type { z } from 'zod';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Field, FieldLabel } from '@/components/ui/field';
import { Frame, FrameFooter } from '@/components/ui/frame';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/components/ui/tabs';
import { describeResolution, readClaim } from '../claim';
import { HandoffDetail, type Decision } from './handoff-detail';
import { SignIn } from '@/features/auth/components/sign-in';
import { StatusBadge } from './status-badge';

const client = createHandoffClient();
type OrganizationValue = z.infer<typeof Organization>;
type Tab = 'approvals' | 'handoffs';

const statusItems = [
  { label: 'All statuses', value: '' },
  ...HandoffStatus.options.map((value) => ({ label: value.replaceAll('_', ' '), value })),
];
const directionItems = [
  { label: 'Sent and received', value: '' },
  { label: 'Sent', value: 'sent' },
  { label: 'Received', value: 'received' },
];

/** Row ranges of the server-side pages, for the "Viewing 1–10 of N" selector. */
function pageRanges(total: number, limit: number) {
  return Array.from({ length: Math.max(1, Math.ceil(total / limit)) }, (_, index) => ({
    label: `${index * limit + 1}–${Math.min((index + 1) * limit, total)}`,
    value: index + 1,
  }));
}

/** One line an approver can scan in the inbox: the claim change, or the generic request kind. */
function approvalSummary(item: Detail) {
  const revision = item.revisions.find((entry) => entry.id === item.pendingRevisionId);
  const current = item.versions.find((entry) => entry.version === item.currentVersion);
  const proposed = item.versions.find((entry) => entry.version === revision?.proposedVersion);
  const before = current ? readClaim(current.terms) : undefined;
  const after = proposed ? readClaim(proposed.terms) : undefined;
  if (before?.kind === 'claim') {
    const title = `Order ${before.parameters.claim.orderReference}`;
    if (after?.kind === 'claim')
      return {
        title: `${title} · ${item.receiverName} counter-offer`,
        change: `${describeResolution(before.parameters.resolution)} → ${describeResolution(after.parameters.resolution)}`,
      };
    if (!revision)
      return {
        title: `${title} · new claim`,
        change: describeResolution(before.parameters.resolution),
      };
  }
  return {
    title: item.goal,
    change: revision
      ? 'Changed terms awaiting authorization'
      : 'Original terms awaiting authorization',
  };
}

export default function Dashboard({ initialId }: { initialId?: string }) {
  const [principal, setPrincipal] = useState<Principal>();
  const [organizations, setOrganizations] = useState<OrganizationValue[]>([]);
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [tab, setTab] = useState<Tab>('handoffs');
  const [list, setList] = useState<z.infer<typeof HandoffList>>(),
    [approvals, setApprovals] = useState<Detail[]>([]);
  const [loadedDetail, setDetail] = useState<Detail>(),
    [history, setHistory] = useState<Detail[]>([]);
  const [status, setStatus] = useState(''),
    [direction, setDirection] = useState(''),
    [page, setPage] = useState(1);
  const [pending, setPending] = useState<string>();
  const canApprove = principal?.kind === 'human' && principal.role === 'approver';
  const detail = loadedDetail?.id === initialId ? loadedDetail : undefined;

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await client.session(),
          directory = await client.organizations();
        if (active) {
          setPrincipal(session.principal);
          setOrganizations(directory.items);
          setPending(sessionStorage.getItem(`porden-pending:${session.principal.id}`) || undefined);
        }
      } catch (cause) {
        if (active && !(cause instanceof PordenError && cause.status === 401))
          setError(getErrorMessage(cause));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!principal) return;
    let active = true;
    const refresh = async () => {
      try {
        const caller = (await client.session()).principal;
        if (
          caller.id !== principal.id ||
          caller.organizationId !== principal.organizationId ||
          caller.role !== principal.role
        )
          throw new PordenError('SESSION_CHANGED', 401);
        const result = await client.listHandoffs({
          page,
          limit: 10,
          ...(status ? { status: HandoffStatus.parse(status) } : {}),
          ...(direction === 'sent' || direction === 'received' ? { direction } : {}),
        });
        if (active) setList(result);
        if (canApprove) {
          const inbox = await client.listPendingApprovals();
          if (active) setApprovals(inbox.items);
        }
        if (initialId) {
          const row = await client.getHandoff(initialId);
          const workflow = await client.getWorkflowHistory(row.workflowId);
          if (active) {
            setDetail(row);
            setHistory(workflow.items);
          }
        }
      } catch (cause) {
        if (active) {
          setError(getErrorMessage(cause));
          setList(undefined);
          setApprovals([]);
          setDetail(undefined);
          setHistory([]);
          if (cause instanceof PordenError && cause.status === 401) {
            setPrincipal(undefined);
            setPending(undefined);
            setNotice('');
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [principal, canApprove, page, status, direction, initialId]);

  async function signIn(form: FormData) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const session = await client.signIn({
        login: String(form.get('login')),
        password: String(form.get('password')),
      });
      const directory = await client.organizations();
      setPrincipal(session.principal);
      setOrganizations(directory.items);
      setPending(sessionStorage.getItem(`porden-pending:${session.principal.id}`) || undefined);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  function clearPending() {
    if (principal) sessionStorage.removeItem(`porden-pending:${principal.id}`);
    setPending(undefined);
  }
  async function perform(action: (requestId: string) => Promise<z.infer<typeof HandoffMutation>>) {
    if (!principal || pending) return;
    const requestId = crypto.randomUUID();
    setBusy(true);
    setError('');
    setNotice('');
    setPending(requestId);
    sessionStorage.setItem(`porden-pending:${principal.id}`, requestId);
    try {
      const caller = (await client.session()).principal;
      if (
        caller.id !== principal.id ||
        caller.organizationId !== principal.organizationId ||
        caller.role !== principal.role
      )
        throw new PordenError('SESSION_CHANGED', 401);
      const result = await action(requestId);
      clearPending();
      setDetail(result.handoff);
      setNotice(
        `Saved ${result.receipt.action} for version ${result.receipt.version}. Receipt ${result.receipt.receiptId}.`,
      );
    } catch (cause) {
      if (!(cause instanceof HandoffWriteUnknown)) clearPending();
      setError(getErrorMessage(cause));
      if (cause instanceof PordenError && cause.status === 401) {
        setPrincipal(undefined);
        setDetail(undefined);
        setHistory([]);
      }
    } finally {
      setBusy(false);
    }
  }
  function decide(decision: Decision) {
    if (!detail) return;
    const revision = detail.revisions.find((item) => item.id === detail.pendingRevisionId);
    void perform((requestId) => {
      if (decision === 'cancel' || (decision === 'reject' && !revision))
        return client.cancelHandoff(detail.id, { requestId, version: detail.currentVersion });
      if (revision)
        return client.decideRevision(detail.id, revision.id, {
          requestId,
          version: revision.proposedVersion,
          decision: decision === 'approve' ? 'approved' : 'rejected',
        });
      return client.approveHandoff(detail.id, { requestId, version: detail.currentVersion });
    });
  }
  async function reconcile() {
    if (!pending) return;
    setBusy(true);
    setError('');
    try {
      const result = await client.reconcileOperation(pending);
      setDetail(result.handoff);
      clearPending();
      setNotice(`Recovered ${result.receipt.action}. Receipt ${result.receipt.receiptId}.`);
    } catch (cause) {
      setError(
        cause instanceof PordenError && cause.status === 404
          ? 'No committed receipt is visible yet. The operation remains unknown. Check again before another submission.'
          : getErrorMessage(cause),
      );
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await client.signOut();
      setPrincipal(undefined);
      setDetail(undefined);
      setHistory([]);
      setList(undefined);
      setApprovals([]);
      setPending(undefined);
      setTab('handoffs');
      setNotice('');
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  const ownSender = principal?.organizationId === detail?.senderOrganizationId;
  const organizationName = organizations.find(
    (item) => item.id === principal?.organizationId,
  )?.name;

  return (
    <>
      {!principal ? (
        loading ? (
          <p
            role="status"
            className="flex flex-1 items-center justify-center gap-2 text-muted-foreground"
          >
            <Spinner />
            Checking your session…
          </p>
        ) : (
          <SignIn busy={busy} error={error} onSubmit={signIn} />
        )
      ) : (
        <>
          <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b pb-4">
            <Link
              className="inline-flex items-center gap-2 font-bold text-2xl tracking-tight"
              href="/"
            >
              <PordenSymbol />
              porden
            </Link>
            <span className="text-muted-foreground text-sm">
              Handoffs with accountable decisions
            </span>
            <div className="ms-auto flex items-center gap-3">
              <p className="text-right text-sm leading-tight">
                <span className="block font-medium">{organizationName}</span>
                <span className="text-muted-foreground">
                  {principal.name} · {principal.role}
                </span>
              </p>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => void signOut()}>
                <LogOut aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </header>

          <div className="flex-1 space-y-6 py-6">
            {error && (
              <Alert variant="error" role="alert">
                <CircleAlert aria-hidden="true" />
                <AlertTitle>Something went wrong</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {notice && (
              <Alert variant="success" role="status">
                <CircleCheck aria-hidden="true" />
                <AlertTitle>Saved</AlertTitle>
                <AlertDescription>{notice}</AlertDescription>
              </Alert>
            )}
            {pending && (
              <Alert variant="warning" role="status" aria-label="Uncertain operation">
                <TriangleAlert aria-hidden="true" />
                <AlertTitle>Checking an earlier decision</AlertTitle>
                <AlertDescription>
                  Its outcome is unknown, so new decisions are paused until it is confirmed. Nothing
                  is resubmitted automatically.
                </AlertDescription>
                <AlertAction>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busy}
                    onClick={() => void reconcile()}
                  >
                    Check operation receipt
                  </Button>
                </AlertAction>
              </Alert>
            )}

            {initialId ? (
              <>
                <Breadcrumb>
                  <BreadcrumbList>
                    <BreadcrumbItem>
                      <BreadcrumbLink render={<Link href="/" />}>
                        {canApprove ? 'Approvals' : 'Handoffs'}
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage>Handoff</BreadcrumbPage>
                    </BreadcrumbItem>
                  </BreadcrumbList>
                </Breadcrumb>
                {detail ? (
                  <HandoffDetail
                    detail={detail}
                    history={history}
                    canDecide={ownSender && canApprove}
                    canCancel={
                      ownSender &&
                      ['draft', 'approved', 'accepted', 'awaiting_approval'].includes(detail.status)
                    }
                    busy={busy}
                    blocked={Boolean(pending)}
                    onDecision={decide}
                  />
                ) : (
                  loading && (
                    <div role="status" className="space-y-4">
                      <span className="sr-only">Loading handoff…</span>
                      <Skeleton className="h-8 w-2/3" />
                      <Skeleton className="h-64 w-full" />
                    </div>
                  )
                )}
              </>
            ) : (
              <Tabs value={tab} onValueChange={(value: Tab) => setTab(value)}>
                <TabsList>
                  <TabsTab value="handoffs">Handoffs</TabsTab>
                  {canApprove && (
                    <TabsTab value="approvals">
                      Approvals
                      {approvals.length > 0 && <Badge variant="warning">{approvals.length}</Badge>}
                    </TabsTab>
                  )}
                </TabsList>

                {canApprove && (
                  <TabsPanel value="approvals" className="space-y-4 pt-4">
                    <p className="text-muted-foreground text-sm">
                      Only requests your organization is authorized to decide appear here.
                    </p>
                    {loading ? (
                      <div role="status" className="space-y-3">
                        <span className="sr-only">Loading approvals…</span>
                        <Skeleton className="h-20 w-full" />
                        <Skeleton className="h-20 w-full" />
                      </div>
                    ) : approvals.length ? (
                      <ul className="space-y-3">
                        {approvals.map((item) => {
                          const summary = approvalSummary(item);
                          return (
                            <li key={item.id}>
                              <Card className="relative">
                                <CardHeader>
                                  <CardTitle render={<h2 />}>
                                    <Link
                                      className="underline-offset-4 after:absolute after:inset-0 hover:underline"
                                      href={`/handoffs/${item.id}`}
                                    >
                                      {summary.title}
                                    </Link>
                                  </CardTitle>
                                  <CardDescription>
                                    {item.senderName} → {item.receiverName} · updated{' '}
                                    {new Date(item.updatedAt).toLocaleString()}
                                  </CardDescription>
                                </CardHeader>
                                <CardPanel className="flex flex-wrap items-center justify-between gap-3">
                                  <p className="font-medium">{summary.change}</p>
                                  <StatusBadge status={item.status} />
                                </CardPanel>
                              </Card>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <Empty>
                        <EmptyHeader>
                          <EmptyMedia variant="icon">
                            <Inbox aria-hidden="true" />
                          </EmptyMedia>
                          <EmptyTitle>No pending approvals</EmptyTitle>
                          <EmptyDescription>
                            Counter-offers and new requests that need your decision appear here.
                          </EmptyDescription>
                        </EmptyHeader>
                      </Empty>
                    )}
                  </TabsPanel>
                )}

                <TabsPanel value="handoffs" className="space-y-4 pt-4">
                  <div className="flex flex-wrap gap-4">
                    <Field className="w-52">
                      <FieldLabel>Status</FieldLabel>
                      <Select
                        items={statusItems}
                        value={status}
                        onValueChange={(value) => {
                          setStatus(value ?? '');
                          setPage(1);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectPopup>
                          {statusItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectPopup>
                      </Select>
                    </Field>
                    <Field className="w-52">
                      <FieldLabel>Direction</FieldLabel>
                      <Select
                        items={directionItems}
                        value={direction}
                        onValueChange={(value) => {
                          setDirection(value ?? '');
                          setPage(1);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectPopup>
                          {directionItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectPopup>
                      </Select>
                    </Field>
                  </div>
                  {!list ? (
                    loading && (
                      <div role="status" className="space-y-2">
                        <span className="sr-only">Loading handoffs…</span>
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                      </div>
                    )
                  ) : list.total === 0 ? (
                    <Empty>
                      <EmptyHeader>
                        <EmptyTitle>No handoffs match these filters.</EmptyTitle>
                        <EmptyDescription>
                          Change the status or direction to see more.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  ) : (
                    <Frame className="w-full">
                      <div className="overflow-x-auto">
                        <Table variant="card" className="min-w-2xl table-fixed">
                          <TableCaption className="sr-only">
                            Handoffs visible to your organization
                          </TableCaption>
                          <TableHeader>
                            <TableRow className="hover:bg-transparent">
                              <TableHead>Task</TableHead>
                              <TableHead className="w-52">Counterparty</TableHead>
                              <TableHead className="w-56">Status</TableHead>
                              <TableHead className="w-20">Version</TableHead>
                              <TableHead className="w-44">Updated</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {list.items.map((item) => {
                              const sent = item.senderOrganizationId === principal.organizationId;
                              return (
                                <TableRow key={item.id}>
                                  <TableCell className="truncate font-medium">
                                    <Link
                                      className="underline-offset-4 hover:text-primary hover:underline"
                                      href={`/handoffs/${item.id}`}
                                      title={item.goal}
                                    >
                                      {item.goal}
                                    </Link>
                                  </TableCell>
                                  <TableCell>
                                    <Badge className="font-normal" size="lg" variant="outline">
                                      {sent ? (
                                        <ArrowUpRight aria-hidden="true" />
                                      ) : (
                                        <ArrowDownLeft aria-hidden="true" />
                                      )}
                                      <span className="truncate">
                                        {sent
                                          ? `Sent to ${item.receiverName}`
                                          : `Received from ${item.senderName}`}
                                      </span>
                                    </Badge>
                                  </TableCell>
                                  <TableCell>
                                    <StatusBadge status={item.status} />
                                  </TableCell>
                                  <TableCell className="font-mono text-muted-foreground tabular-nums">
                                    v{item.currentVersion}
                                  </TableCell>
                                  <TableCell className="text-muted-foreground tabular-nums">
                                    {new Date(item.updatedAt).toLocaleString()}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                      <FrameFooter className="p-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <p className="text-muted-foreground text-sm">Viewing</p>
                            <Select
                              items={pageRanges(list.total, list.limit)}
                              value={page}
                              onValueChange={(value) => {
                                if (value !== null) setPage(value);
                              }}
                            >
                              <SelectTrigger
                                aria-label="Result range"
                                className="w-fit min-w-none"
                                size="sm"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectPopup>
                                {pageRanges(list.total, list.limit).map((range) => (
                                  <SelectItem key={range.value} value={range.value}>
                                    {range.label}
                                  </SelectItem>
                                ))}
                              </SelectPopup>
                            </Select>
                            <p className="text-muted-foreground text-sm">
                              of{' '}
                              <strong className="font-medium text-foreground">{list.total}</strong>{' '}
                              results
                            </p>
                          </div>
                          <Pagination className="mx-0 w-auto justify-end">
                            <PaginationContent>
                              <PaginationItem>
                                <PaginationPrevious
                                  aria-label="Previous page"
                                  className="sm:*:[svg]:hidden"
                                  render={
                                    <Button
                                      disabled={page === 1 || loading}
                                      onClick={() => setPage(page - 1)}
                                      size="sm"
                                      variant="outline"
                                    />
                                  }
                                />
                              </PaginationItem>
                              <PaginationItem>
                                <PaginationNext
                                  aria-label="Next page"
                                  className="sm:*:[svg]:hidden"
                                  render={
                                    <Button
                                      disabled={page * list.limit >= list.total || loading}
                                      onClick={() => setPage(page + 1)}
                                      size="sm"
                                      variant="outline"
                                    />
                                  }
                                />
                              </PaginationItem>
                            </PaginationContent>
                          </Pagination>
                        </div>
                      </FrameFooter>
                    </Frame>
                  )}
                </TabsPanel>
              </Tabs>
            )}
          </div>
        </>
      )}

      <footer className="border-t pt-4 text-muted-foreground text-xs">
        Porden records authorization and provenance. External agents remain responsible for actions
        outside its API boundary.
      </footer>
    </>
  );
}
