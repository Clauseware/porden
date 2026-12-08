'use client';
import { useEffect, useReducer } from 'react';
import { getErrorMessage, HandoffWriteUnknown, PordenError } from '@porden/sdk';
import type { HandoffMutation, Principal } from '@porden/contracts';
import type { z } from 'zod';
import { signInPath, signInUrl } from '@/features/auth/redirect';
import { apiClient as client } from '@/lib/api-client';
import { approvalRow, sortApprovals } from '../utils/approval-rows';
import { humanize, initials } from '../utils/format';
import { handoffRows } from '../utils/handoff-rows';
import { handoffView, type Decision } from '../utils/handoff-view';
import { pageRanges } from '../utils/page-ranges';
import { dashboardSections } from '../utils/sections';
import { dashboardReducer, initialDashboardState } from './dashboard-reducer';
import { useListParams } from './use-list-params';

/** The session ended or changed: the proxy sends this page to sign-in, or to the new session. */
function leaveForSignIn() {
  window.location.assign(signInUrl(`${window.location.pathname}${window.location.search}`));
}

function isUnauthorized(cause: unknown) {
  return cause instanceof PordenError && cause.status === 401;
}

function samePrincipal(a: Principal, b: Principal) {
  return a.id === b.id && a.organizationId === b.organizationId && a.role === b.role;
}

const pendingKey = (principal: Principal) => `porden-pending:${principal.id}`;

/**
 * Dashboard state: the session, the polled list, inbox and detail, and the decisions an approver
 * can take. Writes are never retried; an unknown outcome stays pending until it is reconciled.
 */
export function useDashboard(initialId?: string) {
  const [state, dispatch] = useReducer(dashboardReducer, initialDashboardState);
  const params = useListParams();
  const { session } = state;
  const principal = session.kind === 'ready' ? session.principal : undefined;
  const canApprove = principal?.kind === 'human' && principal.role === 'approver';
  const detail = state.detail?.id === initialId ? state.detail : undefined;
  const { status, direction, page } = params.view;

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await client.session(),
          directory = await client.organizations();
        if (active)
          dispatch({
            type: 'session_loaded',
            principal: session.principal,
            organizations: directory.items,
            pending: sessionStorage.getItem(pendingKey(session.principal)) || undefined,
          });
      } catch (cause) {
        if (!active) return;
        if (isUnauthorized(cause)) leaveForSignIn();
        else dispatch({ type: 'session_failed', error: getErrorMessage(cause) });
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
        if (!samePrincipal((await client.session()).principal, principal))
          throw new PordenError('SESSION_CHANGED', 401);
        const list = await client.listHandoffs({
          page,
          limit: 10,
          ...(status ? { status } : {}),
          ...(direction ? { direction } : {}),
        });
        const approvals = canApprove ? (await client.listPendingApprovals()).items : undefined;
        let opened;
        if (initialId) {
          const handoff = await client.getHandoff(initialId);
          opened = {
            handoff,
            history: (await client.getWorkflowHistory(handoff.workflowId)).items,
          };
        }
        if (active)
          dispatch({ type: 'refreshed', at: Date.now(), list, approvals, detail: opened });
      } catch (cause) {
        if (!active) return;
        if (isUnauthorized(cause)) leaveForSignIn();
        else dispatch({ type: 'refresh_failed', error: getErrorMessage(cause) });
      }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [principal, canApprove, page, status, direction, initialId]);

  async function perform(action: (requestId: string) => Promise<z.infer<typeof HandoffMutation>>) {
    if (!principal || state.pending) return;
    const requestId = crypto.randomUUID();
    dispatch({ type: 'write_started', requestId });
    sessionStorage.setItem(pendingKey(principal), requestId);
    try {
      if (!samePrincipal((await client.session()).principal, principal))
        throw new PordenError('SESSION_CHANGED', 401);
      const { handoff, receipt } = await action(requestId);
      sessionStorage.removeItem(pendingKey(principal));
      dispatch({
        type: 'write_succeeded',
        handoff,
        notice: `Version ${receipt.version}: ${humanize(receipt.action)}. Receipt ${receipt.receiptId}.`,
      });
    } catch (cause) {
      const unknown = cause instanceof HandoffWriteUnknown;
      if (!unknown) sessionStorage.removeItem(pendingKey(principal));
      if (isUnauthorized(cause)) leaveForSignIn();
      else dispatch({ type: 'write_failed', error: getErrorMessage(cause), unknown });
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
    if (!principal || !state.pending) return;
    dispatch({ type: 'reconcile_started' });
    try {
      const { handoff, receipt } = await client.reconcileOperation(state.pending);
      sessionStorage.removeItem(pendingKey(principal));
      dispatch({
        type: 'write_succeeded',
        handoff,
        notice: `Recovered: ${humanize(receipt.action)}. Receipt ${receipt.receiptId}.`,
      });
    } catch (cause) {
      dispatch({
        type: 'reconcile_failed',
        error:
          cause instanceof PordenError && cause.status === 404
            ? 'No committed receipt is visible yet. The operation remains unknown. Check again before another submission.'
            : getErrorMessage(cause),
      });
    }
  }

  async function signOut() {
    dispatch({ type: 'sign_out_started' });
    try {
      await client.signOut();
    } catch (cause) {
      dispatch({ type: 'sign_out_failed', error: getErrorMessage(cause) });
      return;
    }
    window.location.assign(signInPath);
  }

  return {
    loading: state.loading,
    busy: state.busy,
    error: state.error,
    notice: state.notice,
    pending: Boolean(state.pending),
    /** A write is running or has an unknown outcome; new decisions wait for it. */
    locked: state.busy || Boolean(state.pending),
    account:
      session.kind === 'ready'
        ? {
            organizationName:
              session.organizations.find((item) => item.id === session.principal.organizationId)
                ?.name ?? '',
            name: session.principal.name,
            role: session.principal.role,
            initials: initials(session.principal.name),
          }
        : undefined,
    // Only approvers have an inbox; anyone else always sees the handoff list.
    tab: canApprove ? params.view.tab : 'handoffs',
    sections: dashboardSections({
      view: params.view,
      openId: initialId,
      canApprove,
      approvalIds: state.approvals.map((item) => item.id),
    }),
    inbox: {
      rows: sortApprovals(
        state.approvals.map((item) => approvalRow(item, state.refreshedAt)),
        params.view.sort,
      ),
      sort: params.view.sort,
      sortBy: params.sortBy,
    },
    filters: {
      status,
      direction,
      setStatus: params.setStatus,
      setDirection: params.setDirection,
    },
    list:
      state.list && principal
        ? {
            total: state.list.total,
            rows: handoffRows(state.list, principal.organizationId),
            page,
            ranges: pageRanges(state.list.total, state.list.limit),
            setPage: params.setPage,
            canPrevious: page > 1 && !state.loading,
            canNext: page * state.list.limit < state.list.total && !state.loading,
            previous: () => params.setPage(page - 1),
            next: () => params.setPage(page + 1),
          }
        : undefined,
    detail: detail && principal ? handoffView(detail, state.history, principal) : undefined,
    decide,
    reconcile: () => void reconcile(),
    signOut: () => void signOut(),
  };
}

export type DashboardView = ReturnType<typeof useDashboard>;
