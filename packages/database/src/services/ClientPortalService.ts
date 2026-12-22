import {
  AccessPolicy,
  UnauthorizedActionError,
  type ActorContext,
  type SiteReport,
} from '@1515/domain';
import { ResourceNotFoundError } from '../errors/ResourceNotFoundError';
import type {
  ProjectRepository,
  ProjectSummary,
  SiteReportRepository,
} from '../repositories/Contracts';

function sortProjectsByName(projects: readonly ProjectSummary[]): readonly ProjectSummary[] {
  return [...projects].sort((left, right) => left.name.localeCompare(right.name, 'es'));
}

function sortReportsNewestFirst(reports: readonly SiteReport[]): readonly SiteReport[] {
  return [...reports].sort((left, right) => right.reportNumber - left.reportNumber);
}

export class ClientPortalService {
  private readonly accessPolicy = new AccessPolicy();

  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly siteReportRepository: SiteReportRepository
  ) {}

  public async listClientProjects(actor: ActorContext): Promise<readonly ProjectSummary[]> {
    if (actor.hasRole('admin')) {
      return sortProjectsByName(await this.projectRepository.findAll());
    }
    if (actor.hasRole('client')) {
      return sortProjectsByName(await this.projectRepository.findByClientId(actor.id));
    }
    throw new UnauthorizedActionError(
      `Role "${actor.role}" is not allowed to list client portal projects.`
    );
  }

  public async listProjectReports(
    actor: ActorContext,
    projectId: string
  ): Promise<readonly SiteReport[]> {
    this.accessPolicy.assertAllowed(actor, 'view_site_report', projectId);
    const reports = await this.siteReportRepository.listByProject(projectId);
    const visible = reports.filter((report) => report.isVisibleTo(actor));
    return sortReportsNewestFirst(visible);
  }

  public async getReportDetail(
    actor: ActorContext,
    projectId: string,
    reportId: string
  ): Promise<SiteReport> {
    this.accessPolicy.assertAllowed(actor, 'view_site_report', projectId);
    const report = await this.siteReportRepository.findById(projectId, reportId);
    if (!report) {
      throw new ResourceNotFoundError(`Site report "${reportId}" was not found.`);
    }
    if (!report.isVisibleTo(actor)) {
      throw new UnauthorizedActionError(`Site report "${reportId}" is not visible to this actor.`);
    }
    return report;
  }
}
