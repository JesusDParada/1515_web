import { describe, expect, it } from 'vitest';
import {
  ContractorSubmission,
  type SubmissionType,
} from '../src/contractors/ContractorSubmission';
import {
  InvalidStateTransitionError,
  UnauthorizedActionError,
  ValidationError,
} from '../src/errors/DomainError';
import { ActorContext } from '../src/identity/Role';

const projectId = 'proj-obra-1';
const contractor = new ActorContext({
  id: 'contractor-1',
  role: 'contractor',
  assignedProjectIds: [projectId],
});
const otherContractor = new ActorContext({
  id: 'contractor-2',
  role: 'contractor',
  assignedProjectIds: [projectId],
});
const resident = new ActorContext({
  id: 'resident-1',
  role: 'resident_architect',
  assignedProjectIds: [projectId],
});
const accountant = new ActorContext({ id: 'accountant-1', role: 'accountant' });
const admin = new ActorContext({ id: 'admin-1', role: 'admin' });
const designer = new ActorContext({
  id: 'designer-1',
  role: 'design_architect',
  assignedProjectIds: [projectId],
});

function createSubmission(
  overrides: Partial<{
    type: SubmissionType;
    amount: number;
    documentId: string;
  }> = {}
): ContractorSubmission {
  return ContractorSubmission.create({
    id: 'sub-1',
    projectId,
    contractorId: contractor.id,
    type: overrides.type ?? 'invoice',
    title: 'Cuenta de cobro corte 1',
    amount: overrides.amount ?? 12_500_000,
    documentId: overrides.documentId ?? 'doc-invoice-v1',
  });
}

describe('ContractorSubmission', () => {
  it('starts in submitted status with pending resident and accountant reviews', () => {
    const submission = createSubmission({ type: 'quote' });

    expect(submission.status).toBe('submitted');
    expect(submission.residentReview.decision).toBe('pending');
    expect(submission.accountantReview.decision).toBe('pending');
    expect(submission.feedbackHistory).toHaveLength(0);
    expect(() => createSubmission({ amount: 0 })).toThrow(ValidationError);
    expect(() => createSubmission({ amount: -100 })).toThrow(ValidationError);
  });

  it('enforces role authorization and mandatory comments for changes or rejections', () => {
    const submission = createSubmission();

    expect(() =>
      submission.recordResidentReview(accountant, {
        decision: 'approved',
        comment: 'Looks good',
      })
    ).toThrow(UnauthorizedActionError);

    expect(() =>
      submission.recordAccountantReview(resident, {
        decision: 'approved',
        comment: 'Looks good',
      })
    ).toThrow(UnauthorizedActionError);

    expect(() =>
      submission.recordResidentReview(resident, {
        decision: 'changes_requested',
        comment: '   ',
      })
    ).toThrow(ValidationError);

    expect(() =>
      submission.recordAccountantReview(accountant, {
        decision: 'rejected',
        comment: '',
      })
    ).toThrow(ValidationError);
  });

  it('moves to in_review after one approval and ready_for_payment after both approve', () => {
    const initial = createSubmission();
    const afterResident = initial.recordResidentReview(resident, {
      decision: 'approved',
      comment: 'Avance verificado en obra.',
    });

    expect(afterResident.status).toBe('in_review');

    const ready = afterResident.recordAccountantReview(accountant, {
      decision: 'approved',
      comment: 'Soporte fiscal conforme.',
    });

    expect(ready.status).toBe('ready_for_payment');
    expect(ready.feedbackHistory).toHaveLength(2);
  });

  it('allows owner contractor to resubmit after changes_requested while keeping feedback history', () => {
    const changesRequested = createSubmission().recordResidentReview(resident, {
      decision: 'changes_requested',
      comment: 'Adjuntar planilla de seguridad social.',
    });

    expect(changesRequested.status).toBe('changes_requested');

    expect(() =>
      changesRequested.resubmit(otherContractor, 'doc-invoice-v2', 'Corregido')
    ).toThrow(UnauthorizedActionError);

    const resubmitted = changesRequested.resubmit(
      contractor,
      'doc-invoice-v2',
      'Se adjunta planilla actualizada.'
    );

    expect(resubmitted.status).toBe('submitted');
    expect(resubmitted.documentId).toBe('doc-invoice-v2');
    expect(resubmitted.residentReview.decision).toBe('pending');
    expect(resubmitted.accountantReview.decision).toBe('pending');
    expect(resubmitted.feedbackHistory).toHaveLength(2);
  });

  it('marks as rejected when either reviewer rejects and blocks further review transitions', () => {
    const rejected = createSubmission().recordAccountantReview(accountant, {
      decision: 'rejected',
      comment: 'Monto no coincide con contrato.',
    });

    expect(rejected.status).toBe('rejected');
    expect(() =>
      rejected.recordResidentReview(resident, { decision: 'approved', comment: 'Ok' })
    ).toThrow(InvalidStateTransitionError);
  });

  it('requires admin, ready_for_payment status, and receipt document id to mark as paid', () => {
    const paidAt = new Date('2026-12-20T15:00:00.000Z');
    const submitted = createSubmission();
    const ready = submitted
      .recordResidentReview(resident, { decision: 'approved' })
      .recordAccountantReview(accountant, { decision: 'approved' });

    expect(() => ready.markAsPaid(accountant, 'doc-receipt-1', paidAt)).toThrow(
      UnauthorizedActionError
    );
    expect(() => ready.markAsPaid(designer, 'doc-receipt-1', paidAt)).toThrow(
      UnauthorizedActionError
    );
    expect(() => submitted.markAsPaid(admin, 'doc-receipt-1', paidAt)).toThrow(
      InvalidStateTransitionError
    );
    expect(() => ready.markAsPaid(admin, '   ', paidAt)).toThrow(ValidationError);

    const paid = ready.markAsPaid(admin, 'doc-receipt-1', paidAt);
    expect(paid.status).toBe('paid');
    expect(paid.paymentReceiptDocumentId).toBe('doc-receipt-1');
    expect(paid.paidBy).toBe(admin.id);
    expect(paid.paidAt).toEqual(paidAt);
    expect(() => paid.markAsPaid(admin, 'doc-receipt-2', paidAt)).toThrow(
      InvalidStateTransitionError
    );
  });
});
