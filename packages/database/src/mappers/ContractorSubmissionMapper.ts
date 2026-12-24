import {
  ContractorSubmission,
  type ReviewDecision,
  type ReviewSlot,
  type SubmissionFeedbackEntry,
} from '@1515/domain';
import type {
  ContractorSubmissionInsertRow,
  ContractorSubmissionResubmitRow,
  ContractorSubmissionWithFeedbackRow,
  SubmissionFeedbackRow,
} from '../types/ContractorDatabaseRows';

function mapReviewSlot(
  decision: ReviewDecision,
  reviewerId: string | null,
  comment: string | null,
  reviewedAt: string | null
): ReviewSlot {
  return {
    decision,
    reviewerId: reviewerId ?? undefined,
    comment: comment ?? undefined,
    reviewedAt: reviewedAt ? new Date(reviewedAt) : undefined,
  };
}

function mapFeedbackHistory(rows: readonly SubmissionFeedbackRow[]): SubmissionFeedbackEntry[] {
  return [...rows]
    .sort((left, right) => left.created_at.localeCompare(right.created_at))
    .map((entry) => ({
      actorId: entry.actor_id,
      actorRole: entry.actor_role,
      action: entry.action,
      comment: entry.comment,
      createdAt: new Date(entry.created_at),
    }));
}

export class ContractorSubmissionMapper {
  public static toDomain(row: ContractorSubmissionWithFeedbackRow): ContractorSubmission {
    return ContractorSubmission.rehydrate({
      id: row.id,
      projectId: row.project_id,
      contractorId: row.contractor_id,
      type: row.type,
      title: row.title,
      amount: Number(row.amount),
      documentId: row.document_id,
      status: row.status,
      residentReview: mapReviewSlot(
        row.resident_decision,
        row.resident_reviewer_id,
        row.resident_comment,
        row.resident_reviewed_at
      ),
      accountantReview: mapReviewSlot(
        row.accountant_decision,
        row.accountant_reviewer_id,
        row.accountant_comment,
        row.accountant_reviewed_at
      ),
      feedbackHistory: mapFeedbackHistory(row.submission_feedback),
      paidBy: row.paid_by ?? undefined,
      paidAt: row.paid_at ? new Date(row.paid_at) : undefined,
      paymentReceiptDocumentId: row.payment_receipt_document_id ?? undefined,
    });
  }

  public static toInsertRow(submission: ContractorSubmission): ContractorSubmissionInsertRow {
    return {
      id: submission.id,
      project_id: submission.projectId,
      contractor_id: submission.contractorId,
      type: submission.type,
      title: submission.title,
      amount: submission.amount,
      document_id: submission.documentId,
      status: 'submitted',
    };
  }

  public static toResubmitUpdateRow(updatedDocumentId: string): ContractorSubmissionResubmitRow {
    return {
      document_id: updatedDocumentId,
      status: 'submitted',
      resident_decision: 'pending',
      resident_reviewer_id: null,
      resident_comment: null,
      resident_reviewed_at: null,
      accountant_decision: 'pending',
      accountant_reviewer_id: null,
      accountant_comment: null,
      accountant_reviewed_at: null,
    };
  }
}
