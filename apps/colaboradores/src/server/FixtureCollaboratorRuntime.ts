import {
  ActorContext,
  ClientReceivable,
  ContractorSubmission,
  DriveDocument,
  GanttTask,
  type ClientPaymentRecord,
} from '@1515/domain';
import {
  CollaboratorOperationsService,
  FinanceAndLegalService,
  ScheduleGanttService,
  SubmissionWorkflowService,
  type ClientBillingRow,
  type CollaboratorOperationsRepository,
  type CreateDriveDocumentInput,
  type CreateSiteReportCommand,
  type DesignMeetingSummary,
  type DriveDocumentRepository,
  type FinanceLegalRepository,
  type FinancialBalanceRow,
  type LegalDocumentSummary,
  type ProjectSummary,
  type ScheduleRepository,
  type SubmissionReviewRepository,
} from '@1515/database';
import { CollaboratorApiController } from './CollaboratorApiController';

export const FIXTURE_COLLABORATOR_COOKIE = '1515_fixture_collaborator_session';

interface FixtureUser {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly actor: ActorContext;
}

export const FIXTURE_COLLABORATOR_USERS: readonly FixtureUser[] = [
  {
    email: 'admin@1515arquitectura.com',
    password: 'DemoAdmin2026!',
    displayName: 'Dirección 1515',
    actor: new ActorContext({ id: 'fix-admin', role: 'admin' }),
  },
  {
    email: 'residente@1515arquitectura.com',
    password: 'DemoResidente2026!',
    displayName: 'Arq. Carlos Mejía',
    actor: new ActorContext({
      id: 'fix-resident',
      role: 'resident_architect',
      assignedProjectIds: ['proj-brune'],
    }),
  },
  {
    email: 'diseno@1515arquitectura.com',
    password: 'DemoDiseno2026!',
    displayName: 'Arq. Laura Pardo',
    actor: new ActorContext({
      id: 'fix-designer',
      role: 'design_architect',
      assignedProjectIds: ['proj-brune'],
    }),
  },
  {
    email: 'contadora@1515arquitectura.com',
    password: 'DemoContadora2026!',
    displayName: 'Cont. Andrea Ortiz',
    actor: new ActorContext({ id: 'fix-accountant', role: 'accountant' }),
  },
  {
    email: 'abogada@1515arquitectura.com',
    password: 'DemoAbogada2026!',
    displayName: 'Dra. Juliana Vega',
    actor: new ActorContext({ id: 'fix-lawyer', role: 'lawyer' }),
  },
  {
    email: 'cliente.brune@1515arquitectura.com',
    password: 'DemoCliente2026!',
    displayName: 'María Camila Restrepo',
    actor: new ActorContext({
      id: 'fix-client',
      role: 'client',
      ownedProjectIds: ['proj-brune'],
    }),
  },
];

export const FIXTURE_PROJECTS: readonly ProjectSummary[] = [
  {
    id: 'proj-brune',
    code: '1515-002',
    name: 'Casa Bruné',
    slug: 'casa-brune',
    clientId: 'fix-client',
    status: 'construction',
  },
  {
    id: 'proj-essen',
    code: '1515-001',
    name: 'Essen',
    slug: 'essen',
    clientId: 'fix-client-2',
    status: 'design',
  },
];

export const FIXTURE_ASSIGNEE_NAMES: Readonly<Record<string, string>> = {
  'fix-resident': 'Arq. Carlos Mejía (Obra)',
  'fix-designer': 'Arq. Laura Pardo (Diseño)',
  'fix-admin': 'Dirección 1515',
};

const fixtureSubmissions = new Map<string, ContractorSubmission>([
  [
    'sub-brune-flow',
    ContractorSubmission.create({
      id: 'sub-brune-flow',
      projectId: 'proj-brune',
      contractorId: 'fix-contractor',
      type: 'invoice',
      title: 'Corte #2 — Estructura metálica',
      amount: 16_800_000,
      documentId: 'doc-sub-flow',
    }),
  ],
  [
    'sub-brune-paid',
    ContractorSubmission.rehydrate({
      id: 'sub-brune-paid',
      projectId: 'proj-brune',
      contractorId: 'fix-contractor',
      type: 'quote',
      title: 'Cotización inicial cimentación',
      amount: 22_000_000,
      documentId: 'doc-sub-paid',
      status: 'paid',
      residentReview: { decision: 'approved', reviewerId: 'fix-resident', comment: 'Conforme.' },
      accountantReview: { decision: 'approved', reviewerId: 'fix-accountant', comment: 'Validado.' },
      feedbackHistory: [],
      paidBy: 'fix-admin',
      paidAt: new Date('2026-12-10T15:00:00.000Z'),
      paymentReceiptDocumentId: 'doc-rec-paid',
    }),
  ],
]);

const fixtureTasks: GanttTask[] = [
  new GanttTask({
    id: 'task-design-1',
    projectId: 'proj-brune',
    phase: 'design',
    title: 'Anteproyecto y renders fachada',
    assigneeId: 'fix-designer',
    plannedStart: new Date('2026-11-15T00:00:00.000Z'),
    plannedEnd: new Date('2026-11-30T00:00:00.000Z'),
    actualStart: new Date('2026-11-15T00:00:00.000Z'),
    actualEnd: new Date('2026-11-29T00:00:00.000Z'),
    progressPercent: 100,
  }),
  new GanttTask({
    id: 'task-obra-1',
    projectId: 'proj-brune',
    phase: 'construction',
    title: 'Cimentación y vigas de amarre',
    assigneeId: 'fix-resident',
    plannedStart: new Date('2026-12-01T00:00:00.000Z'),
    plannedEnd: new Date('2026-12-15T00:00:00.000Z'),
    actualStart: new Date('2026-12-03T00:00:00.000Z'),
    actualEnd: new Date('2026-12-19T00:00:00.000Z'),
    progressPercent: 100,
    dependsOnTaskId: 'task-design-1',
  }),
];

const fixtureClientPayments: ClientPaymentRecord[] = [
  {
    id: 'cp-init',
    receivableId: 'rec-design',
    amount: 10_000_000,
    paymentDate: new Date('2026-11-20T00:00:00.000Z'),
    receiptDocumentId: 'doc-cp-init',
    recordedBy: 'fix-accountant',
  },
];

const fixtureLegalDocs: LegalDocumentSummary[] = [
  {
    id: 'leg-init',
    projectId: 'proj-brune',
    projectName: 'Casa Bruné',
    clientId: 'fix-client',
    clientName: 'María Camila Restrepo',
    docType: 'contract',
    title: 'Contrato de diseño y construcción',
    summary: 'Contrato principal firmado en notaría.',
    documentId: 'doc-leg-init',
    webViewLink: 'https://drive.google.com/file/d/leg-init/view',
    createdAtIso: '2026-11-01T12:00:00.000Z',
  },
];

const fixtureMeetings: DesignMeetingSummary[] = [
  {
    id: 'meet-1',
    projectId: 'proj-brune',
    title: 'Revisión acabados interiores y carpintería',
    meetingDateIso: '2026-12-28T15:00:00.000Z',
    attendees: ['María Camila Restrepo', 'Arq. Laura Pardo'],
    notes: 'Definir paleta de maderas y piedra sinterizada.',
    createdBy: 'fix-designer',
  },
];

const fixtureDocs = new Map<string, DriveDocument>();
const fixtureReports: CreateSiteReportCommand[] = [];

const reviewRepo: SubmissionReviewRepository = {
  async listAll() {
    return [...fixtureSubmissions.values()];
  },
  async listByProject(projectId) {
    return [...fixtureSubmissions.values()].filter((s) => s.projectId === projectId);
  },
  async findById(id) {
    return fixtureSubmissions.get(id);
  },
  async saveReview(submission) {
    fixtureSubmissions.set(submission.id, submission);
    return submission;
  },
  async savePayment(submission) {
    fixtureSubmissions.set(submission.id, submission);
    return submission;
  },
};

const scheduleRepo: ScheduleRepository = {
  async listByProject(projectId) {
    return fixtureTasks.filter((t) => t.projectId === projectId);
  },
  async create(task) {
    fixtureTasks.push(task);
    return task;
  },
};

const financeLegalRepo: FinanceLegalRepository = {
  async listClientBilling(): Promise<readonly ClientBillingRow[]> {
    return [
      {
        projectId: 'proj-brune',
        projectCode: '1515-002',
        projectName: 'Casa Bruné',
        clientId: 'fix-client',
        clientName: 'María Camila Restrepo',
        clientEmail: 'cliente.brune@1515arquitectura.com',
        clientPhone: '+57 310 555 0199',
        receivables: [
          new ClientReceivable({
            id: 'rec-design',
            projectId: 'proj-brune',
            conceptType: 'design',
            description: 'Diseño arquitectónico integral',
            totalAmount: 25_000_000,
            dueDate: new Date('2026-12-01T00:00:00.000Z'),
          }),
          new ClientReceivable({
            id: 'rec-obra',
            projectId: 'proj-brune',
            conceptType: 'construction',
            description: 'Construcción etapa 1',
            totalAmount: 120_000_000,
            dueDate: new Date('2027-02-01T00:00:00.000Z'),
          }),
        ],
        payments: [...fixtureClientPayments],
      },
    ];
  },
  async recordClientPayment(payment) {
    fixtureClientPayments.push(payment);
    return payment;
  },
  async listFinancialBalances(): Promise<readonly FinancialBalanceRow[]> {
    const income = fixtureClientPayments.reduce((sum, p) => sum + p.amount, 0);
    const expenses = [...fixtureSubmissions.values()]
      .filter((s) => s.status === 'paid')
      .reduce((sum, s) => sum + s.amount, 0);
    return [
      {
        projectId: 'proj-brune',
        projectCode: '1515-002',
        projectName: 'Casa Bruné',
        totalIncome: income,
        totalExpenses: expenses,
        netBalance: income - expenses,
      },
    ];
  },
  async listLegalDocuments() {
    return [...fixtureLegalDocs];
  },
  async createLegalDocument(input) {
    fixtureLegalDocs.unshift(input);
    return input;
  },
};

const opsRepo: CollaboratorOperationsRepository = {
  async createSiteReport(_actor, command) {
    fixtureReports.unshift(command);
  },
  async listMeetingsByProject(projectId) {
    return fixtureMeetings.filter((m) => m.projectId === projectId);
  },
  async createMeeting(meeting) {
    fixtureMeetings.unshift(meeting);
    return meeting;
  },
};

const docRepo: DriveDocumentRepository = {
  async findById(id) {
    return fixtureDocs.get(id);
  },
  async create(input: CreateDriveDocumentInput) {
    const doc = new DriveDocument({ ...input });
    fixtureDocs.set(doc.id, doc);
    return doc;
  },
};

export const fixtureWorkflowService = new SubmissionWorkflowService(reviewRepo);
export const fixtureScheduleService = new ScheduleGanttService(scheduleRepo);
export const fixtureFinanceLegalService = new FinanceAndLegalService(financeLegalRepo);
export const fixtureOperationsService = new CollaboratorOperationsService(opsRepo);
export const fixtureApiController = new CollaboratorApiController({
  workflowService: fixtureWorkflowService,
  scheduleService: fixtureScheduleService,
  financeLegalService: fixtureFinanceLegalService,
  driveDocumentRepository: docRepo,
});

export function authenticateFixtureCollaborator(email: string, password: string): string | undefined {
  const normalized = email.trim().toLowerCase();
  return FIXTURE_COLLABORATOR_USERS.find(
    (user) => user.email === normalized && user.password === password
  )?.actor.id;
}

export function findFixtureCollaboratorSession(userId: string | undefined) {
  if (!userId) return undefined;
  const user = FIXTURE_COLLABORATOR_USERS.find((item) => item.actor.id === userId);
  if (!user) return undefined;
  return { actor: user.actor, displayName: user.displayName, email: user.email };
}

export function getFixtureCreatedReports(): readonly CreateSiteReportCommand[] {
  return fixtureReports;
}
