import { AccessPolicy, SiteReport, type ActorContext } from '@1515/domain';
import type {
  CollaboratorOperationsRepository,
  CreateSiteReportCommand,
  DesignMeetingSummary,
} from '../repositories/CollaboratorContracts';

export class CollaboratorOperationsService {
  private readonly accessPolicy = new AccessPolicy();

  constructor(private readonly repository: CollaboratorOperationsRepository) {}

  public async createSiteReport(
    actor: ActorContext,
    command: CreateSiteReportCommand
  ): Promise<void> {
    this.accessPolicy.assertAllowed(actor, 'manage_site_report', command.projectId);
    new SiteReport({
      id: command.id,
      projectId: command.projectId,
      reportNumber: command.reportNumber,
      title: command.title,
      summary: command.summary,
      progressPercent: command.progressPercent,
      reportDate: command.reportDate,
      published: command.published,
      createdBy: actor.id,
    });
    await this.repository.createSiteReport(actor, command);
  }

  public async listMeetingsByProject(
    actor: ActorContext,
    projectId: string
  ): Promise<readonly DesignMeetingSummary[]> {
    this.accessPolicy.assertAllowed(actor, 'view_meetings', projectId);
    return this.repository.listMeetingsByProject(projectId);
  }

  public async createMeeting(
    actor: ActorContext,
    meeting: DesignMeetingSummary
  ): Promise<DesignMeetingSummary> {
    this.accessPolicy.assertAllowed(actor, 'manage_meetings', meeting.projectId);
    return this.repository.createMeeting(meeting);
  }
}
