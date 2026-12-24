import { describe, expect, it } from 'vitest';
import {
  ActorContext,
  ContractorSubmission,
  DriveDocument,
  InvalidStateTransitionError,
  UnauthorizedActionError,
} from '@1515/domain';
import { DatabaseError } from '../src/errors/DatabaseError';
import { ResourceNotFoundError } from '../src/errors/ResourceNotFoundError';
import type {
  ContractorSubmissionRepository,
  CreateDriveDocumentInput,
  DriveDocumentRepository,
  SubmissionWithDocuments,
} from '../src/repositories/ContractorContracts';
import type { ProjectRepository, ProjectSummary } from '../src/repositories/Contracts';
import type { QueryResult } from '../src/repositories/SupabaseClientLike';
import { SupabaseContractorSubmissionRepository } from '../src/repositories/SupabaseContractorSubmissionRepository';
import { SupabaseDriveDocumentRepository } from '../src/repositories/SupabaseDriveDocumentRepository';
import type {
  SupabaseWritableClientLike,
  SupabaseWritableQueryBuilderLike,
} from '../src/repositories/SupabaseWritableClientLike';
import { ContractorPortalService } from '../src/services/ContractorPortalService';

const assignedProjectA: ProjectSummary = {
  id: 'proj-a',
  code: '1515-002',
  name: 'Casa Bruné',
  slug: 'casa-brune',
  clientId: 'client-1',
  status: 'construction',
};

const assignedProjectB: ProjectSummary = {
  id: 'proj-b',
  code: '1515-001',
  name: 'Essen',
  slug: 'essen',
  clientId: 'client-2',
  status: 'construction',
};

const unassignedProject: ProjectSummary = {
  id: 'proj-c',
  code: '1515-003',
  name: 'Sneyco',
  slug: 'sneyco',
  clientId: 'client-3',
  status: 'design',
};

const contractor = new ActorContext({
  id: 'cont-1',
  role: 'contractor',
  assignedProjectIds: ['proj-b', 'proj-a'],
});
const otherContractor = new ActorContext({
  id: 'cont-2',
  role: 'contractor',
  assignedProjectIds: ['proj-a'],
});
const admin = new ActorContext({ id: 'admin-1', role: 'admin' });
const client = new ActorContext({ id: 'client-1', role: 'client', ownedProjectIds: ['proj-a'] });
const lawyer = new ActorContext({ id: 'law-1', role: 'lawyer' });
const designer = new ActorContext({
  id: 'des-1',
  role: 'design_architect',
  assignedProjectIds: ['proj-a'],
});

function createDriveDoc(id: string, projectId: string, uploadedBy: string): DriveDocument {
  return new DriveDocument({
    id,
    projectId,
    driveFileId: `drive-${id}`,
    category: 'contractor_invoice',
    title: `Soporte ${id}`,
    mimeType: 'application/pdf',
    sizeBytes: 120_000,
    webViewLink: `https://drive.google.com/file/d/drive-${id}/view`,
    uploadedBy,
  });
}

class InMemoryProjectRepo implements ProjectRepository {
  private readonly items = [assignedProjectB, assignedProjectA, unassignedProject];
  async findByClientId(clientId: string): Promise<readonly ProjectSummary[]> {
    return this.items.filter((item) => item.clientId === clientId);
  }
  async findAll(): Promise<readonly ProjectSummary[]> {
    return this.items;
  }
  async findByIds(ids: readonly string[]): Promise<readonly ProjectSummary[]> {
    return this.items.filter((item) => ids.includes(item.id));
  }
}

class InMemoryDriveDocRepo implements DriveDocumentRepository {
  private readonly docs = new Map<string, DriveDocument>([
    ['doc-1', createDriveDoc('doc-1', 'proj-a', 'cont-1')],
    ['doc-other', createDriveDoc('doc-other', 'proj-a', 'cont-2')],
    ['doc-paid-receipt', createDriveDoc('doc-paid-receipt', 'proj-a', 'admin-1')],
  ]);

  async findById(documentId: string): Promise<DriveDocument | undefined> {
    return this.docs.get(documentId);
  }

  async create(input: CreateDriveDocumentInput): Promise<DriveDocument> {
    const doc = new DriveDocument({
      id: input.id,
      projectId: input.projectId,
      driveFileId: input.driveFileId,
      category: input.category,
      title: input.title,
      summary: input.summary,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      webViewLink: input.webViewLink,
      thumbnailUrl: input.thumbnailUrl,
      uploadedBy: input.uploadedBy,
    });
    this.docs.set(doc.id, doc);
    return doc;
  }
}

class InMemorySubmissionRepo implements ContractorSubmissionRepository {
  public readonly items: ContractorSubmission[] = [
    ContractorSubmission.rehydrate({
      id: 'sub-changes',
      projectId: 'proj-a',
      contractorId: 'cont-1',
      type: 'invoice',
      title: 'Corte #1',
      amount: 8_000_000,
      documentId: 'doc-1',
      status: 'changes_requested',
      residentReview: {
        decision: 'changes_requested',
        reviewerId: 'res-1',
        comment: 'Falta firma del representante.',
        reviewedAt: new Date('2026-12-12T10:00:00.000Z'),
      },
      accountantReview: { decision: 'pending' },
      feedbackHistory: [],
    }),
    ContractorSubmission.rehydrate({
      id: 'sub-other',
      projectId: 'proj-a',
      contractorId: 'cont-2',
      type: 'quote',
      title: 'Cotización ajena',
      amount: 3_000_000,
      documentId: 'doc-other',
      status: 'submitted',
      residentReview: { decision: 'pending' },
      accountantReview: { decision: 'pending' },
      feedbackHistory: [],
    }),
    ContractorSubmission.rehydrate({
      id: 'sub-paid',
      projectId: 'proj-a',
      contractorId: 'cont-1',
      type: 'invoice',
      title: 'Corte pagado',
      amount: 10_000_000,
      documentId: 'doc-1',
      status: 'paid',
      residentReview: { decision: 'approved' },
      accountantReview: { decision: 'approved' },
      feedbackHistory: [],
      paidBy: 'admin-1',
      paidAt: new Date('2026-12-18T15:00:00.000Z'),
      paymentReceiptDocumentId: 'doc-paid-receipt',
    }),
  ];

  async listByProject(projectId: string): Promise<readonly ContractorSubmission[]> {
    return this.items.filter((item) => item.projectId === projectId);
  }

  async findById(
    projectId: string,
    submissionId: string
  ): Promise<ContractorSubmission | undefined> {
    return this.items.find((item) => item.projectId === projectId && item.id === submissionId);
  }

  async findByIdGlobal(submissionId: string): Promise<ContractorSubmission | undefined> {
    return this.items.find((item) => item.id === submissionId);
  }

  async create(submission: ContractorSubmission): Promise<ContractorSubmission> {
    this.items.push(submission);
    return submission;
  }

  async resubmit(
    submission: ContractorSubmission,
    actor: ActorContext,
    note: string,
    resubmittedAt: Date
  ): Promise<ContractorSubmission> {
    const idx = this.items.findIndex((item) => item.id === submission.id);
    if (idx >= 0) {
      this.items[idx] = submission;
    }
    expect(actor.id).toBeTruthy();
    expect(note.length).toBeGreaterThan(0);
    expect(resubmittedAt).toBeInstanceOf(Date);
    return submission;
  }
}

class FakeWritableBuilder<T> implements SupabaseWritableQueryBuilderLike<T> {
  public readonly calls: Array<{ method: string; args: readonly unknown[] }> = [];

  constructor(private readonly result: QueryResult<T>) {}

  select(...args: readonly unknown[]): SupabaseWritableQueryBuilderLike<T> {
    this.calls.push({ method: 'select', args });
    return this;
  }
  insert(...args: readonly unknown[]): SupabaseWritableQueryBuilderLike<T> {
    this.calls.push({ method: 'insert', args });
    return this;
  }
  update(...args: readonly unknown[]): SupabaseWritableQueryBuilderLike<T> {
    this.calls.push({ method: 'update', args });
    return this;
  }
  eq(...args: readonly unknown[]): SupabaseWritableQueryBuilderLike<T> {
    this.calls.push({ method: 'eq', args });
    return this;
  }
  in(...args: readonly unknown[]): SupabaseWritableQueryBuilderLike<T> {
    this.calls.push({ method: 'in', args });
    return this;
  }
  order(...args: readonly unknown[]): SupabaseWritableQueryBuilderLike<T> {
    this.calls.push({ method: 'order', args });
    return this;
  }
  async single(): Promise<QueryResult<T>> {
    return this.result;
  }
  async maybeSingle(): Promise<QueryResult<T>> {
    return this.result;
  }
  then<TResult1 = QueryResult<T>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<T>) => TResult1 | PromiseLike<TResult1>) | undefined | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | undefined | null
  ): PromiseLike<TResult1 | TResult2> {
    return Promise.resolve(this.result).then(onfulfilled, onrejected);
  }
}

function createFakeWritableClient(results: Record<string, QueryResult<unknown>>): {
  client: SupabaseWritableClientLike;
  builders: Map<string, FakeWritableBuilder<unknown>>;
} {
  const builders = new Map<string, FakeWritableBuilder<unknown>>();
  const client: SupabaseWritableClientLike = {
    from(table: string) {
      const builder = new FakeWritableBuilder<unknown>(results[table] ?? { data: null, error: null });
      builders.set(table, builder);
      return builder;
    },
  };
  return { client, builders };
}

function createService() {
  return new ContractorPortalService(
    new InMemoryProjectRepo(),
    new InMemorySubmissionRepo(),
    new InMemoryDriveDocRepo()
  );
}

describe('ContractorPortalService', () => {
  it('lists sorted assigned projects for contractor, all for admin, and rejects disallowed roles', async () => {
    const service = createService();

    const contractorProjects = await service.listAssignedProjects(contractor);
    const adminProjects = await service.listAssignedProjects(admin);

    expect(contractorProjects.map((item) => item.name)).toEqual(['Casa Bruné', 'Essen']);
    expect(adminProjects).toHaveLength(3);
    await expect(service.listAssignedProjects(client)).rejects.toThrow(UnauthorizedActionError);
    await expect(service.listAssignedProjects(lawyer)).rejects.toThrow(UnauthorizedActionError);
    await expect(service.listAssignedProjects(designer)).rejects.toThrow(UnauthorizedActionError);
  });

  it('scopes listed submissions to the owning contractor on assigned projects only', async () => {
    const service = createService();

    const own = await service.listProjectSubmissions(contractor, 'proj-a');
    expect(own.map((item) => item.id)).toEqual(['sub-changes', 'sub-paid']);

    const forAdmin = await service.listProjectSubmissions(admin, 'proj-a');
    expect(forAdmin).toHaveLength(3);

    await expect(service.listProjectSubmissions(contractor, 'proj-c')).rejects.toThrow(
      UnauthorizedActionError
    );
  });

  it('loads submission detail with attached and receipt documents and enforces ownership', async () => {
    const service = createService();

    const detail: SubmissionWithDocuments = await service.getSubmissionDetail(
      contractor,
      'proj-a',
      'sub-paid'
    );
    expect(detail.document?.id).toBe('doc-1');
    expect(detail.paymentReceiptDocument?.id).toBe('doc-paid-receipt');

    await expect(service.getSubmissionDetail(contractor, 'proj-a', 'sub-other')).rejects.toThrow(
      UnauthorizedActionError
    );
    await expect(service.getSubmissionDetail(contractor, 'proj-a', 'sub-missing')).rejects.toThrow(
      ResourceNotFoundError
    );
    await expect(
      service.getSubmissionDetail(otherContractor, 'proj-a', 'sub-changes')
    ).rejects.toThrow(UnauthorizedActionError);
  });

  it('creates and resubmits submissions enforcing domain state rules', async () => {
    const service = createService();

    const created = await service.submitDocument(contractor, {
      id: 'sub-new',
      projectId: 'proj-b',
      type: 'quote',
      title: 'Cotización iluminación',
      amount: 5_200_000,
      documentId: 'doc-1',
    });
    expect(created.status).toBe('submitted');

    await expect(
      service.submitDocument(contractor, {
        id: 'sub-unassigned',
        projectId: 'proj-c',
        type: 'quote',
        title: 'No permitida',
        amount: 1_000_000,
        documentId: 'doc-1',
      })
    ).rejects.toThrow(UnauthorizedActionError);

    const resubmitted = await service.resubmitDocument(contractor, {
      submissionId: 'sub-changes',
      updatedDocumentId: 'doc-1',
      note: 'Se adjunta documento firmado.',
    });
    expect(resubmitted.status).toBe('submitted');

    await expect(
      service.resubmitDocument(contractor, {
        submissionId: 'sub-paid',
        updatedDocumentId: 'doc-1',
        note: 'Intento inválido',
      })
    ).rejects.toThrow(InvalidStateTransitionError);
  });
});

describe('Supabase contractor repositories', () => {
  it('wraps Postgres errors in DatabaseError and inserts drive documents cleanly', async () => {
    const failClient = createFakeWritableClient({
      contractor_submissions: { data: null, error: { message: 'db down' } },
    });
    await expect(
      new SupabaseContractorSubmissionRepository(failClient.client).listByProject('proj-a')
    ).rejects.toThrow(DatabaseError);

    const docRow = {
      id: 'doc-new',
      project_id: 'proj-a',
      drive_file_id: 'drive-new',
      folder_category: 'contractor_invoice' as const,
      title: 'Cuenta #9',
      summary: null,
      mime_type: 'application/pdf',
      size_bytes: 2048,
      web_view_link: 'https://drive.google.com/file/d/drive-new/view',
      thumbnail_link: null,
      uploaded_by: 'cont-1',
      created_at: '2026-12-20T00:00:00.000Z',
    };
    const okClient = createFakeWritableClient({
      drive_documents: { data: docRow, error: null },
    });
    const createdDoc = await new SupabaseDriveDocumentRepository(okClient.client).create({
      id: 'doc-new',
      projectId: 'proj-a',
      driveFileId: 'drive-new',
      category: 'contractor_invoice',
      title: 'Cuenta #9',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      webViewLink: 'https://drive.google.com/file/d/drive-new/view',
      uploadedBy: 'cont-1',
    });

    expect(createdDoc.driveFileId).toBe('drive-new');
    expect(okClient.builders.get('drive_documents')?.calls.some((call) => call.method === 'insert')).toBe(
      true
    );
  });
});
