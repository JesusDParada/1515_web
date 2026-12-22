import { DriveDocument } from '@1515/domain';
import type { DriveDocumentRow } from '../types/DatabaseRows';

export class DriveDocumentMapper {
  public static toDomain(row: DriveDocumentRow): DriveDocument {
    return new DriveDocument({
      id: row.id,
      projectId: row.project_id,
      driveFileId: row.drive_file_id,
      category: row.folder_category,
      title: row.title,
      summary: row.summary ?? undefined,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      webViewLink: row.web_view_link,
      thumbnailUrl: row.thumbnail_link ?? undefined,
      uploadedBy: row.uploaded_by,
    });
  }
}
