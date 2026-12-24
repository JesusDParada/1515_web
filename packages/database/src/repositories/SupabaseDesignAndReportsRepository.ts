import type { ActorContext } from '@1515/domain';
import { DatabaseError } from '../errors/DatabaseError';
import type { DesignMeetingRow } from '../types/CollaboratorDatabaseRows';
import type {
  CollaboratorOperationsRepository,
  CreateSiteReportCommand,
  DesignMeetingSummary,
} from './CollaboratorContracts';
import type { SupabaseWritableClientLike } from './SupabaseWritableClientLike';

export class SupabaseDesignAndReportsRepository implements CollaboratorOperationsRepository {
  constructor(private readonly client: SupabaseWritableClientLike) {}

  public async createSiteReport(
    actor: ActorContext,
    command: CreateSiteReportCommand
  ): Promise<void> {
    const result = await this.client.from('site_reports').insert({
      id: command.id,
      project_id: command.projectId,
      report_number: command.reportNumber,
      title: command.title,
      summary: command.summary,
      progress_percent: command.progressPercent,
      report_date: command.reportDate.toISOString().slice(0, 10),
      published: command.published,
      created_by: actor.id,
    });
    if (result.error) {
      throw new DatabaseError(`Failed to create site report: ${result.error.message}`);
    }
  }

  public async listMeetingsByProject(projectId: string): Promise<readonly DesignMeetingSummary[]> {
    const result = await this.client
      .from('design_meetings')
      .select('id, project_id, title, meeting_date, attendees, notes, minutes_document_id, created_by')
      .eq('project_id', projectId)
      .order('meeting_date', { ascending: false });
    if (result.error) {
      throw new DatabaseError(`Failed to list design meetings: ${result.error.message}`);
    }
    return ((result.data ?? []) as readonly DesignMeetingRow[]).map((row) => ({
      id: row.id,
      projectId: row.project_id,
      title: row.title,
      meetingDateIso: row.meeting_date,
      attendees: row.attendees,
      notes: row.notes ?? undefined,
      minutesDocumentId: row.minutes_document_id ?? undefined,
      createdBy: row.created_by,
    }));
  }

  public async createMeeting(meeting: DesignMeetingSummary): Promise<DesignMeetingSummary> {
    const result = await this.client.from('design_meetings').insert({
      id: meeting.id,
      project_id: meeting.projectId,
      title: meeting.title,
      meeting_date: meeting.meetingDateIso,
      attendees: meeting.attendees,
      notes: meeting.notes ?? null,
      minutes_document_id: meeting.minutesDocumentId ?? null,
      created_by: meeting.createdBy,
    });
    if (result.error) {
      throw new DatabaseError(`Failed to create design meeting: ${result.error.message}`);
    }
    return meeting;
  }
}
