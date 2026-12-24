import type { ActiveReviewDecision, ActorContext, ContractorSubmission } from '@1515/domain';
import { DatabaseError } from '../errors/DatabaseError';
import { ContractorSubmissionMapper } from '../mappers/ContractorSubmissionMapper';
import type { ContractorSubmissionWithFeedbackRow } from '../types/ContractorDatabaseRows';
import type { SubmissionReviewRepository } from './CollaboratorContracts';
import type { SupabaseWritableClientLike } from './SupabaseWritableClientLike';

const COLUMNS = [
  'id',
  'project_id',
  'contractor_id',
  'type',
  'title',
  'amount',
  'document_id',
  'status',
  'resident_decision',
  'resident_reviewer_id',
  'resident_comment',
  'resident_reviewed_at',
  'accountant_decision',
  'accountant_reviewer_id',
  'accountant_comment',
  'accountant_reviewed_at',
  'paid_by',
  'paid_at',
  'payment_receipt_document_id',
  'created_at',
  'updated_at',
  'submission_feedback ( id, submission_id, actor_id, actor_role, action, comment, created_at )',
].join(', ');

export class SupabaseSubmissionReviewRepository implements SubmissionReviewRepository {
  constructor(private readonly client: SupabaseWritableClientLike) {}

  public async listAll(): Promise<readonly ContractorSubmission[]> {
    const result = await this.client
      .from('contractor_submissions')
      .select(COLUMNS)
      .order('created_at', { ascending: false });

    if (result.error) {
      throw new DatabaseError(`Failed to list submissions: ${result.error.message}`);
    }
    const rows = (result.data ?? []) as readonly ContractorSubmissionWithFeedbackRow[];
    return rows.map((row) => ContractorSubmissionMapper.toDomain(row));
  }

  public async listByProject(projectId: string): Promise<readonly ContractorSubmission[]> {
    const result = await this.client
      .from('contractor_submissions')
      .select(COLUMNS)
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (result.error) {
      throw new DatabaseError(`Failed to list project submissions: ${result.error.message}`);
    }
    const rows = (result.data ?? []) as readonly ContractorSubmissionWithFeedbackRow[];
    return rows.map((row) => ContractorSubmissionMapper.toDomain(row));
  }

  public async findById(submissionId: string): Promise<ContractorSubmission | undefined> {
    const result = await this.client
      .from('contractor_submissions')
      .select(COLUMNS)
      .eq('id', submissionId)
      .maybeSingle();

    if (result.error) {
      throw new DatabaseError(`Failed to fetch submission: ${result.error.message}`);
    }
    if (!result.data) {
      return undefined;
    }
    return ContractorSubmissionMapper.toDomain(result.data as ContractorSubmissionWithFeedbackRow);
  }

  public async saveReview(
    submission: ContractorSubmission,
    actor: ActorContext,
    decision: ActiveReviewDecision,
    comment: string,
    reviewedAt: Date
  ): Promise<ContractorSubmission> {
    const updatePayload = actor.hasRole('accountant')
      ? {
          status: submission.status,
          accountant_decision: submission.accountantReview.decision,
          accountant_reviewer_id: submission.accountantReview.reviewerId ?? null,
          accountant_comment: submission.accountantReview.comment ?? null,
          accountant_reviewed_at: submission.accountantReview.reviewedAt?.toISOString() ?? null,
        }
      : {
          status: submission.status,
          resident_decision: submission.residentReview.decision,
          resident_reviewer_id: submission.residentReview.reviewerId ?? null,
          resident_comment: submission.residentReview.comment ?? null,
          resident_reviewed_at: submission.residentReview.reviewedAt?.toISOString() ?? null,
        };

    const updateResult = await this.client
      .from('contractor_submissions')
      .update(updatePayload)
      .eq('id', submission.id)
      .select('id')
      .single();
    if (updateResult.error) {
      throw new DatabaseError(`Failed to update submission review: ${updateResult.error.message}`);
    }

    const fbResult = await this.client.from('submission_feedback').insert({
      submission_id: submission.id,
      actor_id: actor.id,
      actor_role: actor.role,
      action: decision,
      comment,
      created_at: reviewedAt.toISOString(),
    });
    if (fbResult.error) {
      throw new DatabaseError(`Failed to insert feedback entry: ${fbResult.error.message}`);
    }

    const reloaded = await this.findById(submission.id);
    if (!reloaded) {
      throw new DatabaseError('Reviewed submission could not be reloaded.');
    }
    return reloaded;
  }

  public async savePayment(submission: ContractorSubmission): Promise<ContractorSubmission> {
    const updateResult = await this.client
      .from('contractor_submissions')
      .update({
        status: submission.status,
        paid_by: submission.paidBy ?? null,
        paid_at: submission.paidAt?.toISOString() ?? null,
        payment_receipt_document_id: submission.paymentReceiptDocumentId ?? null,
      })
      .eq('id', submission.id)
      .select('id')
      .single();
    if (updateResult.error) {
      throw new DatabaseError(`Failed to save submission payment: ${updateResult.error.message}`);
    }

    const reloaded = await this.findById(submission.id);
    if (!reloaded) {
      throw new DatabaseError('Paid submission could not be reloaded.');
    }
    return reloaded;
  }
}
