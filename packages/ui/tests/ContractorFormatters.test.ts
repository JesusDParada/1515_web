import { describe, expect, it } from 'vitest';
import {
  formatCurrencyCop,
  formatReviewDecision,
  formatSubmissionStatus,
  formatSubmissionType,
} from '../src/formatters/contractorFormatters';

describe('contractorFormatters', () => {
  it('formats Colombian peso amounts without trailing decimals', () => {
    const formatted = formatCurrencyCop(12_500_000);
    expect(formatted).toContain('12.500.000');
    expect(formatted).not.toContain(',00');
  });

  it('translates submission types into Spanish labels', () => {
    expect(formatSubmissionType('quote')).toBe('Cotización');
    expect(formatSubmissionType('invoice')).toBe('Cuenta de cobro');
  });

  it('translates all 6 submission statuses into Spanish labels', () => {
    expect(formatSubmissionStatus('submitted')).toBe('Radicada');
    expect(formatSubmissionStatus('in_review')).toBe('En revisión');
    expect(formatSubmissionStatus('changes_requested')).toBe('Ajustes solicitados');
    expect(formatSubmissionStatus('ready_for_payment')).toBe('Lista para pago');
    expect(formatSubmissionStatus('paid')).toBe('Pagada');
    expect(formatSubmissionStatus('rejected')).toBe('Rechazada');
  });

  it('translates review decisions into Spanish labels', () => {
    expect(formatReviewDecision('pending')).toBe('Pendiente');
    expect(formatReviewDecision('approved')).toBe('Aprobada');
    expect(formatReviewDecision('changes_requested')).toBe('Ajustes solicitados');
    expect(formatReviewDecision('rejected')).toBe('Rechazada');
  });
});
