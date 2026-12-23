import { describe, expect, it } from 'vitest';
import { DatabaseError } from '../src/errors/DatabaseError';
import type {
  QueryResult,
  SupabaseClientLike,
  SupabaseQueryBuilderLike,
} from '../src/repositories/SupabaseClientLike';
import { SupabaseActorRepository } from '../src/repositories/SupabaseActorRepository';

class StubQueryBuilder<T> implements SupabaseQueryBuilderLike<T> {
  constructor(private readonly result: QueryResult<T>) {}

  public select(): SupabaseQueryBuilderLike<T> {
    return this;
  }

  public eq(): SupabaseQueryBuilderLike<T> {
    return this;
  }

  public in(): SupabaseQueryBuilderLike<T> {
    return this;
  }

  public order(): SupabaseQueryBuilderLike<T> {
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

function createTableClient(results: Record<string, QueryResult<unknown>>): SupabaseClientLike {
  return {
    from(table: string) {
      const result = results[table] ?? { data: null, error: null };
      return new StubQueryBuilder<unknown>(result);
    },
  };
}

describe('SupabaseActorRepository', () => {
  it('returns undefined when profile does not exist or is inactive', async () => {
    const missingClient = createTableClient({
      profiles: { data: null, error: null },
    });
    const inactiveClient = createTableClient({
      profiles: { data: { id: 'user-1', role: 'client', is_active: false }, error: null },
    });

    expect(await new SupabaseActorRepository(missingClient).findByUserId('user-1')).toBeUndefined();
    expect(await new SupabaseActorRepository(inactiveClient).findByUserId('user-1')).toBeUndefined();
  });

  it('builds ActorContext with owned and assigned project ids', async () => {
    const client = createTableClient({
      profiles: { data: { id: 'user-1', role: 'client', is_active: true }, error: null },
      projects: { data: [{ id: 'proj-owned-1' }, { id: 'proj-owned-2' }], error: null },
      project_assignments: {
        data: [
          {
            id: 'assign-1',
            project_id: 'proj-assigned-1',
            user_id: 'user-1',
            assignment_role: 'resident_architect',
          },
        ],
        error: null,
      },
    });

    const actor = await new SupabaseActorRepository(client).findByUserId('user-1');

    expect(actor).toBeDefined();
    expect(actor?.id).toBe('user-1');
    expect(actor?.hasRole('client')).toBe(true);
    expect(actor?.ownsProject('proj-owned-1')).toBe(true);
    expect(actor?.ownsProject('proj-owned-2')).toBe(true);
    expect(actor?.ownsProject('proj-assigned-1')).toBe(false);
    expect(actor?.isAssignedToProject('proj-assigned-1')).toBe(true);
  });

  it('wraps Postgres query errors in DatabaseError', async () => {
    const failingProfile = createTableClient({
      profiles: { data: null, error: { message: 'profile query failed' } },
    });
    const failingProjects = createTableClient({
      profiles: { data: { id: 'user-1', role: 'client', is_active: true }, error: null },
      projects: { data: null, error: { message: 'projects query failed' } },
      project_assignments: { data: [], error: null },
    });

    await expect(new SupabaseActorRepository(failingProfile).findByUserId('user-1')).rejects.toThrow(
      DatabaseError
    );
    await expect(
      new SupabaseActorRepository(failingProjects).findByUserId('user-1')
    ).rejects.toThrow(DatabaseError);
  });
});
