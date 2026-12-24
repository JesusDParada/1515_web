import { describe, expect, it } from 'vitest';
import {
  ActorContext,
  ClientReceivable,
  UnauthorizedActionError,
  ValidationError,
  type ClientPaymentRecord,
} from '@1515/domain';
import type {
  ClientBillingRow,
  FinanceLegalRepository,
  FinancialBalanceRow,
  LegalDocumentSummary,
} from '../src/repositories/CollaboratorContracts';
import { FinanceAndLegalService } from '../src/services/FinanceAndLegalService';

const lawyer = new ActorContext({ id: 'law-1', role: 'lawyer' });
const accountant = new ActorContext({ id: 'acc-1', role: 'accountant' });
const admin = new ActorContext({ id: 'admin-1', role: 'admin' });
const resident = new ActorContext({
  id: 'res-1',
  role: 'resident_architect',
  assignedProjectIds: ['proj-1'],
});

class InMemoryFinanceLegalRepo implements FinanceLegalRepository {
  public readonly payments: ClientPaymentRecord[] = [];
  public readonly legalDocs: LegalDocumentSummary[] = [
    {
      id: 'leg-1',
      projectId: 'proj-1',
      projectName: 'Casa Bruné',
      clientId: 'client-1',
      clientName: 'María Camila Restrepo',
      docType: 'contract',
      title: 'Contrato de obra civil',
      documentId: 'doc-leg-1',
      webViewLink: 'https://drive.google.com/file/d/leg-1/view',
      createdAtIso: '2026-11-01T00:00:00.000Z',
    },
  ];

  async listClientBilling(): Promise<readonly ClientBillingRow[]> {
    return [
      {
        projectId: 'proj-1',
        projectCode: '1515-002',
        projectName: 'Casa Bruné',
        clientId: 'client-1',
        clientName: 'María Camila Restrepo',
        clientEmail: 'cliente.brune@1515arquitectura.com',
        clientPhone: '+57 300 000 0000',
        receivables: [
          new ClientReceivable({
            id: 'rec-design',
            projectId: 'proj-1',
            conceptType: 'design',
            description: 'Diseño arquitectónico',
            totalAmount: 20_000_000,
            dueDate: new Date('2026-12-01T00:00:00.000Z'),
          }),
          new ClientReceivable({
            id: 'rec-obra',
            projectId: 'proj-1',
            conceptType: 'construction',
            description: 'Obra fase 1',
            totalAmount: 80_000_000,
            dueDate: new Date('2027-01-15T00:00:00.000Z'),
          }),
        ],
        payments: [...this.payments],
      },
    ];
  }

  async recordClientPayment(payment: ClientPaymentRecord): Promise<ClientPaymentRecord> {
    this.payments.push(payment);
    return payment;
  }

  async listFinancialBalances(): Promise<readonly FinancialBalanceRow[]> {
    return [
      {
        projectId: 'proj-1',
        projectCode: '1515-002',
        projectName: 'Casa Bruné',
        totalIncome: 30_000_000,
        totalExpenses: 18_000_000,
        netBalance: 12_000_000,
      },
    ];
  }

  async listLegalDocuments(): Promise<readonly LegalDocumentSummary[]> {
    return [...this.legalDocs];
  }

  async createLegalDocument(input: LegalDocumentSummary): Promise<LegalDocumentSummary> {
    this.legalDocs.unshift(input);
    return input;
  }
}

describe('FinanceAndLegalService', () => {
  it('exposes client billing and contacts to lawyer, accountant, and admin only', async () => {
    const service = new FinanceAndLegalService(new InMemoryFinanceLegalRepo());

    const overview = await service.getClientBillingOverview(lawyer);
    expect(overview).toHaveLength(1);
    expect(overview[0]?.clientEmail).toBe('cliente.brune@1515arquitectura.com');
    expect(overview[0]?.summary.design.balance).toBe(20_000_000);
    expect(overview[0]?.summary.construction.balance).toBe(80_000_000);
    expect(overview[0]?.summary.total.balance).toBe(100_000_000);

    expect(await service.getClientBillingOverview(accountant)).toHaveLength(1);
    expect(await service.getClientBillingOverview(admin)).toHaveLength(1);
    await expect(service.getClientBillingOverview(resident)).rejects.toThrow(
      UnauthorizedActionError
    );
  });

  it('records client payment with receipt and blocks overpayments or unauthorized callers', async () => {
    const service = new FinanceAndLegalService(new InMemoryFinanceLegalRepo());

    await expect(
      service.recordClientPayment(resident, {
        id: 'pay-bad',
        projectId: 'proj-1',
        receivableId: 'rec-design',
        amount: 5_000_000,
        paymentDate: new Date('2026-12-10T00:00:00.000Z'),
        receiptDocumentId: 'doc-pay-1',
      })
    ).rejects.toThrow(UnauthorizedActionError);

    await expect(
      service.recordClientPayment(lawyer, {
        id: 'pay-over',
        projectId: 'proj-1',
        receivableId: 'rec-design',
        amount: 25_000_000,
        paymentDate: new Date('2026-12-10T00:00:00.000Z'),
        receiptDocumentId: 'doc-pay-1',
      })
    ).rejects.toThrow(ValidationError);

    const payment = await service.recordClientPayment(lawyer, {
      id: 'pay-ok',
      projectId: 'proj-1',
      receivableId: 'rec-design',
      amount: 12_000_000,
      paymentDate: new Date('2026-12-10T00:00:00.000Z'),
      receiptDocumentId: 'doc-pay-1',
    });
    expect(payment.recordedBy).toBe('law-1');

    const updated = await service.getClientBillingOverview(lawyer);
    expect(updated[0]?.summary.design.balance).toBe(8_000_000);
  });

  it('restricts financial balances to accountant/admin and legal docs to lawyer/admin', async () => {
    const service = new FinanceAndLegalService(new InMemoryFinanceLegalRepo());

    expect(await service.getFinancialBalances(accountant)).toHaveLength(1);
    expect(await service.getFinancialBalances(admin)).toHaveLength(1);
    await expect(service.getFinancialBalances(lawyer)).rejects.toThrow(UnauthorizedActionError);

    expect(await service.listLegalDocuments(lawyer)).toHaveLength(1);
    expect(await service.listLegalDocuments(admin)).toHaveLength(1);
    await expect(service.listLegalDocuments(accountant)).rejects.toThrow(UnauthorizedActionError);

    const added = await service.registerLegalDocument(lawyer, {
      id: 'leg-2',
      projectId: 'proj-1',
      projectName: 'Casa Bruné',
      clientId: 'client-1',
      clientName: 'María Camila Restrepo',
      docType: 'addendum',
      title: 'Otrosí #1',
      documentId: 'doc-leg-2',
      webViewLink: 'https://drive.google.com/file/d/leg-2/view',
      createdAtIso: '2026-12-15T00:00:00.000Z',
    });
    expect(added.id).toBe('leg-2');
  });
});
