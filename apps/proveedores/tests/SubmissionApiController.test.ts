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
import { SubmissionApiController } from '../src/server/SubmissionApiController';

const projectA: ProjectSummary = {
  id: 'proj-a',
  code: '1515-002',
  name: 'Casa Bruné',
  slug: 'casa-brune',
  clientId: 'client-1',
  status: 'construction',
};

const contractor = new ActorContext({
  id: 'cont-1',
  role: 'contractor',
  assignedProjectIds: ['proj-a'],
});
const otherContractor = new ActorContext({
  id: 'cont-2',
  role: 'contractor',
  assignedProjectIds: ['proj-a'],
});
const client = new ActorContext({ id: 'client-1', role: 'client', ownedProjectIds: ['proj-a'] });

function createTestApi() {
  const docs = new Map<string, DriveDocument>();
  const submissions: ContractorSubmission[] = [
    ContractorSubmission.rehydrate({
      id: 'sub-changes',
      projectId: 'proj-a',
      contractorId: 'cont-1',
      type: 'invoice',
      title: 'Corte #1',
      amount: 7_500_000,
      documentId: 'doc-old',
      status: 'changes_requested',
      residentReview: {
        decision: 'changes_requested',
        reviewerId: 'res-1',
        comment: 'Actualizar RUT.',
      },
      accountantReview: { decision: 'pending' },
      feedbackHistory: [],
    }),
    ContractorSubmission.rehydrate({
      id: 'sub-submitted',
      projectId: 'proj-a',
      contractorId: 'cont-1',
      type: 'quote',
      title: 'Cotización',
      amount: 3_000_000,
      documentId: 'doc-q',
      status: 'submitted',
      residentReview: { decision: 'pending' },
      accountantReview: { decision: 'pending' },
      feedbackHistory: [],
    }),
  ];

  const projectRepo: ProjectRepository = {
    async findByClientId() {
      return [projectA];
    },
    async findAll() {
      return [projectA];
    },
    async findByIds(ids) {
      return [projectA].filter((item) => ids.includes(item.id));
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

  const submissionRepo: ContractorSubmissionRepository = {
    async listByProject(projectId) {
      return submissions.filter((item) => item.projectId === projectId);
    },
    async findById(projectId, submissionId) {
      return submissions.find((item) => item.projectId === projectId && item.id === submissionId);
    },
    async findByIdGlobal(submissionId) {
      return submissions.find((item) => item.id === submissionId);
    },
    async create(submission) {
      submissions.push(submission);
      return submission;
    },
    async resubmit(submission) {
      const idx = submissions.findIndex((item) => item.id === submission.id);
      if (idx >= 0) {
        submissions[idx] = submission;
      }
      return submission;
    },
  };

  const service = new ContractorPortalService(projectRepo, submissionRepo, docRepo);
  return {
    api: new SubmissionApiController(service, docRepo),
    docs,
    submissions,
  };
}

describe('SubmissionApiController.handleCreate', () => {
  it('returns 401 when unauthenticated, 400 on invalid fields, and 403 for unauthorized actors', async () => {
    const { api } = createTestApi();

    expect(
      (
        await api.handleCreate(undefined, {
          projectId: 'proj-a',
          type: 'invoice',
          title: 'Test',
          amount: 1000,
          driveUrl: 'https://drive.google.com/file/d/abc/view',
        })
      ).status
    ).toBe(401);

    expect(
      (
        await api.handleCreate(contractor, {
          projectId: 'proj-a',
          type: 'invoice',
          title: 'Bad amount',
          amount: 0,
          driveUrl: 'https://drive.google.com/file/d/abc/view',
        })
      ).status
    ).toBe(400);

    expect(
      (
        await api.handleCreate(contractor, {
          projectId: 'proj-a',
          type: 'invoice',
          title: 'Insecure URL',
          amount: 100_000,
          driveUrl: 'http://drive.google.com/insecure',
        })
      ).status
    ).toBe(400);

    expect(
      (
        await api.handleCreate(client, {
          projectId: 'proj-a',
          type: 'invoice',
          title: 'No permission',
          amount: 100_000,
          driveUrl: 'https://drive.google.com/file/d/abc/view',
        })
      ).status
    ).toBe(403);

    expect(
      (
        await api.handleCreate(contractor, {
          projectId: 'proj-unassigned',
          type: 'invoice',
          title: 'Unassigned',
          amount: 100_000,
          driveUrl: 'https://drive.google.com/file/d/abc/view',
        })
      ).status
    ).toBe(403);
  });

  it('creates DriveDocument and ContractorSubmission returning 201', async () => {
    const { api, docs, submissions } = createTestApi();
    const response = await api.handleCreate(contractor, {
      projectId: 'proj-a',
      type: 'invoice',
      title: 'Cuenta corte #3',
      amount: 6_400_000,
      driveUrl: 'https://drive.google.com/file/d/1ABCdef_123/view',
      documentTitle: 'Soporte corte 3 PDF',
    });

    expect(response.status).toBe(201);
    const body = (await response.json()) as { id: string; status: string; amount: number };
    expect(body.status).toBe('submitted');
    expect(body.amount).toBe(6_400_000);
    expect(docs.size).toBe(1);
    expect(submissions).toHaveLength(3);
  });
});

describe('SubmissionApiController.handleResubmit', () => {
  it('enforces 401, 400, 403, 404, 409, and succeeds with 200 on changes_requested', async () => {
    const { api } = createTestApi();

    expect(
      (
        await api.handleResubmit(undefined, 'sub-changes', {
          driveUrl: 'https://drive.google.com/file/d/v2/view',
          note: 'Corregido',
        })
      ).status
    ).toBe(401);

    expect(
      (
        await api.handleResubmit(contractor, 'sub-changes', {
          driveUrl: 'https://drive.google.com/file/d/v2/view',
          note: '   ',
        })
      ).status
    ).toBe(400);

    expect(
      (
        await api.handleResubmit(otherContractor, 'sub-changes', {
          driveUrl: 'https://drive.google.com/file/d/v2/view',
          note: 'Intento ajeno',
        })
      ).status
    ).toBe(403);

    expect(
      (
        await api.handleResubmit(contractor, 'sub-missing', {
          driveUrl: 'https://drive.google.com/file/d/v2/view',
          note: 'No existe',
        })
      ).status
    ).toBe(404);

    expect(
      (
        await api.handleResubmit(contractor, 'sub-submitted', {
          driveUrl: 'https://drive.google.com/file/d/v2/view',
          note: 'Aún en espera',
        })
      ).status
    ).toBe(409);

    const ok = await api.handleResubmit(contractor, 'sub-changes', {
      driveUrl: 'https://drive.google.com/file/d/v2_fixed/view',
      note: 'Se adjunta RUT actualizado.',
    });
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { status: string };
    expect(body.status).toBe('submitted');
  });
});
