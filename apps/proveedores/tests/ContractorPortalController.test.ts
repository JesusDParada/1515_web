import { describe, expect, it } from 'vitest';
import { ActorContext, ContractorSubmission, DriveDocument } from '@1515/domain';
import {
  ContractorPortalService,
  type ContractorSubmissionRepository,
  type CreateDriveDocumentInput,
  type DriveDocumentRepository,
  type ProjectRepository,
  type ProjectSummary,
} from '@1515/database';
import { ContractorPortalController } from '../src/server/ContractorPortalController';

const projectA: ProjectSummary = {
  id: 'proj-a',
  code: '1515-002',
  name: 'Casa Bruné',
  slug: 'casa-brune',
  clientId: 'client-1',
  status: 'construction',
};

const projectB: ProjectSummary = {
  id: 'proj-b',
  code: '1515-003',
  name: 'Sneyco',
  slug: 'sneyco',
  clientId: 'client-2',
  status: 'design',
};

const contractor = new ActorContext({
  id: 'cont-1',
  role: 'contractor',
  assignedProjectIds: ['proj-a'],
});
const client = new ActorContext({ id: 'client-1', role: 'client', ownedProjectIds: ['proj-a'] });

const doc1 = new DriveDocument({
  id: 'doc-1',
  projectId: 'proj-a',
  driveFileId: 'drive-1',
  category: 'contractor_invoice',
  title: 'Factura #1',
  mimeType: 'application/pdf',
  sizeBytes: 250_000,
  webViewLink: 'https://drive.google.com/file/d/drive-1/view',
  uploadedBy: 'cont-1',
});

const receiptDoc = new DriveDocument({
  id: 'doc-receipt',
  projectId: 'proj-a',
  driveFileId: 'drive-receipt',
  category: 'contractor_payment_receipt',
  title: 'Comprobante transferencia',
  mimeType: 'application/pdf',
  sizeBytes: 180_000,
  webViewLink: 'https://drive.google.com/file/d/drive-receipt/view',
  uploadedBy: 'admin-1',
});

const items = [
  ContractorSubmission.rehydrate({
    id: 'sub-changes',
    projectId: 'proj-a',
    contractorId: 'cont-1',
    type: 'invoice',
    title: 'Corte #1',
    amount: 7_500_000,
    documentId: 'doc-1',
    status: 'changes_requested',
    residentReview: {
      decision: 'changes_requested',
      reviewerId: 'res-1',
      comment: 'Falta acta firmada.',
      reviewedAt: new Date('2026-12-12T10:00:00.000Z'),
    },
    accountantReview: { decision: 'pending' },
    feedbackHistory: [
      {
        actorId: 'res-1',
        actorRole: 'resident_architect',
        action: 'changes_requested',
        comment: 'Falta acta firmada.',
        createdAt: new Date('2026-12-12T10:00:00.000Z'),
      },
    ],
  }),
  ContractorSubmission.rehydrate({
    id: 'sub-paid',
    projectId: 'proj-a',
    contractorId: 'cont-1',
    type: 'invoice',
    title: 'Corte pagado',
    amount: 11_000_000,
    documentId: 'doc-1',
    status: 'paid',
    residentReview: { decision: 'approved' },
    accountantReview: { decision: 'approved' },
    feedbackHistory: [],
    paidBy: 'admin-1',
    paidAt: new Date('2026-12-16T14:00:00.000Z'),
    paymentReceiptDocumentId: 'doc-receipt',
  }),
];

class StubProjectRepo implements ProjectRepository {
  async findByClientId(): Promise<readonly ProjectSummary[]> {
    return [projectA];
  }
  async findAll(): Promise<readonly ProjectSummary[]> {
    return [projectA, projectB];
  }
  async findByIds(ids: readonly string[]): Promise<readonly ProjectSummary[]> {
    return [projectA, projectB].filter((item) => ids.includes(item.id));
  }
}

class StubSubmissionRepo implements ContractorSubmissionRepository {
  async listByProject(projectId: string): Promise<readonly ContractorSubmission[]> {
    return items.filter((item) => item.projectId === projectId);
  }
  async findById(projectId: string, submissionId: string): Promise<ContractorSubmission | undefined> {
    return items.find((item) => item.projectId === projectId && item.id === submissionId);
  }
  async findByIdGlobal(submissionId: string): Promise<ContractorSubmission | undefined> {
    return items.find((item) => item.id === submissionId);
  }
  async create(submission: ContractorSubmission): Promise<ContractorSubmission> {
    return submission;
  }
  async resubmit(submission: ContractorSubmission): Promise<ContractorSubmission> {
    return submission;
  }
}

class StubDocRepo implements DriveDocumentRepository {
  private readonly docs = new Map([
    ['doc-1', doc1],
    ['doc-receipt', receiptDoc],
  ]);
  async findById(id: string): Promise<DriveDocument | undefined> {
    return this.docs.get(id);
  }
  async create(input: CreateDriveDocumentInput): Promise<DriveDocument> {
    return new DriveDocument({ ...input });
  }
}

const controller = new ContractorPortalController(
  new ContractorPortalService(new StubProjectRepo(), new StubSubmissionRepo(), new StubDocRepo())
);

describe('ContractorPortalController', () => {
  it('returns unauthenticated, forbidden, and assigned project dashboard states', async () => {
    expect((await controller.loadDashboard(undefined)).kind).toBe('unauthenticated');
    expect((await controller.loadDashboard(client)).kind).toBe('forbidden');

    const ok = await controller.loadDashboard(contractor);
    expect(ok.kind).toBe('ok');
    if (ok.kind === 'ok') {
      expect(ok.projects.map((item) => item.id)).toEqual(['proj-a']);
    }
  });

  it('forbids unassigned projects and lists contractor submissions for assigned ones', async () => {
    expect((await controller.loadProjectSubmissions(contractor, 'proj-b')).kind).toBe('forbidden');

    const ok = await controller.loadProjectSubmissions(contractor, 'proj-a');
    expect(ok.kind).toBe('ok');
    if (ok.kind === 'ok') {
      expect(ok.submissions.map((item) => item.id)).toEqual(['sub-changes', 'sub-paid']);
    }
  });

  it('projects submission detail with review feedback, canResubmit flag, and admin payment receipt', async () => {
    const changes = await controller.loadSubmissionDetail(contractor, 'proj-a', 'sub-changes');
    expect(changes.kind).toBe('ok');
    if (changes.kind === 'ok') {
      expect(changes.submission.canResubmit).toBe(true);
      expect(changes.submission.residentReview.comment).toBe('Falta acta firmada.');
      expect(changes.submission.feedbackHistory).toHaveLength(1);
    }

    const paid = await controller.loadSubmissionDetail(contractor, 'proj-a', 'sub-paid');
    expect(paid.kind).toBe('ok');
    if (paid.kind === 'ok') {
      expect(paid.submission.canResubmit).toBe(false);
      expect(paid.submission.paymentReceiptDocument?.webViewLink).toBe(
        'https://drive.google.com/file/d/drive-receipt/view'
      );
    }
  });
});
