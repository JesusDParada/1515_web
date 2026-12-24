import { ValidationError } from '../errors/DomainError';

export const APP_ROLES = [
  'admin',
  'resident_architect',
  'design_architect',
  'accountant',
  'lawyer',
  'client',
  'contractor',
] as const;

export type AppRole = (typeof APP_ROLES)[number];

export interface ActorContextProps {
  readonly id: string;
  readonly role: AppRole;
  readonly ownedProjectIds?: readonly string[];
  readonly assignedProjectIds?: readonly string[];
}

export class ActorContext {
  public readonly id: string;
  public readonly role: AppRole;
  private readonly ownedProjects: ReadonlySet<string>;
  private readonly assignedProjects: ReadonlySet<string>;

  constructor(props: ActorContextProps) {
    const normalizedId = props.id.trim();
    if (!normalizedId) {
      throw new ValidationError('Actor identifier must not be empty.');
    }

    this.id = normalizedId;
    this.role = props.role;
    this.ownedProjects = new Set(props.ownedProjectIds ?? []);
    this.assignedProjects = new Set(props.assignedProjectIds ?? []);
    Object.freeze(this);
  }

  public hasRole(role: AppRole): boolean {
    return this.role === role;
  }

  public ownsProject(projectId: string): boolean {
    return this.ownedProjects.has(projectId);
  }

  public isAssignedToProject(projectId: string): boolean {
    return this.assignedProjects.has(projectId);
  }

  public getAssignedProjectIds(): readonly string[] {
    return Object.freeze([...this.assignedProjects]);
  }
}
