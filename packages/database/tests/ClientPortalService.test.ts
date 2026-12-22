import { describe, expect, it } from 'vitest';
import { ActorContext, SiteReport, UnauthorizedActionError } from '@1515/domain';
import { DatabaseError } from '../src/errors/DatabaseError';
import { ResourceNotFoundError } from '../src/errors/ResourceNotFoundError';
import type { ProjectRepository, ProjectSummary, SiteReportRepository } from '../src/repositories/Contracts';
import type { QueryResult, SupabaseClientLike, SupabaseQueryBuilderLike } from '../src/repositories/SupabaseClientLike';
import { SupabaseProjectRepository } from '../src/repositories/SupabaseProjectRepository';
import { SupabaseSiteReportRepository } from '../src/repositories/SupabaseSiteReportRepository';
import { ClientPortalService } from '../src/services/ClientPortalService';

function createProjectSummary(overrides: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    id: overrides.id ?? 'proj-1',
    code: overrides.code ?? '1515-001',
    name: overrides.name ?? 'Casa Bruné',
    slug: overrides.slug ?? 'casa-brune',
    clientId: overrides.clientId ?? 'client-1',
    status: overrides.status ?? 'construction',
  };
}

function createReport(
  overrides: Partial<{
    id: string;
    projectId: string;
    reportNumber: number;
    published: boolean;
  }> = {}
): SiteReport {
  return new SiteReport({
    id: overrides.id ?? 'rep-1',
    projectId: overrides.projectId ?? 'proj-1',
    reportNumber: overrides.reportNumber ?? 1,
    title: `Reporte #${overrides.reportNumber ?? 1}`,
    summary: 'Seguimiento de obra.',
    progressPercent: 40,
    reportDate: new Date('2026-12-10T00:00:00.000Z'),
    published: overrides.published ?? true,
    createdBy: 'res-1',
  });
}

class InMemoryProjectRepository implements ProjectRepository {
  constructor(private readonly items: readonly ProjectSummary[]) {}

  public async findByClientId(clientId: string): Promise<readonly ProjectSummary[]> {
    return this.items.filter((item) => item.clientId === clientId);
  }

  public async findAll(): Promise<readonly ProjectSummary[]> {
    return [...this.items];
  }

  public async findByIds(ids: readonly string[]): Promise<readonly ProjectSummary[]> {
    const idSet = new Set(ids);
    return this.items.filter((item) => idSet.has(item.id));
  }
}

class InMemorySiteReportRepository implements SiteReportRepository {
  constructor(private readonly items: readonly SiteReport[]) {}

  public async listByProject(projectId: string): Promise<readonly SiteReport[]> {
    return this.items.filter((item) => item.projectId === projectId);
  }

  public async findById(projectId: string, reportId: string): Promise<SiteReport | undefined> {
    return this.items.find((item) => item.projectId === projectId && item.id === reportId);
  }
}

class FakeSupabaseBuilder<T> implements SupabaseQueryBuilderLike<T> {
  public readonly filters: Array<{ method: string; column: string; value: unknown }> = [];
  public selectedColumns = '';

  constructor(private readonly result: QueryResult<T>) {}

  public select(columns: string): SupabaseQueryBuilderLike<T> {
    this.selectedColumns = columns;
    return this;
  }

  public eq(column: string, value: unknown): SupabaseQueryBuilderLike<T> {
    this.filters.push({ method: 'eq', column, value });
    return this;
  }

  public in(column: string, values: readonly unknown[]): SupabaseQueryBuilderLike<T> {
    this.filters.push({ method: 'in', column, value: values });
    return this;
  }

  public order(column: string): SupabaseQueryBuilderLike<T> {
    this.filters.push({ method: 'order', column, value: undefined });
    return this;
  }

  public async maybeSingle(): Promise<QueryResult<T>> {
    return this.result;
  }

  public then<TResult1 = QueryResult<T>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<T>) => TResult1 | PromiseLike<TResult1>) | undefined | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | undefined | null
  ): PromiseLike<TResult1 | TResult2> {
    return Promise.resolve(this.result).then(onfulfilled, onrejected);
  }
}

function createFakeClient<T>(result: QueryResult<T>): {
  client: SupabaseClientLike;
  builders: Map<string, FakeSupabaseBuilder<T>>;
} {
  const builders = new Map<string, FakeSupabaseBuilder<T>>();
  const client: SupabaseClientLike = {
    from(table: string) {
      const builder = new FakeSupabaseBuilder<T>(result);
      builders.set(table, builder);
      return builder as SupabaseQueryBuilderLike<unknown>;
    },
  };
  return { client, builders };
}

describe('ClientPortalService', () => {
  const projects = [
    createProjectSummary({ id: 'proj-2', name: 'Essen', clientId: 'client-1' }),
    createProjectSummary({ id: 'proj-1', name: 'Casa Bruné', clientId: 'client-1' }),
    createProjectSummary({ id: 'proj-3', name: 'Sneyco', clientId: 'client-2' }),
  ];
  const reports = [
    createReport({ id: 'rep-1', projectId: 'proj-1', reportNumber: 1, published: true }),
    createReport({ id: 'rep-2', projectId: 'proj-1', reportNumber: 2, published: false }),
    createReport({ id: 'rep-3', projectId: 'proj-1', reportNumber: 3, published: true }),
    createReport({ id: 'rep-9', projectId: 'proj-3', reportNumber: 1, published: true }),
  ];
  const service = new ClientPortalService(
    new InMemoryProjectRepository(projects),
    new InMemorySiteReportRepository(reports)
  );

  const client = new ActorContext({
    id: 'client-1',
    role: 'client',
    ownedProjectIds: ['proj-1', 'proj-2'],
  });
  const resident = new ActorContext({
    id: 'res-1',
    role: 'resident_architect',
    assignedProjectIds: ['proj-1'],
  });
  const admin = new ActorContext({ id: 'admin-1', role: 'admin' });
  const contractor = new ActorContext({
    id: 'cont-1',
    role: 'contractor',
    assignedProjectIds: ['proj-1'],
  });
  const lawyer = new ActorContext({ id: 'law-1', role: 'lawyer' });

  it('lists sorted client projects and rejects unauthorized roles', async () => {
    const clientProjects = await service.listClientProjects(client);
    const adminProjects = await service.listClientProjects(admin);

    expect(clientProjects.map((item) => item.name)).toEqual(['Casa Bruné', 'Essen']);
    expect(adminProjects).toHaveLength(3);
    await expect(service.listClientProjects(contractor)).rejects.toThrow(UnauthorizedActionError);
    await expect(service.listClientProjects(lawyer)).rejects.toThrow(UnauthorizedActionError);
  });

  it('lists only published reports descending for clients and includes drafts for residents and admin', async () => {
    const clientReports = await service.listProjectReports(client, 'proj-1');
    const residentReports = await service.listProjectReports(resident, 'proj-1');
    const adminReports = await service.listProjectReports(admin, 'proj-1');

    expect(clientReports.map((item) => item.reportNumber)).toEqual([3, 1]);
    expect(residentReports.map((item) => item.reportNumber)).toEqual([3, 2, 1]);
    expect(adminReports.map((item) => item.reportNumber)).toEqual([3, 2, 1]);
    await expect(service.listProjectReports(client, 'proj-3')).rejects.toThrow(
      UnauthorizedActionError
    );
  });

  it('guards report details against drafts, foreign projects, and missing reports', async () => {
    const published = await service.getReportDetail(client, 'proj-1', 'rep-3');
    expect(published.id).toBe('rep-3');

    const draftForResident = await service.getReportDetail(resident, 'proj-1', 'rep-2');
    expect(draftForResident.id).toBe('rep-2');

    await expect(service.getReportDetail(client, 'proj-1', 'rep-2')).rejects.toThrow(
      UnauthorizedActionError
    );
    await expect(service.getReportDetail(client, 'proj-3', 'rep-9')).rejects.toThrow(
      UnauthorizedActionError
    );
    await expect(service.getReportDetail(client, 'proj-1', 'rep-missing')).rejects.toThrow(
      ResourceNotFoundError
    );
  });
});

describe('Supabase repositories', () => {
  it('queries projects by client_id and wraps Postgres errors in DatabaseError', async () => {
    const ok = createFakeClient({
      data: [
        {
          id: 'proj-1',
          code: '1515-001',
          name: 'Casa Bruné',
          slug: 'casa-brune',
          client_id: 'client-1',
          status: 'construction',
        },
      ],
      error: null,
    });
    const repo = new SupabaseProjectRepository(ok.client);
    const rows = await repo.findByClientId('client-1');

    expect(rows).toHaveLength(1);
    expect(rows[0]?.slug).toBe('casa-brune');
    expect(ok.builders.get('projects')?.filters).toContainEqual({
      method: 'eq',
      column: 'client_id',
      value: 'client-1',
    });

    const failing = createFakeClient({
      data: null,
      error: { message: 'connection failed' },
    });
    await expect(new SupabaseProjectRepository(failing.client).findAll()).rejects.toThrow(
      DatabaseError
    );
  });

  it('returns undefined when a site report is not found and maps rows with attachments', async () => {
    const empty = createFakeClient({ data: null, error: null });
    const emptyRepo = new SupabaseSiteReportRepository(empty.client);
    expect(await emptyRepo.findById('proj-1', 'missing')).toBeUndefined();

    const ok = createFakeClient({
      data: [
        {
          id: 'rep-1',
          project_id: 'proj-1',
          report_number: 1,
          title: 'Reporte #1',
          summary: 'Inicio.',
          progress_percent: 10,
          report_date: '2026-12-01',
          published: true,
          created_by: 'res-1',
          created_at: '2026-12-01T10:00:00.000Z',
          updated_at: '2026-12-01T10:00:00.000Z',
          site_report_attachments: [],
        },
      ],
      error: null,
    });
    const repo = new SupabaseSiteReportRepository(ok.client);
    const list = await repo.listByProject('proj-1');
    expect(list).toHaveLength(1);
    expect(list[0]?.reportNumber).toBe(1);
  });
});
