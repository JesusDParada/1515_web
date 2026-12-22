import type { SiteReport } from '@1515/domain';
import { DatabaseError } from '../errors/DatabaseError';
import { SiteReportMapper } from '../mappers/SiteReportMapper';
import type { SiteReportWithAttachmentsRow } from '../types/DatabaseRows';
import type { SiteReportRepository } from './Contracts';
import type { SupabaseClientLike } from './SupabaseClientLike';

const REPORT_WITH_ATTACHMENTS_COLUMNS = [
  'id',
  'project_id',
  'report_number',
  'title',
  'summary',
  'progress_percent',
  'report_date',
  'published',
  'created_by',
  'created_at',
  'updated_at',
  'site_report_attachments ( display_order, drive_documents ( id, project_id, drive_file_id, folder_category, title, summary, mime_type, size_bytes, web_view_link, thumbnail_link, uploaded_by, created_at ) )',
].join(', ');

export class SupabaseSiteReportRepository implements SiteReportRepository {
  constructor(private readonly client: SupabaseClientLike) {}

  public async listByProject(projectId: string): Promise<readonly SiteReport[]> {
    const result = await this.client
      .from('site_reports')
      .select(REPORT_WITH_ATTACHMENTS_COLUMNS)
      .eq('project_id', projectId)
      .order('report_number', { ascending: false });

    if (result.error) {
      throw new DatabaseError(`Failed to list site reports: ${result.error.message}`);
    }
    const rows = (result.data ?? []) as readonly SiteReportWithAttachmentsRow[];
    return rows.map((row) => SiteReportMapper.toDomain(row));
  }

  public async findById(projectId: string, reportId: string): Promise<SiteReport | undefined> {
    const result = await this.client
      .from('site_reports')
      .select(REPORT_WITH_ATTACHMENTS_COLUMNS)
      .eq('project_id', projectId)
      .eq('id', reportId)
      .maybeSingle();

    if (result.error) {
      throw new DatabaseError(`Failed to fetch site report: ${result.error.message}`);
    }
    if (!result.data) {
      return undefined;
    }
    return SiteReportMapper.toDomain(result.data as SiteReportWithAttachmentsRow);
  }
}
