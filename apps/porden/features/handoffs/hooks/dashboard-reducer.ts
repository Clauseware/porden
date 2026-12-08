import type { HandoffDetail, HandoffList, Organization, Principal } from '@porden/contracts';
import type { z } from 'zod';

type List = z.infer<typeof HandoffList>;

export type Session =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'ready'; principal: Principal; organizations: z.infer<typeof Organization>[] };

export type DashboardState = {
  session: Session;
  /** True until the first refresh after sign-in has answered. */
  loading: boolean;
  /** When the data below was last read; waiting times are measured against it. */
  refreshedAt: number;
  list?: List;
  approvals: HandoffDetail[];
  detail?: HandoffDetail;
  history: HandoffDetail[];
  /** A decision or check is in flight. */
  busy: boolean;
  error: string;
  notice: string;
  /** Request ID of a write whose outcome is not known yet. */
  pending?: string;
};

export type DashboardAction =
  | {
      type: 'session_loaded';
      principal: Principal;
      organizations: z.infer<typeof Organization>[];
      pending?: string;
    }
  | { type: 'session_failed'; error: string }
  | {
      type: 'refreshed';
      at: number;
      list: List;
      approvals?: HandoffDetail[];
      detail?: { handoff: HandoffDetail; history: HandoffDetail[] };
    }
  | { type: 'refresh_failed'; error: string }
  | { type: 'write_started'; requestId: string }
  | { type: 'write_succeeded'; handoff: HandoffDetail; notice: string }
  /** `unknown` keeps the request pending: it may have committed and must be reconciled. */
  | { type: 'write_failed'; error: string; unknown: boolean }
  | { type: 'reconcile_started' }
  | { type: 'reconcile_failed'; error: string }
  | { type: 'sign_out_started' }
  | { type: 'sign_out_failed'; error: string };

export const initialDashboardState: DashboardState = {
  session: { kind: 'loading' },
  loading: true,
  refreshedAt: 0,
  approvals: [],
  history: [],
  busy: false,
  error: '',
  notice: '',
};

export function dashboardReducer(state: DashboardState, action: DashboardAction): DashboardState {
  switch (action.type) {
    case 'session_loaded':
      return {
        ...state,
        session: {
          kind: 'ready',
          principal: action.principal,
          organizations: action.organizations,
        },
        pending: action.pending,
      };
    case 'session_failed':
      return { ...state, session: { kind: 'failed' }, loading: false, error: action.error };
    case 'refreshed':
      return {
        ...state,
        loading: false,
        refreshedAt: action.at,
        list: action.list,
        approvals: action.approvals ?? state.approvals,
        detail: action.detail?.handoff ?? state.detail,
        history: action.detail?.history ?? state.history,
      };
    case 'refresh_failed':
      return {
        ...state,
        loading: false,
        error: action.error,
        list: undefined,
        approvals: [],
        detail: undefined,
        history: [],
      };
    case 'write_started':
      return { ...state, busy: true, error: '', notice: '', pending: action.requestId };
    case 'write_succeeded':
      return {
        ...state,
        busy: false,
        pending: undefined,
        detail: action.handoff,
        notice: action.notice,
      };
    case 'write_failed':
      return {
        ...state,
        busy: false,
        error: action.error,
        pending: action.unknown ? state.pending : undefined,
      };
    case 'reconcile_started':
      return { ...state, busy: true, error: '' };
    case 'reconcile_failed':
      return { ...state, busy: false, error: action.error };
    case 'sign_out_started':
      return { ...state, busy: true, error: '' };
    case 'sign_out_failed':
      return { ...state, busy: false, error: action.error };
  }
}
