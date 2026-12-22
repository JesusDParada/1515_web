import { ActorContext } from '@1515/domain';
import type { ProfileRow, ProjectAssignmentRow } from '../types/DatabaseRows';

export class ActorContextMapper {
  public static toDomain(
    profile: ProfileRow,
    ownedProjectIds: readonly string[],
    assignments: readonly ProjectAssignmentRow[]
  ): ActorContext {
    return new ActorContext({
      id: profile.id,
      role: profile.role,
      ownedProjectIds,
      assignedProjectIds: assignments.map((assignment) => assignment.project_id),
    });
  }
}
