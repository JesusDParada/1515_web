import type { ActorContext, ContractorSubmission } from '@1515/domain';
import { DatabaseError } from '../errors/DatabaseError';
import { ContractorSubmissionMapper } from '../mappers/ContractorSubmissionMapper';
import type { ContractorSubmissionWithFeedbackRow } from '../types/ContractorDatabaseRows';
import type { ContractorSubmissionRepository } from './ContractorContracts';
import type { SupabaseWritableClientLike } from './SupabaseWritableClientLike';

const SUBMISSION_WITH_FEEDBACK_COLUMNS = [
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

export class SupabaseContractorSubmissionRepository implements ContractorSubmissionRepository {
  constructor(private readonly client: SupabaseWritableClientLike) {}

  public async listByProject(projectId: string): Promise<readonly ContractorSubmission[]> {
    const result = await this.client
      .from('contractor_submissions')
      .select(SUBMISSION_WITH_FEEDBACK_COLUMNS)
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (result.error) {
      throw new DatabaseError(`Failed to list contractor submissions: ${result.error.message}`);
    }
    const rows = (result.data ?? []) as readonly ContractorSubmissionWithFeedbackRow[];
    return rows.map((row) => ContractorSubmissionMapper.toDomain(row));
  }

  public async findById(
    projectId: string,
    submissionId: string
  ): Promise<ContractorSubmission | undefined> {
    const result = await this.client
      .from('contractor_submissions')
      .select(SUBMISSION_WITH_FEEDBACK_COLUMNS)
      .eq('project_id', projectId)
      .eq('id', submissionId)
      .maybeSingle();

    if (result.error) {
      throw new DatabaseError(`Failed to fetch contractor submission: ${result.error.message}`);
    }
    if (!result.data) {
      return undefined;
    }
    return ContractorSubmissionMapper.toDomain(result.data as ContractorSubmissionWithFeedbackRow);
  }

  public async findByIdGlobal(submissionId: string): Promise<ContractorSubmission | undefined> {
    const result = await this.client
      .from('contractor_submissions')
      .select(SUBMISSION_WITH_FEEDBACK_COLUMNS)
      .eq('id', submissionId)
      .maybeSingle();

    if (result.error) {
      throw new DatabaseError(`Failed to fetch contractor submission: ${result.error.message}`);
    }
    if (!result.data) {
      return undefined;
    }
    return ContractorSubmissionMapper.toDomain(result.data as ContractorSubmissionWithFeedbackRow);
  }

  public async create(submission: ContractorSubmission): Promise<ContractorSubmission> {
    const result = await this.client
      .from('contractor_submissions')
      .insert(ContractorSubmissionMapper.toInsertRow(submission))
      .select(SUBMISSION_WITH_FEEDBACK_COLUMNS)
      .single();

    if (result.error || !result.data) {
      throw new DatabaseError(
        `Failed to create contractor submission: ${result.error?.message ?? 'empty response'}`
      );
    }
    return ContractorSubmissionMapper.toDomain(result.data as ContractorSubmissionWithFeedbackRow);
  }

  public async resubmit(
    submission: ContractorSubmission,
    actor: ActorContext,
    note: string,
    resubmittedAt: Date
  ): Promise<ContractorSubmission> {
    const updateResult = await this.client
      .from('contractor_submissions')
      .update(ContractorSubmissionMapper.toResubmitUpdateRow(submission.documentId))
      .eq('id', submission.id)
      .select('id')
      .single();

    if (updateResult.error) {
      throw new DatabaseError(
        `Failed to resubmit contractor submission: ${updateResult.error.message}`
      );
    }

    const feedbackResult = await this.client.from('submission_feedback').insert({
      submission_id: submission.id,
      actor_id: actor.id,
      actor_role: actor.role,
      action: 'resubmitted',
      comment: note,
      created_at: resubmittedAt.toISOString(),
    });

    if (feedbackResult.error) {
      throw new DatabaseError(
        `Failed to record resubmission feedback: ${feedbackResult.error.message}`
      );
    }

    const refreshed = await this.findByIdGlobal(submission.id);
    if (!refreshed) {
      throw new DatabaseError('Resubmitted contractor submission could not be reloaded.');
    }
    return refreshed;
  }
}
