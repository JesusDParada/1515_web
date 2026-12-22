import type { ActorContext, SiteReport } from '@1515/domain';
import type { ProjectStatus } from '../types/DatabaseRows';

export interface ProjectSummary {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly slug: string;
  readonly clientId: string;
  readonly status: ProjectStatus;
}

export interface ProjectRepository {
  findByClientId(clientId: string): Promise<readonly ProjectSummary[]>;
  findAll(): Promise<readonly ProjectSummary[]>;
  findByIds(ids: readonly string[]): Promise<readonly ProjectSummary[]>;
}

export interface SiteReportRepository {
  listByProject(projectId: string): Promise<readonly SiteReport[]>;
  findById(projectId: string, reportId: string): Promise<SiteReport | undefined>;
}

export interface ActorRepository {
  findByUserId(userId: string): Promise<ActorContext | undefined>;
}
