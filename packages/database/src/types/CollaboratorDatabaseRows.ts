import type { ReceivableConceptType, SchedulePhase } from '@1515/domain';

export type LegalDocumentType = 'contract' | 'addendum' | 'minutes' | 'other';

export interface ScheduleTaskRow {
  readonly id: string;
  readonly project_id: string;
  readonly phase: SchedulePhase;
  readonly parent_task_id: string | null;
  readonly depends_on_task_id: string | null;
  readonly title: string;
  readonly assignee_id: string;
  readonly planned_start: string;
  readonly planned_end: string;
  readonly actual_start: string | null;
  readonly actual_end: string | null;
  readonly progress_percent: number;
}

export interface ClientReceivableRow {
  readonly id: string;
  readonly project_id: string;
  readonly concept_type: ReceivableConceptType;
  readonly description: string;
  readonly total_amount: number | string;
  readonly due_date: string;
}

export interface ClientPaymentRow {
  readonly id: string;
  readonly receivable_id: string;
  readonly amount: number | string;
  readonly payment_date: string;
  readonly receipt_document_id: string;
  readonly recorded_by: string;
}

export interface FinancialBalanceViewRow {
  readonly project_id: string;
  readonly project_code: string;
  readonly project_name: string;
  readonly total_income: number | string;
  readonly total_expenses: number | string;
  readonly net_balance: number | string;
}

export interface LegalDocumentJoinRow {
  readonly id: string;
  readonly project_id: string;
  readonly client_id: string;
  readonly doc_type: LegalDocumentType;
  readonly title: string;
  readonly summary: string | null;
  readonly document_id: string;
  readonly created_at: string;
  readonly projects: { readonly name: string } | null;
  readonly profiles: { readonly full_name: string } | null;
  readonly drive_documents: { readonly web_view_link: string } | null;
}

export interface DesignMeetingRow {
  readonly id: string;
  readonly project_id: string;
  readonly title: string;
  readonly meeting_date: string;
  readonly attendees: readonly string[];
  readonly notes: string | null;
  readonly minutes_document_id: string | null;
  readonly created_by: string;
}
