import { describe, expect, it } from 'vitest';
import { UnauthorizedActionError, ValidationError } from '../src/errors/DomainError';
import {
  ClientAccountLedger,
  ClientReceivable,
} from '../src/finance/ClientAccountLedger';
import { ActorContext } from '../src/identity/Role';

const projectId = 'proj-client-1';
const lawyer = new ActorContext({ id: 'lawyer-1', role: 'lawyer' });
const accountant = new ActorContext({ id: 'accountant-1', role: 'accountant' });
const admin = new ActorContext({ id: 'admin-1', role: 'admin' });
const resident = new ActorContext({
  id: 'resident-1',
  role: 'resident_architect',
  assignedProjectIds: [projectId],
});
const client = new ActorContext({
  id: 'client-1',
  role: 'client',
  ownedProjectIds: [projectId],
});

function buildLedger(): ClientAccountLedger {
  const ledger = new ClientAccountLedger(projectId);
  ledger.addReceivable(
    new ClientReceivable({
      id: 'rec-design',
      projectId,
      conceptType: 'design',
      description: 'Diseño arquitectónico completo',
      totalAmount: 20_000_000,
      dueDate: new Date('2026-12-01T00:00:00.000Z'),
    })
  );
  ledger.addReceivable(
    new ClientReceivable({
      id: 'rec-construction',
      projectId,
      conceptType: 'construction',
      description: 'Ejecución de obra fase 1',
      totalAmount: 100_000_000,
      dueDate: new Date('2027-01-15T00:00:00.000Z'),
    })
  );
  ledger.addReceivable(
    new ClientReceivable({
      id: 'rec-extra',
      projectId,
      conceptType: 'extra',
      description: 'Modificación iluminación exterior',
      totalAmount: 5_000_000,
      dueDate: new Date('2026-12-10T00:00:00.000Z'),
    })
  );
  return ledger;
}

describe('ClientAccountLedger', () => {
  it('validates receivable amounts and project matching', () => {
    const ledger = new ClientAccountLedger(projectId);

    expect(
      () =>
        new ClientReceivable({
          id: 'bad-1',
          projectId,
          conceptType: 'design',
          description: 'Invalid',
          totalAmount: 0,
          dueDate: new Date('2026-12-01T00:00:00.000Z'),
        })
    ).toThrow(ValidationError);

    const foreignReceivable = new ClientReceivable({
      id: 'foreign',
      projectId: 'other-project',
      conceptType: 'design',
      description: 'Otro proyecto',
      totalAmount: 1_000_000,
      dueDate: new Date('2026-12-01T00:00:00.000Z'),
    });

    expect(() => ledger.addReceivable(foreignReceivable)).toThrow(ValidationError);
  });

  it('allows only lawyer, accountant, or admin to record payments with a receipt', () => {
    const ledger = buildLedger();

    expect(() =>
      ledger.recordPayment(resident, {
        id: 'pay-1',
        receivableId: 'rec-design',
        amount: 5_000_000,
        paymentDate: new Date('2026-12-05T00:00:00.000Z'),
        receiptDocumentId: 'doc-pay-1',
      })
    ).toThrow(UnauthorizedActionError);

    expect(() =>
      ledger.recordPayment(client, {
        id: 'pay-2',
        receivableId: 'rec-design',
        amount: 5_000_000,
        paymentDate: new Date('2026-12-05T00:00:00.000Z'),
        receiptDocumentId: 'doc-pay-2',
      })
    ).toThrow(UnauthorizedActionError);

    expect(() =>
      ledger.recordPayment(lawyer, {
        id: 'pay-3',
        receivableId: 'rec-design',
        amount: 5_000_000,
        paymentDate: new Date('2026-12-05T00:00:00.000Z'),
        receiptDocumentId: '   ',
      })
    ).toThrow(ValidationError);

    ledger.recordPayment(lawyer, {
      id: 'pay-4',
      receivableId: 'rec-design',
      amount: 5_000_000,
      paymentDate: new Date('2026-12-05T00:00:00.000Z'),
      receiptDocumentId: 'doc-pay-4',
    });
    ledger.recordPayment(accountant, {
      id: 'pay-5',
      receivableId: 'rec-construction',
      amount: 40_000_000,
      paymentDate: new Date('2026-12-06T00:00:00.000Z'),
      receiptDocumentId: 'doc-pay-5',
    });
    ledger.recordPayment(admin, {
      id: 'pay-6',
      receivableId: 'rec-extra',
      amount: 5_000_000,
      paymentDate: new Date('2026-12-07T00:00:00.000Z'),
      receiptDocumentId: 'doc-pay-6',
    });

    const summary = ledger.getSummary();
    expect(summary.design).toEqual({ billed: 20_000_000, paid: 5_000_000, balance: 15_000_000 });
    expect(summary.construction).toEqual({
      billed: 100_000_000,
      paid: 40_000_000,
      balance: 60_000_000,
    });
    expect(summary.extra).toEqual({ billed: 5_000_000, paid: 5_000_000, balance: 0 });
    expect(summary.total).toEqual({
      billed: 125_000_000,
      paid: 50_000_000,
      balance: 75_000_000,
    });
  });

  it('prevents overpayments and non-positive payments', () => {
    const ledger = buildLedger();

    expect(() =>
      ledger.recordPayment(lawyer, {
        id: 'pay-zero',
        receivableId: 'rec-extra',
        amount: 0,
        paymentDate: new Date('2026-12-05T00:00:00.000Z'),
        receiptDocumentId: 'doc-zero',
      })
    ).toThrow(ValidationError);

    expect(() =>
      ledger.recordPayment(lawyer, {
        id: 'pay-over',
        receivableId: 'rec-extra',
        amount: 5_000_001,
        paymentDate: new Date('2026-12-05T00:00:00.000Z'),
        receiptDocumentId: 'doc-over',
      })
    ).toThrow(ValidationError);
  });

  it('returns only unpaid overdue receivables as of the reference date', () => {
    const ledger = buildLedger();
    ledger.recordPayment(lawyer, {
      id: 'pay-extra-full',
      receivableId: 'rec-extra',
      amount: 5_000_000,
      paymentDate: new Date('2026-12-09T00:00:00.000Z'),
      receiptDocumentId: 'doc-extra-full',
    });

    const overdue = ledger.getOverdueReceivables(new Date('2026-12-20T00:00:00.000Z'));

    expect(overdue.map((item) => item.id)).toEqual(['rec-design']);
  });
});
