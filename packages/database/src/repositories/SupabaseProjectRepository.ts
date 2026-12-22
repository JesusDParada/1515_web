import { DatabaseError } from '../errors/DatabaseError';
import type { ProjectRow } from '../types/DatabaseRows';
import type { ProjectRepository, ProjectSummary } from './Contracts';
import type { QueryResult, SupabaseClientLike } from './SupabaseClientLike';

const PROJECT_COLUMNS = 'id, code, name, slug, client_id, status';

function toProjectSummary(row: ProjectRow): ProjectSummary {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    slug: row.slug,
    clientId: row.client_id,
    status: row.status,
  };
}

function unwrapRows(result: QueryResult<unknown>, operation: string): ProjectSummary[] {
  if (result.error) {
    throw new DatabaseError(`Failed to ${operation}: ${result.error.message}`);
  }
  const rows = (result.data ?? []) as readonly ProjectRow[];
  return rows.map(toProjectSummary);
}

export class SupabaseProjectRepository implements ProjectRepository {
  constructor(private readonly client: SupabaseClientLike) {}

  public async findByClientId(clientId: string): Promise<readonly ProjectSummary[]> {
    const result = await this.client
      .from('projects')
      .select(PROJECT_COLUMNS)
      .eq('client_id', clientId)
      .order('name', { ascending: true });
    return unwrapRows(result, 'fetch client projects');
  }

  public async findAll(): Promise<readonly ProjectSummary[]> {
    const result = await this.client
      .from('projects')
      .select(PROJECT_COLUMNS)
      .order('name', { ascending: true });
    return unwrapRows(result, 'fetch projects');
  }

  public async findByIds(ids: readonly string[]): Promise<readonly ProjectSummary[]> {
    if (ids.length === 0) {
      return [];
    }
    const result = await this.client
      .from('projects')
      .select(PROJECT_COLUMNS)
      .in('id', ids)
      .order('name', { ascending: true });
    return unwrapRows(result, 'fetch projects by ids');
  }
}
