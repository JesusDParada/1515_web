import type {
  ActiveReviewDecision,
  ActorContext,
  ClientPaymentRecord,
  ClientReceivable,
  ContractorSubmission,
  GanttTask,
  GanttTaskProps,
  LedgerSummary,
} from '@1515/domain';
import type { LegalDocumentType } from '../types/CollaboratorDatabaseRows';

export interface SubmissionReviewRepository {
  listAll(): Promise<readonly ContractorSubmission[]>;
  listByProject(projectId: string): Promise<readonly ContractorSubmission[]>;
  findById(submissionId: string): Promise<ContractorSubmission | undefined>;
  saveReview(
    submission: ContractorSubmission,
    actor: ActorContext,
    decision: ActiveReviewDecision,
    comment: string,
    reviewedAt: Date
  ): Promise<ContractorSubmission>;
  savePayment(submission: ContractorSubmission): Promise<ContractorSubmission>;
}

export interface ScheduleRepository {
  listByProject(projectId: string): Promise<readonly GanttTask[]>;
  create(task: GanttTask): Promise<GanttTask>;
}

export interface ClientBillingRow {
  readonly projectId: string;
  readonly projectCode: string;
  readonly projectName: string;
  readonly clientId: string;
  readonly clientName: string;
  readonly clientEmail: string;
  readonly clientPhone?: string;
  readonly receivables: readonly ClientReceivable[];
  readonly payments: readonly ClientPaymentRecord[];
}

export interface ClientBillingOverviewItem extends ClientBillingRow {
  readonly summary: LedgerSummary;
}

export interface FinancialBalanceRow {
  readonly projectId: string;
  readonly projectCode: string;
  readonly projectName: string;
  readonly totalIncome: number;
  readonly totalExpenses: number;
  readonly netBalance: number;
}

export interface LegalDocumentSummary {
  readonly id: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly clientId: string;
  readonly clientName: string;
  readonly docType: LegalDocumentType;
  readonly title: string;
  readonly summary?: string;
  readonly documentId: string;
  readonly webViewLink: string;
  readonly createdAtIso: string;
}

export interface FinanceLegalRepository {
  listClientBilling(): Promise<readonly ClientBillingRow[]>;
  recordClientPayment(payment: ClientPaymentRecord): Promise<ClientPaymentRecord>;
  listFinancialBalances(): Promise<readonly FinancialBalanceRow[]>;
  listLegalDocuments(): Promise<readonly LegalDocumentSummary[]>;
  createLegalDocument(input: LegalDocumentSummary): Promise<LegalDocumentSummary>;
}

export interface DesignMeetingSummary {
  readonly id: string;
  readonly projectId: string;
  readonly title: string;
  readonly meetingDateIso: string;
  readonly attendees: readonly string[];
  readonly notes?: string;
  readonly minutesDocumentId?: string;
  readonly createdBy: string;
}

export interface CreateSiteReportCommand {
  readonly id: string;
  readonly projectId: string;
  readonly reportNumber: number;
  readonly title: string;
  readonly summary: string;
  readonly progressPercent: number;
  readonly reportDate: Date;
  readonly published: boolean;
}

export interface CollaboratorOperationsRepository {
  createSiteReport(actor: ActorContext, command: CreateSiteReportCommand): Promise<void>;
  listMeetingsByProject(projectId: string): Promise<readonly DesignMeetingSummary[]>;
  createMeeting(meeting: DesignMeetingSummary): Promise<DesignMeetingSummary>;
}

export interface CreateTaskInput extends GanttTaskProps {}
