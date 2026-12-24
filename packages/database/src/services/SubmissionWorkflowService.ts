import {
  AccessPolicy,
  UnauthorizedActionError,
  type ActiveReviewDecision,
  type ActorContext,
  type ContractorSubmission,
} from '@1515/domain';
import { ResourceNotFoundError } from '../errors/ResourceNotFoundError';
import type { SubmissionReviewRepository } from '../repositories/CollaboratorContracts';

export interface RecordReviewCommand {
  readonly submissionId: string;
  readonly decision: ActiveReviewDecision;
  readonly comment?: string;
}

export interface MarkAsPaidCommand {
  readonly submissionId: string;
  readonly paymentReceiptDocumentId: string;
}

export class SubmissionWorkflowService {
  private readonly accessPolicy = new AccessPolicy();

  constructor(private readonly repository: SubmissionReviewRepository) {}

  public async listForActor(actor: ActorContext): Promise<readonly ContractorSubmission[]> {
    if (actor.hasRole('admin') || actor.hasRole('accountant')) {
      return this.repository.listAll();
    }
    if (actor.hasRole('resident_architect')) {
      const lists = await Promise.all(
        actor.getAssignedProjectIds().map((projectId) => this.repository.listByProject(projectId))
      );
      return lists.flat();
    }
    throw new UnauthorizedActionError(
      `Role "${actor.role}" is not allowed to view contractor submissions.`
    );
  }

  public async recordReview(
    actor: ActorContext,
    command: RecordReviewCommand
  ): Promise<ContractorSubmission> {
    const existing = await this.repository.findById(command.submissionId);
    if (!existing) {
      throw new ResourceNotFoundError(`Submission "${command.submissionId}" was not found.`);
    }
    this.accessPolicy.assertAllowed(actor, 'review_contractor_submission', existing.projectId);

    const reviewedAt = new Date();
    const input = { decision: command.decision, comment: command.comment, reviewedAt };
    const updated = actor.hasRole('accountant')
      ? existing.recordAccountantReview(actor, input)
      : existing.recordResidentReview(actor, input);

    return this.repository.saveReview(
      updated,
      actor,
      command.decision,
      command.comment?.trim() ?? '',
      reviewedAt
    );
  }

  public async markAsPaid(
    actor: ActorContext,
    command: MarkAsPaidCommand
  ): Promise<ContractorSubmission> {
    const existing = await this.repository.findById(command.submissionId);
    if (!existing) {
      throw new ResourceNotFoundError(`Submission "${command.submissionId}" was not found.`);
    }
    const paid = existing.markAsPaid(actor, command.paymentReceiptDocumentId, new Date());
    return this.repository.savePayment(paid);
  }
}
