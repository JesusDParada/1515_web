import { describe, expect, it } from 'vitest';
import {
  ActorContext,
  ClientReceivable,
  ContractorSubmission,
  DriveDocument,
  GanttTask,
  type ClientPaymentRecord,
} from '@1515/domain';
import {
  FinanceAndLegalService,
  ScheduleGanttService,
  SubmissionWorkflowService,
  type ClientBillingRow,
  type CreateDriveDocumentInput,
  type DriveDocumentRepository,
  type FinanceLegalRepository,
  type FinancialBalanceRow,
  type LegalDocumentSummary,
  type ScheduleRepository,
  type SubmissionReviewRepository,
} from '@1515/database';
import { CollaboratorApiController } from '../src/server/CollaboratorApiController';

const projectId = 'proj-brune';
const admin = new ActorContext({ id: 'admin-1', role: 'admin' });
const resident = new ActorContext({
  id: 'res-1',
  role: 'resident_architect',
  assignedProjectIds: [projectId],
});
const designer = new ActorContext({
  id: 'des-1',
  role: 'design_architect',
  assignedProjectIds: [projectId],
});
const accountant = new ActorContext({ id: 'acc-1', role: 'accountant' });
const lawyer = new ActorContext({ id: 'law-1', role: 'lawyer' });

function buildController() {
  const submissions = new Map<string, ContractorSubmission>([
    [
      'sub-1',
      ContractorSubmission.create({
        id: 'sub-1',
        projectId,
        contractorId: 'cont-1',
        type: 'invoice',
        title: 'Corte #1',
        amount: 10_000_000,
        documentId: 'doc-1',
      }),
    ],
  ]);
  const tasks: GanttTask[] = [
    new GanttTask({
      id: 't-1',
      projectId,
      phase: 'design',
      title: 'Anteproyecto',
      assigneeId: 'des-1',
      plannedStart: new Date('2026-12-01T00:00:00.000Z'),
      plannedEnd: new Date('2026-12-10T00:00:00.000Z'),
      progressPercent: 100,
    }),
  ];
  const payments: ClientPaymentRecord[] = [];
  const docs = new Map<string, DriveDocument>();
  const legalDocs: LegalDocumentSummary[] = [];

  const reviewRepo: SubmissionReviewRepository = {
    async listAll() {
      return [...submissions.values()];
    },
    async listByProject(pid) {
      return [...submissions.values()].filter((s) => s.projectId === pid);
    },
    async findById(id) {
      return submissions.get(id);
    },
    async saveReview(s) {
      submissions.set(s.id, s);
      return s;
    },
    async savePayment(s) {
      submissions.set(s.id, s);
      return s;
    },
  };
  const scheduleRepo: ScheduleRepository = {
    async listByProject(pid) {
      return tasks.filter((t) => t.projectId === pid);
    },
    async create(t) {
      tasks.push(t);
      return t;
    },
  };
  const financeRepo: FinanceLegalRepository = {
    async listClientBilling(): Promise<readonly ClientBillingRow[]> {
      return [
        {
          projectId,
          projectCode: '1515-002',
          projectName: 'Casa Bruné',
          clientId: 'client-1',
          clientName: 'María Camila Restrepo',
          clientEmail: 'cliente@1515.com',
          receivables: [
            new ClientReceivable({
              id: 'rec-design',
              projectId,
              conceptType: 'design',
              description: 'Diseño',
              totalAmount: 20_000_000,
              dueDate: new Date('2026-12-01T00:00:00.000Z'),
            }),
          ],
          payments: [...payments],
        },
      ];
    },
    async recordClientPayment(payment) {
      payments.push(payment);
      return payment;
    },
    async listFinancialBalances(): Promise<readonly FinancialBalanceRow[]> {
      return [];
    },
    async listLegalDocuments() {
      return [...legalDocs];
    },
    async createLegalDocument(doc) {
      legalDocs.push(doc);
      return doc;
    },
  };
  const docRepo: DriveDocumentRepository = {
    async findById(id) {
      return docs.get(id);
    },
    async create(input: CreateDriveDocumentInput) {
      const doc = new DriveDocument({ ...input });
      docs.set(doc.id, doc);
      return doc;
    },
  };

  return new CollaboratorApiController({
    workflowService: new SubmissionWorkflowService(reviewRepo),
    scheduleService: new ScheduleGanttService(scheduleRepo),
    financeLegalService: new FinanceAndLegalService(financeRepo),
    driveDocumentRepository: docRepo,
  });
}

describe('CollaboratorApiController', () => {
  it('handles review and admin-only payment workflow with exact HTTP statuses', async () => {
    const api = buildController();

    expect((await api.handleReview(undefined, 'sub-1', { decision: 'approved' })).status).toBe(401);
    expect((await api.handleReview(lawyer, 'sub-1', { decision: 'approved' })).status).toBe(403);
    expect(
      (await api.handleReview(resident, 'sub-1', { decision: 'rejected', comment: '  ' })).status
    ).toBe(400);

    expect(
      (await api.handleReview(resident, 'sub-1', { decision: 'approved', comment: 'Ok obra' }))
        .status
    ).toBe(200);
    expect(
      (
        await api.handlePay(admin, 'sub-1', {
          receiptUrl: 'https://drive.google.com/file/d/r1/view',
        })
      ).status
    ).toBe(409);

    expect(
      (await api.handleReview(accountant, 'sub-1', { decision: 'approved', comment: 'Ok fiscal' }))
        .status
    ).toBe(200);
    expect(
      (
        await api.handlePay(accountant, 'sub-1', {
          receiptUrl: 'https://drive.google.com/file/d/r1/view',
        })
      ).status
    ).toBe(403);
    expect(
      (
        await api.handlePay(resident, 'sub-1', {
          receiptUrl: 'https://drive.google.com/file/d/r1/view',
        })
      ).status
    ).toBe(403);
    expect((await api.handlePay(admin, 'sub-1', { receiptUrl: 'http://insecure' })).status).toBe(
      400
    );

    const paid = await api.handlePay(admin, 'sub-1', {
      receiptUrl: 'https://drive.google.com/file/d/rec-1/view',
    });
    expect(paid.status).toBe(200);
    expect(((await paid.json()) as { status: string }).status).toBe('paid');
  });

  it('validates schedule task permissions and dates', async () => {
    const api = buildController();
    expect(
      (
        await api.handleCreateScheduleTask(accountant, {
          projectId,
          phase: 'design',
          title: 'Planos',
          assigneeId: 'des-1',
          plannedStart: '2026-12-11',
          plannedEnd: '2026-12-20',
        })
      ).status
    ).toBe(403);

    expect(
      (
        await api.handleCreateScheduleTask(designer, {
          projectId,
          phase: 'design',
          title: 'Fechas malas',
          assigneeId: 'des-1',
          plannedStart: '2026-12-20',
          plannedEnd: '2026-12-10',
        })
      ).status
    ).toBe(400);

    const created = await api.handleCreateScheduleTask(designer, {
      projectId,
      phase: 'design',
      title: 'Renders interiores',
      assigneeId: 'des-1',
      plannedStart: '2026-12-11',
      plannedEnd: '2026-12-20',
      dependsOnTaskId: 't-1',
    });
    expect(created.status).toBe(201);
  });

  it('enforces role boundaries on client payments and legal documents', async () => {
    const api = buildController();

    expect(
      (
        await api.handleRecordClientPayment(resident, {
          projectId,
          receivableId: 'rec-design',
          amount: 5_000_000,
          paymentDate: '2026-12-15',
          receiptUrl: 'https://drive.google.com/file/d/cp1/view',
        })
      ).status
    ).toBe(403);

    expect(
      (
        await api.handleRecordClientPayment(lawyer, {
          projectId,
          receivableId: 'rec-design',
          amount: 25_000_000,
          paymentDate: '2026-12-15',
          receiptUrl: 'https://drive.google.com/file/d/cp1/view',
        })
      ).status
    ).toBe(400);

    expect(
      (
        await api.handleRecordClientPayment(lawyer, {
          projectId,
          receivableId: 'rec-design',
          amount: 5_000_000,
          paymentDate: '2026-12-15',
          receiptUrl: 'https://drive.google.com/file/d/cp1/view',
        })
      ).status
    ).toBe(201);

    expect(
      (
        await api.handleRegisterLegalDocument(accountant, {
          projectId,
          projectName: 'Casa Bruné',
          clientId: 'client-1',
          clientName: 'María Camila Restrepo',
          docType: 'contract',
          title: 'Contrato',
          driveUrl: 'https://drive.google.com/file/d/c1/view',
        })
      ).status
    ).toBe(403);

    expect(
      (
        await api.handleRegisterLegalDocument(lawyer, {
          projectId,
          projectName: 'Casa Bruné',
          clientId: 'client-1',
          clientName: 'María Camila Restrepo',
          docType: 'contract',
          title: 'Contrato obra',
          driveUrl: 'https://drive.google.com/file/d/c1/view',
        })
      ).status
    ).toBe(201);
  });
});
