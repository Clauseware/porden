'use client';
import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useDashboard } from '../hooks/use-dashboard';
import { ApprovalTable } from './approval-table';
import { HandoffDetail } from './handoff-detail';
import { HandoffList } from './handoff-list';
import { Navbar } from './navbar';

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
          <Alert variant="error" role="alert" className="mx-auto my-auto w-full max-w-lg">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>The dashboard could not load</AlertTitle>
            <AlertDescription>{dashboard.error}</AlertDescription>
          </Alert>
        )
      ) : (
        <>
          <Navbar
            account={account}
            sections={dashboard.sections}
            title={dashboard.detail?.kind === 'ready' ? dashboard.detail.title : undefined}
            busy={dashboard.busy}
            onSignOut={dashboard.signOut}
          />

          <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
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
              dashboard.detail ? (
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
              )
            ) : dashboard.tab === 'approvals' ? (
              <section className="space-y-4">
                <h1 className="font-heading font-semibold text-2xl tracking-tight">
                  Approval inbox
                </h1>
                <ApprovalTable loading={dashboard.loading} inbox={dashboard.inbox} />
              </section>
            ) : (
              <section className="space-y-4">
                <h1 className="font-heading font-semibold text-2xl tracking-tight">
                  Organization handoffs
                </h1>
                <HandoffList
                  loading={dashboard.loading}
                  filters={dashboard.filters}
                  list={dashboard.list}
                />
              </section>
            )}
          </main>
        </>
      )}

      <footer className="mx-auto w-full max-w-6xl px-4 pt-4 pb-6 text-muted-foreground text-xs sm:px-6">
        Porden records authorization and provenance. External agents remain responsible for actions
        outside its API boundary.
      </footer>
    </>
  );
}
