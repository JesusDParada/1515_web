import { ValidationError } from '../errors/DomainError';
import { AccessPolicy } from '../identity/AccessPolicy';
import type { ActorContext } from '../identity/Role';
import { assertNonEmpty, assertPositiveNumber } from '../validation/assertInvariants';

export type ReceivableConceptType = 'design' | 'construction' | 'extra';

export interface ClientReceivableProps {
  readonly id: string;
  readonly projectId: string;
  readonly conceptType: ReceivableConceptType;
  readonly description: string;
  readonly totalAmount: number;
  readonly dueDate: Date;
}

export interface ClientPaymentInput {
  readonly id: string;
  readonly receivableId: string;
  readonly amount: number;
  readonly paymentDate: Date;
  readonly receiptDocumentId: string;
}

export interface ClientPaymentRecord extends ClientPaymentInput {
  readonly recordedBy: string;
}

export interface BalanceBreakdown {
  readonly billed: number;
  readonly paid: number;
  readonly balance: number;
}

export interface LedgerSummary {
  readonly design: BalanceBreakdown;
  readonly construction: BalanceBreakdown;
  readonly extra: BalanceBreakdown;
  readonly total: BalanceBreakdown;
}

export class ClientReceivable {
  public readonly id: string;
  public readonly projectId: string;
  public readonly conceptType: ReceivableConceptType;
  public readonly description: string;
  public readonly totalAmount: number;
  public readonly dueDate: Date;

  constructor(props: ClientReceivableProps) {
    this.id = assertNonEmpty(props.id, 'Receivable id');
    this.projectId = assertNonEmpty(props.projectId, 'Project id');
    this.conceptType = props.conceptType;
    this.description = assertNonEmpty(props.description, 'Receivable description');
    this.totalAmount = assertPositiveNumber(props.totalAmount, 'Receivable amount');
    this.dueDate = new Date(props.dueDate.getTime());
    Object.freeze(this);
  }
}

export class ClientAccountLedger {
  public readonly projectId: string;
  private readonly receivables = new Map<string, ClientReceivable>();
  private readonly payments: ClientPaymentRecord[] = [];
  private static readonly accessPolicy = new AccessPolicy();

  constructor(projectId: string) {
    this.projectId = assertNonEmpty(projectId, 'Project id');
  }

  public addReceivable(receivable: ClientReceivable): void {
    if (receivable.projectId !== this.projectId) {
      throw new ValidationError('Receivable does not belong to this ledger project.');
    }
    if (this.receivables.has(receivable.id)) {
      throw new ValidationError(`Receivable "${receivable.id}" already exists.`);
    }
    this.receivables.set(receivable.id, receivable);
  }

  public recordPayment(actor: ActorContext, input: ClientPaymentInput): ClientPaymentRecord {
    ClientAccountLedger.accessPolicy.assertAllowed(
      actor,
      'upload_client_payment_receipt',
      this.projectId
    );

    const receivable = this.requireReceivable(input.receivableId);
    const amount = assertPositiveNumber(input.amount, 'Payment amount');
    const receiptDocumentId = assertNonEmpty(input.receiptDocumentId, 'Receipt document id');
    const paymentId = assertNonEmpty(input.id, 'Payment id');
    const pendingBalance = this.getPendingBalance(receivable);

    if (amount > pendingBalance) {
      throw new ValidationError(
        `Payment amount (${amount}) exceeds pending balance (${pendingBalance}).`
      );
    }

    const record: ClientPaymentRecord = Object.freeze({
      id: paymentId,
      receivableId: receivable.id,
      amount,
      paymentDate: new Date(input.paymentDate.getTime()),
      receiptDocumentId,
      recordedBy: actor.id,
    });
    this.payments.push(record);
    return record;
  }

  public getSummary(): LedgerSummary {
    const design = this.summarizeConcept('design');
    const construction = this.summarizeConcept('construction');
    const extra = this.summarizeConcept('extra');
    const billed = design.billed + construction.billed + extra.billed;
    const paid = design.paid + construction.paid + extra.paid;

    return {
      design,
      construction,
      extra,
      total: { billed, paid, balance: billed - paid },
    };
  }

  public getOverdueReceivables(referenceDate: Date): readonly ClientReceivable[] {
    const referenceMs = referenceDate.getTime();
    return [...this.receivables.values()].filter(
      (receivable) =>
        receivable.dueDate.getTime() < referenceMs && this.getPendingBalance(receivable) > 0
    );
  }

  private requireReceivable(receivableId: string): ClientReceivable {
    const receivable = this.receivables.get(receivableId);
    if (!receivable) {
      throw new ValidationError(`Receivable "${receivableId}" was not found.`);
    }
    return receivable;
  }

  private getPaidTotalFor(receivableId: string): number {
    return this.payments
      .filter((payment) => payment.receivableId === receivableId)
      .reduce((sum, payment) => sum + payment.amount, 0);
  }

  private getPendingBalance(receivable: ClientReceivable): number {
    return receivable.totalAmount - this.getPaidTotalFor(receivable.id);
  }

  private summarizeConcept(conceptType: ReceivableConceptType): BalanceBreakdown {
    const matching = [...this.receivables.values()].filter(
      (receivable) => receivable.conceptType === conceptType
    );
    const billed = matching.reduce((sum, item) => sum + item.totalAmount, 0);
    const paid = matching.reduce((sum, item) => sum + this.getPaidTotalFor(item.id), 0);
    return { billed, paid, balance: billed - paid };
  }
}
