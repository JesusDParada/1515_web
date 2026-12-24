import { describe, expect, it } from 'vitest';
import {
  ActorContext,
  ContractorSubmission,
  InvalidStateTransitionError,
  UnauthorizedActionError,
  ValidationError,
} from '@1515/domain';
import { SubmissionWorkflowService } from '../src/services/SubmissionWorkflowService';
import type { SubmissionReviewRepository } from '../src/repositories/CollaboratorContracts';

const projectId = 'proj-brune';
const resident = new ActorContext({
  id: 'res-1',
  role: 'resident_architect',
  assignedProjectIds: [projectId],
});
const accountant = new ActorContext({ id: 'acc-1', role: 'accountant' });
const admin = new ActorContext({ id: 'admin-1', role: 'admin' });
const designer = new ActorContext({
  id: 'des-1',
  role: 'design_architect',
  assignedProjectIds: [projectId],
});
const lawyer = new ActorContext({ id: 'law-1', role: 'lawyer' });

class InMemoryReviewRepo implements SubmissionReviewRepository {
  public readonly items = new Map<string, ContractorSubmission>([
    [
      'sub-1',
      ContractorSubmission.create({
        id: 'sub-1',
        projectId,
        contractorId: 'cont-1',
        type: 'invoice',
        title: 'Corte #1',
        amount: 10_000_000,
        documentId: 'doc-1',
      }),
    ],
  ]);

  async listAll(): Promise<readonly ContractorSubmission[]> {
    return [...this.items.values()];
  }
  async listByProject(targetProjectId: string): Promise<readonly ContractorSubmission[]> {
    return [...this.items.values()].filter((item) => item.projectId === targetProjectId);
  }
  async findById(submissionId: string): Promise<ContractorSubmission | undefined> {
    return this.items.get(submissionId);
  }
  async saveReview(submission: ContractorSubmission): Promise<ContractorSubmission> {
    this.items.set(submission.id, submission);
    return submission;
  }
  async savePayment(submission: ContractorSubmission): Promise<ContractorSubmission> {
    this.items.set(submission.id, submission);
    return submission;
  }
}

describe('SubmissionWorkflowService', () => {
  it('advances from submitted to in_review to ready_for_payment and then paid by admin', async () => {
    const repo = new InMemoryReviewRepo();
    const service = new SubmissionWorkflowService(repo);

    const afterResident = await service.recordReview(resident, {
      submissionId: 'sub-1',
      decision: 'approved',
      comment: 'Avance recibido en obra.',
    });
    expect(afterResident.status).toBe('in_review');

    const ready = await service.recordReview(accountant, {
      submissionId: 'sub-1',
      decision: 'approved',
      comment: 'Soportes tributarios al día.',
    });
    expect(ready.status).toBe('ready_for_payment');
    expect(ready.feedbackHistory).toHaveLength(2);

    const paid = await service.markAsPaid(admin, {
      submissionId: 'sub-1',
      paymentReceiptDocumentId: 'doc-receipt-1',
    });
    expect(paid.status).toBe('paid');
    expect(paid.paymentReceiptDocumentId).toBe('doc-receipt-1');
  });

  it('rejects unauthorized reviewers and non-admin payment execution', async () => {
    const service = new SubmissionWorkflowService(new InMemoryReviewRepo());

    await expect(
      service.recordReview(designer, { submissionId: 'sub-1', decision: 'approved', comment: 'Ok' })
    ).rejects.toThrow(UnauthorizedActionError);

    await expect(
      service.recordReview(lawyer, { submissionId: 'sub-1', decision: 'approved', comment: 'Ok' })
    ).rejects.toThrow(UnauthorizedActionError);

    await service.recordReview(resident, { submissionId: 'sub-1', decision: 'approved' });
    await service.recordReview(accountant, { submissionId: 'sub-1', decision: 'approved' });

    await expect(
      service.markAsPaid(accountant, {
        submissionId: 'sub-1',
        paymentReceiptDocumentId: 'doc-receipt-1',
      })
    ).rejects.toThrow(UnauthorizedActionError);
  });

  it('rejects payment before ready_for_payment or without receipt document id', async () => {
    const repo = new InMemoryReviewRepo();
    const service = new SubmissionWorkflowService(repo);

    await service.recordReview(resident, { submissionId: 'sub-1', decision: 'approved' });
    await expect(
      service.markAsPaid(admin, {
        submissionId: 'sub-1',
        paymentReceiptDocumentId: 'doc-receipt-1',
      })
    ).rejects.toThrow(InvalidStateTransitionError);

    await service.recordReview(accountant, { submissionId: 'sub-1', decision: 'approved' });
    await expect(
      service.markAsPaid(admin, {
        submissionId: 'sub-1',
        paymentReceiptDocumentId: '   ',
      })
    ).rejects.toThrow(ValidationError);
  });
});
