import { UnauthorizedActionError, type ActorContext, type DriveDocument, type SiteReport } from '@1515/domain';
import {
  ResourceNotFoundError,
  type ClientPortalService,
  type ProjectSummary,
} from '@1515/database';
import type {
  DashboardResult,
  ProjectReportsResult,
  ReportAttachmentViewModel,
  ReportDetailResult,
  ReportSummaryViewModel,
} from './PortalViewModels';

function toReportSummary(report: SiteReport): ReportSummaryViewModel {
  return {
    id: report.id,
    projectId: report.projectId,
    reportNumber: report.reportNumber,
    title: report.title,
    summary: report.summary,
    progressPercent: report.progressPercent,
    reportDateIso: report.reportDate.toISOString(),
    isPublished: report.isPublished,
    attachmentCount: report.attachments.length,
  };
}

function toAttachmentViewModel(
  doc: DriveDocument,
  projectId: string,
  reportId: string
): ReportAttachmentViewModel {
  const query = new URLSearchParams({ projectId, reportId }).toString();
  return {
    id: doc.id,
    title: doc.title,
    summary: doc.summary,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    webViewLink: doc.webViewLink,
    thumbnailProxyUrl: doc.hasThumbnail()
      ? `/api/drive/thumbnail/${encodeURIComponent(doc.id)}?${query}`
      : undefined,
  };
}

function findProject(
  projects: readonly ProjectSummary[],
  projectId: string
): ProjectSummary | undefined {
  return projects.find((project) => project.id === projectId);
}

export class ClientPortalController {
  constructor(private readonly portalService: ClientPortalService) {}

  public async loadDashboard(actor: ActorContext | undefined): Promise<DashboardResult> {
    if (!actor) {
      return { kind: 'unauthenticated' };
    }
    try {
      const projects = await this.portalService.listClientProjects(actor);
      return { kind: 'ok', projects };
    } catch (error) {
      if (error instanceof UnauthorizedActionError) {
        return { kind: 'forbidden' };
      }
      throw error;
    }
  }

  public async loadProjectReports(
    actor: ActorContext | undefined,
    projectId: string
  ): Promise<ProjectReportsResult> {
    if (!actor) {
      return { kind: 'unauthenticated' };
    }
    try {
      const reports = await this.portalService.listProjectReports(actor, projectId);
      const projects = await this.portalService.listClientProjects(actor);
      const project = findProject(projects, projectId);
      if (!project) {
        return { kind: 'not_found' };
      }
      return {
        kind: 'ok',
        project,
        reports: reports.map(toReportSummary),
      };
    } catch (error) {
      if (error instanceof UnauthorizedActionError) {
        return { kind: 'forbidden' };
      }
      throw error;
    }
  }

  public async loadReportDetail(
    actor: ActorContext | undefined,
    projectId: string,
    reportId: string
  ): Promise<ReportDetailResult> {
    if (!actor) {
      return { kind: 'unauthenticated' };
    }
    try {
      const report = await this.portalService.getReportDetail(actor, projectId, reportId);
      const projects = await this.portalService.listClientProjects(actor);
      const project = findProject(projects, projectId);
      if (!project) {
        return { kind: 'not_found' };
      }
      return {
        kind: 'ok',
        project,
        report: {
          id: report.id,
          projectId: report.projectId,
          reportNumber: report.reportNumber,
          title: report.title,
          summary: report.summary,
          progressPercent: report.progressPercent,
          reportDateIso: report.reportDate.toISOString(),
          isPublished: report.isPublished,
          attachments: report.attachments.map((doc) => toAttachmentViewModel(doc, projectId, reportId)),
        },
      };
    } catch (error) {
      if (error instanceof UnauthorizedActionError) {
        return { kind: 'forbidden' };
      }
      if (error instanceof ResourceNotFoundError) {
        return { kind: 'not_found' };
      }
      throw error;
    }
  }
}
