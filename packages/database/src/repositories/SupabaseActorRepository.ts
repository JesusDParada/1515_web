import type { ActorContext } from '@1515/domain';
import { DatabaseError } from '../errors/DatabaseError';
import { ActorContextMapper } from '../mappers/ActorContextMapper';
import type { ProfileRow, ProjectAssignmentRow } from '../types/DatabaseRows';
import type { ActorRepository } from './Contracts';
import type { SupabaseClientLike } from './SupabaseClientLike';

interface ActiveProfileRow extends ProfileRow {
  readonly is_active: boolean;
}

interface ProjectIdRow {
  readonly id: string;
}

export class SupabaseActorRepository implements ActorRepository {
  constructor(private readonly client: SupabaseClientLike) {}

  public async findByUserId(userId: string): Promise<ActorContext | undefined> {
    const profile = await this.fetchActiveProfile(userId);
    if (!profile) {
      return undefined;
    }

    const [ownedProjectIds, assignments] = await Promise.all([
      this.fetchOwnedProjectIds(userId),
      this.fetchAssignments(userId),
    ]);
    return ActorContextMapper.toDomain(profile, ownedProjectIds, assignments);
  }

  private async fetchActiveProfile(userId: string): Promise<ActiveProfileRow | undefined> {
    const result = await this.client
      .from('profiles')
      .select('id, role, is_active')
      .eq('id', userId)
      .maybeSingle();

    if (result.error) {
      throw new DatabaseError(`Failed to fetch profile: ${result.error.message}`);
    }
    const row = result.data as ActiveProfileRow | null;
    if (!row || !row.is_active) {
      return undefined;
    }
    return row;
  }

  private async fetchOwnedProjectIds(userId: string): Promise<readonly string[]> {
    const result = await this.client
      .from('projects')
      .select('id')
      .eq('client_id', userId);

    if (result.error) {
      throw new DatabaseError(`Failed to fetch owned projects: ${result.error.message}`);
    }
    const rows = (result.data ?? []) as readonly ProjectIdRow[];
    return rows.map((row) => row.id);
  }

  private async fetchAssignments(userId: string): Promise<readonly ProjectAssignmentRow[]> {
    const result = await this.client
      .from('project_assignments')
      .select('id, project_id, user_id, assignment_role')
      .eq('user_id', userId);

    if (result.error) {
      throw new DatabaseError(`Failed to fetch project assignments: ${result.error.message}`);
    }
    return (result.data ?? []) as readonly ProjectAssignmentRow[];
  }
}
