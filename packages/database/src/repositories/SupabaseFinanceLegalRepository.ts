import { ClientReceivable, type ClientPaymentRecord } from '@1515/domain';
import { DatabaseError } from '../errors/DatabaseError';
import type {
  ClientPaymentRow,
  ClientReceivableRow,
  FinancialBalanceViewRow,
  LegalDocumentJoinRow,
} from '../types/CollaboratorDatabaseRows';
import type {
  ClientBillingRow,
  FinanceLegalRepository,
  FinancialBalanceRow,
  LegalDocumentSummary,
} from './CollaboratorContracts';
import type { SupabaseWritableClientLike } from './SupabaseWritableClientLike';

interface ProjectWithClientRow {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly client_id: string;
}

interface ProfileContactRow {
  readonly id: string;
  readonly full_name: string;
  readonly email: string;
  readonly phone: string | null;
}

export class SupabaseFinanceLegalRepository implements FinanceLegalRepository {
  constructor(private readonly client: SupabaseWritableClientLike) {}

  public async listClientBilling(): Promise<readonly ClientBillingRow[]> {
    const [projectsRes, clientsRes, receivablesRes, paymentsRes] = await Promise.all([
      this.client.from('projects').select('id, code, name, client_id').order('name', { ascending: true }),
      this.client.from('profiles').select('id, full_name, email, phone').eq('role', 'client'),
      this.client.from('client_receivables').select('id, project_id, concept_type, description, total_amount, due_date'),
      this.client.from('client_payments').select('id, receivable_id, amount, payment_date, receipt_document_id, recorded_by'),
    ]);

    if (projectsRes.error) throw new DatabaseError(projectsRes.error.message);
    if (clientsRes.error) throw new DatabaseError(clientsRes.error.message);
    if (receivablesRes.error) throw new DatabaseError(receivablesRes.error.message);
    if (paymentsRes.error) throw new DatabaseError(paymentsRes.error.message);

    const contacts = new Map(
      ((clientsRes.data ?? []) as readonly ProfileContactRow[]).map((row) => [row.id, row])
    );
    const receivables = (receivablesRes.data ?? []) as readonly ClientReceivableRow[];
    const payments = (paymentsRes.data ?? []) as readonly ClientPaymentRow[];

    return ((projectsRes.data ?? []) as readonly ProjectWithClientRow[]).map((project) => {
      const contact = contacts.get(project.client_id);
      const projectReceivables = receivables.filter((row) => row.project_id === project.id);
      const receivableIds = new Set(projectReceivables.map((row) => row.id));
      const projectPayments = payments
        .filter((row) => receivableIds.has(row.receivable_id))
        .map<ClientPaymentRecord>((row) => ({
          id: row.id,
          receivableId: row.receivable_id,
          amount: Number(row.amount),
          paymentDate: new Date(`${row.payment_date}T00:00:00.000Z`),
          receiptDocumentId: row.receipt_document_id,
          recordedBy: row.recorded_by,
        }));

      return {
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        clientId: project.client_id,
        clientName: contact?.full_name ?? 'Cliente',
        clientEmail: contact?.email ?? '',
        clientPhone: contact?.phone ?? undefined,
        receivables: projectReceivables.map(
          (row) =>
            new ClientReceivable({
              id: row.id,
              projectId: row.project_id,
              conceptType: row.concept_type,
              description: row.description,
              totalAmount: Number(row.total_amount),
              dueDate: new Date(`${row.due_date}T00:00:00.000Z`),
            })
        ),
        payments: projectPayments,
      };
    });
  }

  public async recordClientPayment(payment: ClientPaymentRecord): Promise<ClientPaymentRecord> {
    const result = await this.client.from('client_payments').insert({
      id: payment.id,
      receivable_id: payment.receivableId,
      amount: payment.amount,
      payment_date: payment.paymentDate.toISOString().slice(0, 10),
      receipt_document_id: payment.receiptDocumentId,
      recorded_by: payment.recordedBy,
    });
    if (result.error) {
      throw new DatabaseError(`Failed to record client payment: ${result.error.message}`);
    }
    return payment;
  }

  public async listFinancialBalances(): Promise<readonly FinancialBalanceRow[]> {
    const result = await this.client
      .from('v_financial_balances')
      .select('project_id, project_code, project_name, total_income, total_expenses, net_balance')
      .order('project_name', { ascending: true });
    if (result.error) {
      throw new DatabaseError(`Failed to list financial balances: ${result.error.message}`);
    }
    return ((result.data ?? []) as readonly FinancialBalanceViewRow[]).map((row) => ({
      projectId: row.project_id,
      projectCode: row.project_code,
      projectName: row.project_name,
      totalIncome: Number(row.total_income),
      totalExpenses: Number(row.total_expenses),
      netBalance: Number(row.net_balance),
    }));
  }

  public async listLegalDocuments(): Promise<readonly LegalDocumentSummary[]> {
    const result = await this.client
      .from('legal_documents')
      .select(
        'id, project_id, client_id, doc_type, title, summary, document_id, created_at, projects(name), profiles!legal_documents_client_id_fkey(full_name), drive_documents(web_view_link)'
      )
      .order('created_at', { ascending: false });
    if (result.error) {
      throw new DatabaseError(`Failed to list legal documents: ${result.error.message}`);
    }
    return ((result.data ?? []) as readonly LegalDocumentJoinRow[]).map((row) => ({
      id: row.id,
      projectId: row.project_id,
      projectName: row.projects?.name ?? 'Proyecto',
      clientId: row.client_id,
      clientName: row.profiles?.full_name ?? 'Cliente',
      docType: row.doc_type,
      title: row.title,
      summary: row.summary ?? undefined,
      documentId: row.document_id,
      webViewLink: row.drive_documents?.web_view_link ?? '',
      createdAtIso: row.created_at,
    }));
  }

  public async createLegalDocument(input: LegalDocumentSummary): Promise<LegalDocumentSummary> {
    const result = await this.client.from('legal_documents').insert({
      id: input.id,
      project_id: input.projectId,
      client_id: input.clientId,
      doc_type: input.docType,
      title: input.title,
      summary: input.summary ?? null,
      document_id: input.documentId,
      uploaded_by: input.clientId,
    });
    if (result.error) {
      throw new DatabaseError(`Failed to create legal document: ${result.error.message}`);
    }
    return input;
  }
}
