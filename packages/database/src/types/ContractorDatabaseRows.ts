import type {
  ActiveReviewDecision,
  AppRole,
  ReviewDecision,
  SubmissionStatus,
  SubmissionType,
} from '@1515/domain';

export interface SubmissionFeedbackRow {
  readonly id: string;
  readonly submission_id: string;
  readonly actor_id: string;
  readonly actor_role: AppRole;
  readonly action: ActiveReviewDecision | 'resubmitted';
  readonly comment: string;
  readonly created_at: string;
}

export interface ContractorSubmissionRow {
  readonly id: string;
  readonly project_id: string;
  readonly contractor_id: string;
  readonly type: SubmissionType;
  readonly title: string;
  readonly amount: number | string;
  readonly document_id: string;
  readonly status: SubmissionStatus;
  readonly resident_decision: ReviewDecision;
  readonly resident_reviewer_id: string | null;
  readonly resident_comment: string | null;
  readonly resident_reviewed_at: string | null;
  readonly accountant_decision: ReviewDecision;
  readonly accountant_reviewer_id: string | null;
  readonly accountant_comment: string | null;
  readonly accountant_reviewed_at: string | null;
  readonly paid_by: string | null;
  readonly paid_at: string | null;
  readonly payment_receipt_document_id: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ContractorSubmissionWithFeedbackRow extends ContractorSubmissionRow {
  readonly submission_feedback: readonly SubmissionFeedbackRow[];
}

export interface ContractorSubmissionInsertRow {
  readonly id: string;
  readonly project_id: string;
  readonly contractor_id: string;
  readonly type: SubmissionType;
  readonly title: string;
  readonly amount: number;
  readonly document_id: string;
  readonly status: 'submitted';
}

export interface ContractorSubmissionResubmitRow {
  readonly document_id: string;
  readonly status: 'submitted';
  readonly resident_decision: 'pending';
  readonly resident_reviewer_id: null;
  readonly resident_comment: null;
  readonly resident_reviewed_at: null;
  readonly accountant_decision: 'pending';
  readonly accountant_reviewer_id: null;
  readonly accountant_comment: null;
  readonly accountant_reviewed_at: null;
}
