import {
  AccessPolicy,
  ClientAccountLedger,
  type ActorContext,
  type ClientPaymentRecord,
} from '@1515/domain';
import { ResourceNotFoundError } from '../errors/ResourceNotFoundError';
import type {
  ClientBillingOverviewItem,
  ClientBillingRow,
  FinanceLegalRepository,
  FinancialBalanceRow,
  LegalDocumentSummary,
} from '../repositories/CollaboratorContracts';

export interface RecordClientPaymentCommand {
  readonly id: string;
  readonly projectId: string;
  readonly receivableId: string;
  readonly amount: number;
  readonly paymentDate: Date;
  readonly receiptDocumentId: string;
}

function buildLedger(row: ClientBillingRow): ClientAccountLedger {
  const ledger = new ClientAccountLedger(row.projectId);
  for (const receivable of row.receivables) {
    ledger.addReceivable(receivable);
  }
  const replayActor = {
    id: 'system-replay',
    role: 'admin',
    hasRole: (role: string) => role === 'admin',
    ownsProject: () => true,
    isAssignedToProject: () => true,
  } as unknown as ActorContext;

  for (const payment of row.payments) {
    ledger.recordPayment(replayActor, {
      id: payment.id,
      receivableId: payment.receivableId,
      amount: payment.amount,
      paymentDate: payment.paymentDate,
      receiptDocumentId: payment.receiptDocumentId,
    });
  }
  return ledger;
}

export class FinanceAndLegalService {
  private readonly accessPolicy = new AccessPolicy();

  constructor(private readonly repository: FinanceLegalRepository) {}

  public async getClientBillingOverview(
    actor: ActorContext
  ): Promise<readonly ClientBillingOverviewItem[]> {
    this.accessPolicy.assertAllowed(actor, 'view_client_billing', '*');
    const rows = await this.repository.listClientBilling();
    return rows.map((row) => ({
      ...row,
      summary: buildLedger(row).getSummary(),
    }));
  }

  public async recordClientPayment(
    actor: ActorContext,
    command: RecordClientPaymentCommand
  ): Promise<ClientPaymentRecord> {
    this.accessPolicy.assertAllowed(actor, 'upload_client_payment_receipt', command.projectId);
    const rows = await this.repository.listClientBilling();
    const target = rows.find((row) => row.projectId === command.projectId);
    if (!target) {
      throw new ResourceNotFoundError(`Project "${command.projectId}" was not found.`);
    }
    const ledger = buildLedger(target);
    const record = ledger.recordPayment(actor, {
      id: command.id,
      receivableId: command.receivableId,
      amount: command.amount,
      paymentDate: command.paymentDate,
      receiptDocumentId: command.receiptDocumentId,
    });
    return this.repository.recordClientPayment(record);
  }

  public async getFinancialBalances(actor: ActorContext): Promise<readonly FinancialBalanceRow[]> {
    this.accessPolicy.assertAllowed(actor, 'manage_financials', '*');
    return this.repository.listFinancialBalances();
  }

  public async listLegalDocuments(actor: ActorContext): Promise<readonly LegalDocumentSummary[]> {
    this.accessPolicy.assertAllowed(actor, 'manage_legal_documents', '*');
    return this.repository.listLegalDocuments();
  }

  public async registerLegalDocument(
    actor: ActorContext,
    input: LegalDocumentSummary
  ): Promise<LegalDocumentSummary> {
    this.accessPolicy.assertAllowed(actor, 'manage_legal_documents', input.projectId);
    return this.repository.createLegalDocument(input);
  }
}
