import { ActorContext, ContractorSubmission, DriveDocument } from '@1515/domain';
import {
  ContractorPortalService,
  type ContractorSubmissionRepository,
  type CreateDriveDocumentInput,
  type DriveDocumentRepository,
  type ProjectRepository,
  type ProjectSummary,
} from '@1515/database';
import { ContractorPortalController } from './ContractorPortalController';
import { SubmissionApiController } from './SubmissionApiController';

export const FIXTURE_CONTRACTOR_COOKIE = '1515_fixture_contractor_session';

interface FixtureUser {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly actor: ActorContext;
}

const FIXTURE_USERS: readonly FixtureUser[] = [
  {
    email: 'contratista.civiles@1515arquitectura.com',
    password: 'DemoProveedor2026!',
    displayName: 'Obras Civiles del Norte SAS',
    actor: new ActorContext({
      id: 'fixture-contractor-1',
      role: 'contractor',
      assignedProjectIds: ['proj-brune', 'proj-essen'],
    }),
  },
  {
    email: 'cliente.brune@1515arquitectura.com',
    password: 'DemoCliente2026!',
    displayName: 'María Camila Restrepo',
    actor: new ActorContext({
      id: 'fixture-client-1',
      role: 'client',
      ownedProjectIds: ['proj-brune'],
    }),
  },
];

const FIXTURE_PROJECTS: readonly ProjectSummary[] = [
  {
    id: 'proj-brune',
    code: '1515-002',
    name: 'Casa Bruné',
    slug: 'casa-brune',
    clientId: 'fixture-client-1',
    status: 'construction',
  },
  {
    id: 'proj-essen',
    code: '1515-001',
    name: 'Essen',
    slug: 'essen',
    clientId: 'fixture-client-2',
    status: 'construction',
  },
  {
    id: 'proj-sneyco',
    code: '1515-003',
    name: 'Sneyco',
    slug: 'sneyco',
    clientId: 'fixture-client-3',
    status: 'design',
  },
];

const fixtureDocuments = new Map<string, DriveDocument>([
  [
    'doc-sub-1',
    new DriveDocument({
      id: 'doc-sub-1',
      projectId: 'proj-brune',
      driveFileId: 'drive-sub-1',
      category: 'contractor_invoice',
      title: 'Cuenta de cobro corte 1 - cimentación.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 340_000,
      webViewLink: 'https://drive.google.com/file/d/drive-sub-1/view',
      uploadedBy: 'fixture-contractor-1',
    }),
  ],
  [
    'doc-sub-2',
    new DriveDocument({
      id: 'doc-sub-2',
      projectId: 'proj-brune',
      driveFileId: 'drive-sub-2',
      category: 'contractor_invoice',
      title: 'Cuenta de cobro anticipo estructura.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 420_000,
      webViewLink: 'https://drive.google.com/file/d/drive-sub-2/view',
      uploadedBy: 'fixture-contractor-1',
    }),
  ],
  [
    'doc-receipt-2',
    new DriveDocument({
      id: 'doc-receipt-2',
      projectId: 'proj-brune',
      driveFileId: 'drive-receipt-2',
      category: 'contractor_payment_receipt',
      title: 'Comprobante transferencia Bancolombia #8841.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 195_000,
      webViewLink: 'https://drive.google.com/file/d/drive-receipt-2/view',
      uploadedBy: 'fixture-admin-1',
    }),
  ],
]);

const fixtureSubmissions: ContractorSubmission[] = [
  ContractorSubmission.rehydrate({
    id: 'sub-brune-changes',
    projectId: 'proj-brune',
    contractorId: 'fixture-contractor-1',
    type: 'invoice',
    title: 'Corte #1 — Cimentación y vigas',
    amount: 14_500_000,
    documentId: 'doc-sub-1',
    status: 'changes_requested',
    residentReview: {
      decision: 'changes_requested',
      reviewerId: 'fixture-resident-1',
      comment: 'Adjuntar planilla de seguridad social del mes vigente.',
      reviewedAt: new Date('2026-12-18T14:20:00.000Z'),
    },
    accountantReview: { decision: 'pending' },
    feedbackHistory: [
      {
        actorId: 'fixture-resident-1',
        actorRole: 'resident_architect',
        action: 'changes_requested',
        comment: 'Adjuntar planilla de seguridad social del mes vigente.',
        createdAt: new Date('2026-12-18T14:20:00.000Z'),
      },
    ],
  }),
  ContractorSubmission.rehydrate({
    id: 'sub-brune-paid',
    projectId: 'proj-brune',
    contractorId: 'fixture-contractor-1',
    type: 'invoice',
    title: 'Anticipo estructura nivel 1',
    amount: 22_000_000,
    documentId: 'doc-sub-2',
    status: 'paid',
    residentReview: {
      decision: 'approved',
      reviewerId: 'fixture-resident-1',
      comment: 'Aprobado por avance en obra.',
      reviewedAt: new Date('2026-12-10T09:00:00.000Z'),
    },
    accountantReview: {
      decision: 'approved',
      reviewerId: 'fixture-accountant-1',
      comment: 'Factura y retenciones conformes.',
      reviewedAt: new Date('2026-12-11T11:30:00.000Z'),
    },
    feedbackHistory: [
      {
        actorId: 'fixture-resident-1',
        actorRole: 'resident_architect',
        action: 'approved',
        comment: 'Aprobado por avance en obra.',
        createdAt: new Date('2026-12-10T09:00:00.000Z'),
      },
      {
        actorId: 'fixture-accountant-1',
        actorRole: 'accountant',
        action: 'approved',
        comment: 'Factura y retenciones conformes.',
        createdAt: new Date('2026-12-11T11:30:00.000Z'),
      },
    ],
    paidBy: 'fixture-admin-1',
    paidAt: new Date('2026-12-12T16:45:00.000Z'),
    paymentReceiptDocumentId: 'doc-receipt-2',
  }),
];

class FixtureProjectRepo implements ProjectRepository {
  async findByClientId(clientId: string): Promise<readonly ProjectSummary[]> {
    return FIXTURE_PROJECTS.filter((project) => project.clientId === clientId);
  }
  async findAll(): Promise<readonly ProjectSummary[]> {
    return FIXTURE_PROJECTS;
  }
  async findByIds(ids: readonly string[]): Promise<readonly ProjectSummary[]> {
    return FIXTURE_PROJECTS.filter((project) => ids.includes(project.id));
  }
}

class FixtureDriveDocRepo implements DriveDocumentRepository {
  async findById(documentId: string): Promise<DriveDocument | undefined> {
    return fixtureDocuments.get(documentId);
  }
  async create(input: CreateDriveDocumentInput): Promise<DriveDocument> {
    const doc = new DriveDocument({ ...input });
    fixtureDocuments.set(doc.id, doc);
    return doc;
  }
}

class FixtureSubmissionRepo implements ContractorSubmissionRepository {
  async listByProject(projectId: string): Promise<readonly ContractorSubmission[]> {
    return fixtureSubmissions.filter((item) => item.projectId === projectId);
  }
  async findById(projectId: string, submissionId: string): Promise<ContractorSubmission | undefined> {
    return fixtureSubmissions.find(
      (item) => item.projectId === projectId && item.id === submissionId
    );
  }
  async findByIdGlobal(submissionId: string): Promise<ContractorSubmission | undefined> {
    return fixtureSubmissions.find((item) => item.id === submissionId);
  }
  async create(submission: ContractorSubmission): Promise<ContractorSubmission> {
    fixtureSubmissions.unshift(submission);
    return submission;
  }
  async resubmit(submission: ContractorSubmission): Promise<ContractorSubmission> {
    const idx = fixtureSubmissions.findIndex((item) => item.id === submission.id);
    if (idx >= 0) {
      fixtureSubmissions[idx] = submission;
    }
    return submission;
  }
}

const fixtureDocRepo = new FixtureDriveDocRepo();
const fixtureService = new ContractorPortalService(
  new FixtureProjectRepo(),
  new FixtureSubmissionRepo(),
  fixtureDocRepo
);

export const fixtureContractorPortalController = new ContractorPortalController(fixtureService);
export const fixtureSubmissionApiController = new SubmissionApiController(
  fixtureService,
  fixtureDocRepo
);

export function authenticateFixtureContractor(
  email: string,
  password: string
): { readonly userId: string } | undefined {
  const normalized = email.trim().toLowerCase();
  const match = FIXTURE_USERS.find(
    (user) => user.email === normalized && user.password === password
  );
  return match ? { userId: match.actor.id } : undefined;
}

export function findFixtureContractorSession(
  userId: string | undefined
): { readonly actor: ActorContext; readonly displayName: string; readonly email: string } | undefined {
  if (!userId) {
    return undefined;
  }
  const match = FIXTURE_USERS.find((user) => user.actor.id === userId);
  if (!match) {
    return undefined;
  }
  return { actor: match.actor, displayName: match.displayName, email: match.email };
}
