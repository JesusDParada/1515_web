import { SiteReport, type DriveDocument } from '@1515/domain';
import type {
  SiteReportAttachmentJoinRow,
  SiteReportWithAttachmentsRow,
} from '../types/DatabaseRows';
import { DriveDocumentMapper } from './DriveDocumentMapper';

function mapOrderedAttachments(
  joins: readonly SiteReportAttachmentJoinRow[]
): DriveDocument[] {
  return [...joins]
    .sort((left, right) => left.display_order - right.display_order)
    .flatMap((join) => (join.drive_documents ? [DriveDocumentMapper.toDomain(join.drive_documents)] : []));
}

export class SiteReportMapper {
  public static toDomain(row: SiteReportWithAttachmentsRow): SiteReport {
    return new SiteReport({
      id: row.id,
      projectId: row.project_id,
      reportNumber: row.report_number,
      title: row.title,
      summary: row.summary,
      progressPercent: row.progress_percent,
      reportDate: new Date(`${row.report_date}T00:00:00.000Z`),
      published: row.published,
      createdBy: row.created_by,
      attachments: mapOrderedAttachments(row.site_report_attachments),
    });
  }
}
