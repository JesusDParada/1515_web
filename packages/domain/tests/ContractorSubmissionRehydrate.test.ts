import { describe, expect, it } from 'vitest';
import { ContractorSubmission } from '../src/contractors/ContractorSubmission';
import { ValidationError } from '../src/errors/DomainError';
import { ActorContext } from '../src/identity/Role';

const projectId = 'proj-obra-1';
const contractor = new ActorContext({
  id: 'contractor-1',
  role: 'contractor',
  assignedProjectIds: [projectId, 'proj-obra-2'],
});

describe('ActorContext.getAssignedProjectIds', () => {
  it('returns an immutable snapshot of assigned project identifiers', () => {
    const ids = contractor.getAssignedProjectIds();

    expect(ids).toEqual(['proj-obra-1', 'proj-obra-2']);
    expect(Object.isFrozen(ids)).toBe(true);
  });
});

describe('ContractorSubmission.rehydrate', () => {
  it('restores a paid submission with review slots, feedback history, and admin receipt metadata', () => {
    const reviewedAt = new Date('2026-12-12T10:00:00.000Z');
    const paidAt = new Date('2026-12-15T16:30:00.000Z');

    const restored = ContractorSubmission.rehydrate({
      id: 'sub-paid-1',
      projectId,
      contractorId: contractor.id,
      type: 'invoice',
      title: 'Corte de obra #2',
      amount: 18_500_000,
      documentId: 'doc-inv-2',
      status: 'paid',
      residentReview: {
        decision: 'approved',
        reviewerId: 'res-1',
        comment: 'Obra recibida a satisfacción.',
        reviewedAt,
      },
      accountantReview: {
        decision: 'approved',
        reviewerId: 'acc-1',
        comment: 'Factura y retenciones validadas.',
        reviewedAt,
      },
      feedbackHistory: [
        {
          actorId: 'res-1',
          actorRole: 'resident_architect',
          action: 'approved',
          comment: 'Obra recibida a satisfacción.',
          createdAt: reviewedAt,
        },
      ],
      paidBy: 'admin-1',
      paidAt,
      paymentReceiptDocumentId: 'doc-receipt-2',
    });

    expect(restored.status).toBe('paid');
    expect(restored.residentReview.reviewerId).toBe('res-1');
    expect(restored.accountantReview.reviewerId).toBe('acc-1');
    expect(restored.feedbackHistory).toHaveLength(1);
    expect(restored.paidBy).toBe('admin-1');
    expect(restored.paidAt).toEqual(paidAt);
    expect(restored.paymentReceiptDocumentId).toBe('doc-receipt-2');
  });

  it('rejects rehydrating a paid submission without receipt, payer, or payment date', () => {
    const baseProps = {
      id: 'sub-bad-paid',
      projectId,
      contractorId: contractor.id,
      type: 'invoice' as const,
      title: 'Sin comprobante',
      amount: 1_000_000,
      documentId: 'doc-1',
      status: 'paid' as const,
      residentReview: { decision: 'approved' as const },
      accountantReview: { decision: 'approved' as const },
      feedbackHistory: [],
    };

    expect(() => ContractorSubmission.rehydrate(baseProps)).toThrow(ValidationError);
    expect(() =>
      ContractorSubmission.rehydrate({
        ...baseProps,
        paidBy: 'admin-1',
        paidAt: new Date('2026-12-15T00:00:00.000Z'),
      })
    ).toThrow(ValidationError);
  });

  it('allows owner contractor to resubmit a rehydrated changes_requested submission', () => {
    const restored = ContractorSubmission.rehydrate({
      id: 'sub-changes-1',
      projectId,
      contractorId: contractor.id,
      type: 'quote',
      title: 'Cotización ventanería',
      amount: 9_200_000,
      documentId: 'doc-q-v1',
      status: 'changes_requested',
      residentReview: {
        decision: 'changes_requested',
        reviewerId: 'res-1',
        comment: 'Detallar calibre de perfiles.',
        reviewedAt: new Date('2026-12-14T12:00:00.000Z'),
      },
      accountantReview: { decision: 'pending' },
      feedbackHistory: [
        {
          actorId: 'res-1',
          actorRole: 'resident_architect',
          action: 'changes_requested',
          comment: 'Detallar calibre de perfiles.',
          createdAt: new Date('2026-12-14T12:00:00.000Z'),
        },
      ],
    });

    const resubmitted = restored.resubmit(
      contractor,
      'doc-q-v2',
      'Se adjunta cuadro de calibres actualizado.',
      new Date('2026-12-16T09:00:00.000Z')
    );

    expect(resubmitted.status).toBe('submitted');
    expect(resubmitted.documentId).toBe('doc-q-v2');
    expect(resubmitted.residentReview.decision).toBe('pending');
    expect(resubmitted.accountantReview.decision).toBe('pending');
    expect(resubmitted.feedbackHistory).toHaveLength(2);
  });
});
