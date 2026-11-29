'use client';
import Link from 'next/link';
import { CircleAlert, CircleCheck, LogOut, TriangleAlert } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/components/ui/tabs';
import { useDashboard } from '../hooks/use-dashboard';
import type { Tab } from '../utils/list-params';
import { ApprovalInbox } from './approval-inbox';
import { HandoffDetail } from './handoff-detail';
import { HandoffList } from './handoff-list';

export default function Dashboard({ initialId }: { initialId?: string }) {
  const dashboard = useDashboard(initialId);
  const { account } = dashboard;

  return (
    <>
      {!account ? (
        dashboard.loading ? (
          <p
            role="status"
            className="flex flex-1 items-center justify-center gap-2 text-muted-foreground"
          >
            <Spinner />
            Checking your session…
          </p>
        ) : (
          <Alert variant="error" role="alert" className="my-auto">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>The dashboard could not load</AlertTitle>
            <AlertDescription>{dashboard.error}</AlertDescription>
          </Alert>
        )
      ) : (
        <>
          <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b pb-4">
            <Link href="/">
              <Logo />
            </Link>
            <span className="text-muted-foreground text-sm">
              Handoffs with accountable decisions
            </span>
            <div className="ms-auto flex items-center gap-3">
              <p className="text-right text-sm leading-tight">
                <span className="block font-medium">{account.organizationName}</span>
                <span className="text-muted-foreground">{account.label}</span>
              </p>
              <Button
                variant="ghost"
                size="sm"
                disabled={dashboard.busy}
                onClick={dashboard.signOut}
              >
                <LogOut aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </header>

          <div className="flex-1 space-y-6 py-6">
            {dashboard.error && (
              <Alert variant="error" role="alert">
                <CircleAlert aria-hidden="true" />
                <AlertTitle>Something went wrong</AlertTitle>
                <AlertDescription>{dashboard.error}</AlertDescription>
              </Alert>
            )}
            {dashboard.notice && (
              <Alert variant="success" role="status">
                <CircleCheck aria-hidden="true" />
                <AlertTitle>Saved</AlertTitle>
                <AlertDescription>{dashboard.notice}</AlertDescription>
              </Alert>
            )}
            {dashboard.pending && (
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
                    loading={dashboard.busy}
                    onClick={dashboard.reconcile}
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
                        {account.homeLabel}
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage>Handoff</BreadcrumbPage>
                    </BreadcrumbItem>
                  </BreadcrumbList>
                </Breadcrumb>
                {dashboard.detail ? (
                  <HandoffDetail
                    view={dashboard.detail}
                    busy={dashboard.busy}
                    locked={dashboard.locked}
                    onDecision={dashboard.decide}
                  />
                ) : (
                  dashboard.loading && (
                    <div role="status" className="space-y-4">
                      <span className="sr-only">Loading handoff…</span>
                      <Skeleton className="h-8 w-2/3" />
                      <Skeleton className="h-64 w-full" />
                    </div>
                  )
                )}
              </>
            ) : (
              <Tabs value={dashboard.tab} onValueChange={(value: Tab) => dashboard.setTab(value)}>
                <TabsList>
                  <TabsTab value="handoffs">Handoffs</TabsTab>
                  {account.canApprove && (
                    <TabsTab value="approvals">
                      Approvals
                      {dashboard.approvals.length > 0 && (
                        <Badge variant="warning">{dashboard.approvals.length}</Badge>
                      )}
                    </TabsTab>
                  )}
                </TabsList>
                {account.canApprove && (
                  <TabsPanel value="approvals" className="space-y-4 pt-4">
                    <ApprovalInbox loading={dashboard.loading} cards={dashboard.approvals} />
                  </TabsPanel>
                )}
                <TabsPanel value="handoffs" className="space-y-4 pt-4">
                  <HandoffList
                    loading={dashboard.loading}
                    filters={dashboard.filters}
                    list={dashboard.list}
                  />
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
