import type { DriveDocument } from '@1515/domain';
import { DatabaseError } from '../errors/DatabaseError';
import { DriveDocumentMapper } from '../mappers/DriveDocumentMapper';
import type { DriveDocumentRow } from '../types/DatabaseRows';
import type { CreateDriveDocumentInput, DriveDocumentRepository } from './ContractorContracts';
import type { SupabaseWritableClientLike } from './SupabaseWritableClientLike';

const DOCUMENT_COLUMNS = [
  'id',
  'project_id',
  'drive_file_id',
  'folder_category',
  'title',
  'summary',
  'mime_type',
  'size_bytes',
  'web_view_link',
  'thumbnail_link',
  'uploaded_by',
  'created_at',
].join(', ');

export class SupabaseDriveDocumentRepository implements DriveDocumentRepository {
  constructor(private readonly client: SupabaseWritableClientLike) {}

  public async findById(documentId: string): Promise<DriveDocument | undefined> {
    const result = await this.client
      .from('drive_documents')
      .select(DOCUMENT_COLUMNS)
      .eq('id', documentId)
      .maybeSingle();

    if (result.error) {
      throw new DatabaseError(`Failed to fetch drive document: ${result.error.message}`);
    }
    if (!result.data) {
      return undefined;
    }
    return DriveDocumentMapper.toDomain(result.data as DriveDocumentRow);
  }

  public async create(input: CreateDriveDocumentInput): Promise<DriveDocument> {
    const result = await this.client
      .from('drive_documents')
      .insert({
        id: input.id,
        project_id: input.projectId,
        drive_file_id: input.driveFileId,
        folder_category: input.category,
        title: input.title,
        summary: input.summary ?? null,
        mime_type: input.mimeType,
        size_bytes: input.sizeBytes,
        web_view_link: input.webViewLink,
        thumbnail_link: input.thumbnailUrl ?? null,
        uploaded_by: input.uploadedBy,
      })
      .select(DOCUMENT_COLUMNS)
      .single();

    if (result.error || !result.data) {
      throw new DatabaseError(
        `Failed to create drive document: ${result.error?.message ?? 'empty response'}`
      );
    }
    return DriveDocumentMapper.toDomain(result.data as DriveDocumentRow);
  }
}
