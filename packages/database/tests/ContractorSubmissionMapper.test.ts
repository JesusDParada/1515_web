import { describe, expect, it } from 'vitest';
import { ContractorSubmission, ValidationError } from '@1515/domain';
import { ContractorSubmissionMapper } from '../src/mappers/ContractorSubmissionMapper';
import type { ContractorSubmissionWithFeedbackRow } from '../src/types/ContractorDatabaseRows';

function buildSubmissionRow(
  overrides: Partial<ContractorSubmissionWithFeedbackRow> = {}
): ContractorSubmissionWithFeedbackRow {
  return {
    id: overrides.id ?? 'sub-1',
    project_id: overrides.project_id ?? 'proj-1',
    contractor_id: overrides.contractor_id ?? 'cont-1',
    type: overrides.type ?? 'invoice',
    title: overrides.title ?? 'Cuenta de cobro corte 1',
    amount: overrides.amount ?? '12500000.00',
    document_id: overrides.document_id ?? 'doc-1',
    status: overrides.status ?? 'changes_requested',
    resident_decision: overrides.resident_decision ?? 'changes_requested',
    resident_reviewer_id: overrides.resident_reviewer_id ?? 'res-1',
    resident_comment: overrides.resident_comment ?? 'Adjuntar planilla EPS.',
    resident_reviewed_at: overrides.resident_reviewed_at ?? '2026-12-12T10:00:00.000Z',
    accountant_decision: overrides.accountant_decision ?? 'pending',
    accountant_reviewer_id: overrides.accountant_reviewer_id ?? null,
    accountant_comment: overrides.accountant_comment ?? null,
    accountant_reviewed_at: overrides.accountant_reviewed_at ?? null,
    paid_by: overrides.paid_by ?? null,
    paid_at: overrides.paid_at ?? null,
    payment_receipt_document_id: overrides.payment_receipt_document_id ?? null,
    created_at: overrides.created_at ?? '2026-12-10T09:00:00.000Z',
    updated_at: overrides.updated_at ?? '2026-12-12T10:00:00.000Z',
    submission_feedback: overrides.submission_feedback ?? [
      {
        id: 'fb-2',
        submission_id: 'sub-1',
        actor_id: 'res-1',
        actor_role: 'resident_architect',
        action: 'changes_requested',
        comment: 'Adjuntar planilla EPS.',
        created_at: '2026-12-12T10:00:00.000Z',
      },
      {
        id: 'fb-1',
        submission_id: 'sub-1',
        actor_id: 'acc-1',
        actor_role: 'accountant',
        action: 'approved',
        comment: 'Soporte RUT conforme.',
        created_at: '2026-12-11T10:00:00.000Z',
      },
    ],
  };
}

describe('ContractorSubmissionMapper', () => {
  it('maps SQL row with feedback sorted chronologically into a rehydrated entity', () => {
    const entity = ContractorSubmissionMapper.toDomain(buildSubmissionRow());

    expect(entity.id).toBe('sub-1');
    expect(entity.amount).toBe(12_500_000);
    expect(entity.status).toBe('changes_requested');
    expect(entity.residentReview.decision).toBe('changes_requested');
    expect(entity.accountantReview.decision).toBe('pending');
    expect(entity.feedbackHistory.map((item) => item.actorId)).toEqual(['acc-1', 'res-1']);
  });

  it('propagates ValidationError when numeric amount violates domain invariants', () => {
    expect(() => ContractorSubmissionMapper.toDomain(buildSubmissionRow({ amount: '0' }))).toThrow(
      ValidationError
    );
  });

  it('builds insert and resubmit update payloads cleanly', () => {
    const created = ContractorSubmission.create({
      id: 'sub-new',
      projectId: 'proj-1',
      contractorId: 'cont-1',
      type: 'quote',
      title: 'Cotización pintura',
      amount: 4_800_000,
      documentId: 'doc-q1',
    });

    expect(ContractorSubmissionMapper.toInsertRow(created)).toEqual({
      id: 'sub-new',
      project_id: 'proj-1',
      contractor_id: 'cont-1',
      type: 'quote',
      title: 'Cotización pintura',
      amount: 4_800_000,
      document_id: 'doc-q1',
      status: 'submitted',
    });

    expect(ContractorSubmissionMapper.toResubmitUpdateRow('doc-q2')).toEqual({
      document_id: 'doc-q2',
      status: 'submitted',
      resident_decision: 'pending',
      resident_reviewer_id: null,
      resident_comment: null,
      resident_reviewed_at: null,
      accountant_decision: 'pending',
      accountant_reviewer_id: null,
      accountant_comment: null,
      accountant_reviewed_at: null,
    });
  });
});
