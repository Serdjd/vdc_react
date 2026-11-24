/**
 * View model the dashboard renders.
 *
 * Deliberately free of API imports so the client component never pulls in the server-only client.
 */

export interface AssignmentSummary {
  key: string;
  musician: string;
  item: string;
  category: string;
  status: string;
  /** ISO timestamp of the assignment. */
  assignedAt: string;
}

export interface DashboardSummary {
  instruments: { total: number; assigned: number };
  uniforms: { total: number; assigned: number };
  members: { total: number; federated: number };
  assignments: AssignmentSummary[];
}
