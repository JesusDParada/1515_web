import { DriveDocument, ValidationError, type DriveFolderCategory } from '@1515/domain';
import type { DriveTokenProvider, FetchLike } from '../auth/DriveTokenProvider';
import { DriveApiError } from '../errors/DriveError';
import { ProjectFolderLayout } from '../folders/ProjectFolderLayout';
import { buildMultipartRelatedBody } from './MultipartBuilder';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
const FILE_FIELDS = 'id,name,mimeType,size,webViewLink,thumbnailLink';

interface DriveFileApiResponse {
  readonly id?: string;
  readonly name?: string;
  readonly mimeType?: string;
  readonly size?: string;
  readonly webViewLink?: string;
  readonly thumbnailLink?: string;
}

interface DriveListApiResponse {
  readonly files?: readonly { readonly id?: string }[];
}

export interface DriveFileMetadata {
  readonly driveFileId: string;
  readonly name: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly webViewLink: string;
  readonly thumbnailLink?: string;
}

export interface ToDriveDocumentParams {
  readonly id: string;
  readonly projectId: string;
  readonly category: DriveFolderCategory;
  readonly title: string;
  readonly summary?: string;
  readonly uploadedBy: string;
}

export class DriveUploadedFile implements DriveFileMetadata {
  public readonly driveFileId: string;
  public readonly name: string;
  public readonly mimeType: string;
  public readonly sizeBytes: number;
  public readonly webViewLink: string;
  public readonly thumbnailLink?: string;

  constructor(metadata: DriveFileMetadata) {
    this.driveFileId = metadata.driveFileId;
    this.name = metadata.name;
    this.mimeType = metadata.mimeType;
    this.sizeBytes = metadata.sizeBytes;
    this.webViewLink = metadata.webViewLink;
    this.thumbnailLink = metadata.thumbnailLink;
    Object.freeze(this);
  }

  public toDriveDocument(params: ToDriveDocumentParams): DriveDocument {
    return new DriveDocument({
      id: params.id,
      projectId: params.projectId,
      driveFileId: this.driveFileId,
      category: params.category,
      title: params.title,
      summary: params.summary,
      mimeType: this.mimeType,
      sizeBytes: this.sizeBytes,
      webViewLink: this.webViewLink,
      thumbnailUrl: this.thumbnailLink,
      uploadedBy: params.uploadedBy,
    });
  }
}

export interface GoogleDriveClientOptions {
  readonly rootFolderId: string;
  readonly tokenProvider: DriveTokenProvider;
  readonly sharedDriveId?: string;
  readonly fetchFn?: FetchLike;
}

export interface EnsureCategoryFolderInput {
  readonly projectCode: string;
  readonly projectSlug: string;
  readonly category: DriveFolderCategory;
  readonly contractorSlug?: string;
}

export interface UploadFileInput {
  readonly folderId: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly content: Uint8Array;
  readonly description?: string;
}

export interface ThumbnailDownload {
  readonly bytes: Uint8Array;
  readonly contentType: string;
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function parseFileMetadata(payload: DriveFileApiResponse): DriveFileMetadata {
  if (!payload.id || !payload.name || !payload.mimeType || !payload.webViewLink) {
    throw new DriveApiError('Google Drive response omitted required file metadata.', 502);
  }
  const sizeBytes = Number(payload.size ?? '0');
  return {
    driveFileId: payload.id,
    name: payload.name,
    mimeType: payload.mimeType,
    sizeBytes,
    webViewLink: payload.webViewLink,
    thumbnailLink: payload.thumbnailLink,
  };
}

export class GoogleDriveClient {
  private readonly rootFolderId: string;
  private readonly sharedDriveId?: string;
  private readonly tokenProvider: DriveTokenProvider;
  private readonly fetchFn: FetchLike;

  constructor(options: GoogleDriveClientOptions) {
    const trimmedRoot = options.rootFolderId.trim();
    if (!trimmedRoot) {
      throw new ValidationError('Google Drive rootFolderId must not be empty.');
    }
    this.rootFolderId = trimmedRoot;
    this.sharedDriveId = options.sharedDriveId?.trim() || undefined;
    this.tokenProvider = options.tokenProvider;
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  }

  public async ensureCategoryFolder(input: EnsureCategoryFolderInput): Promise<string> {
    const segments = ProjectFolderLayout.resolveSegments(
      input.projectCode,
      input.projectSlug,
      input.category,
      input.contractorSlug
    );
    return this.ensureFolderPath(segments);
  }

  public async ensureFolderPath(segments: readonly string[]): Promise<string> {
    let parentId = this.rootFolderId;
    for (const segment of segments) {
      const existingId = await this.findFolderId(segment, parentId);
      parentId = existingId ?? (await this.createFolder(segment, parentId));
    }
    return parentId;
  }

  public async uploadFile(input: UploadFileInput): Promise<DriveUploadedFile> {
    const url = new URL(`${DRIVE_UPLOAD_BASE}/files`);
    url.searchParams.set('uploadType', 'multipart');
    url.searchParams.set('supportsAllDrives', 'true');
    url.searchParams.set('fields', FILE_FIELDS);

    const metadata = {
      name: input.fileName,
      parents: [input.folderId],
      ...(input.description ? { description: input.description } : {}),
    };
    const multipart = buildMultipartRelatedBody(metadata, input.mimeType, input.content);
    const response = await this.authorizedRequest(url.toString(), {
      method: 'POST',
      headers: { 'Content-Type': multipart.contentType },
      body: multipart.body as BodyInit,
    });
    const payload = (await response.json()) as DriveFileApiResponse;
    return new DriveUploadedFile(parseFileMetadata(payload));
  }

  public async getFileMetadata(driveFileId: string): Promise<DriveFileMetadata> {
    const url = new URL(`${DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}`);
    url.searchParams.set('supportsAllDrives', 'true');
    url.searchParams.set('fields', FILE_FIELDS);

    const response = await this.authorizedRequest(url.toString(), { method: 'GET' });
    const payload = (await response.json()) as DriveFileApiResponse;
    return parseFileMetadata(payload);
  }

  public async fetchThumbnail(driveFileId: string): Promise<ThumbnailDownload> {
    const metadata = await this.getFileMetadata(driveFileId);
    if (!metadata.thumbnailLink) {
      throw new DriveApiError(`Drive file "${driveFileId}" has no thumbnail available.`, 404);
    }
    const response = await this.authorizedRequest(metadata.thumbnailLink, { method: 'GET' });
    const bytes = new Uint8Array(await response.arrayBuffer());
    const contentType = response.headers.get('Content-Type') ?? 'image/jpeg';
    return { bytes, contentType };
  }

  private async findFolderId(name: string, parentId: string): Promise<string | undefined> {
    const query = [
      `name = '${escapeDriveQueryValue(name)}'`,
      `mimeType = '${FOLDER_MIME_TYPE}'`,
      `'${escapeDriveQueryValue(parentId)}' in parents`,
      'trashed = false',
    ].join(' and ');

    const url = new URL(`${DRIVE_API_BASE}/files`);
    url.searchParams.set('q', query);
    url.searchParams.set('fields', 'files(id)');
    url.searchParams.set('pageSize', '1');
    url.searchParams.set('supportsAllDrives', 'true');
    url.searchParams.set('includeItemsFromAllDrives', 'true');
    if (this.sharedDriveId) {
      url.searchParams.set('corpora', 'drive');
      url.searchParams.set('driveId', this.sharedDriveId);
    }

    const response = await this.authorizedRequest(url.toString(), { method: 'GET' });
    const payload = (await response.json()) as DriveListApiResponse;
    return payload.files?.[0]?.id;
  }

  private async createFolder(name: string, parentId: string): Promise<string> {
    const url = new URL(`${DRIVE_API_BASE}/files`);
    url.searchParams.set('supportsAllDrives', 'true');
    url.searchParams.set('fields', 'id');

    const response = await this.authorizedRequest(url.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        mimeType: FOLDER_MIME_TYPE,
        parents: [parentId],
      }),
    });
    const payload = (await response.json()) as { readonly id?: string };
    if (!payload.id) {
      throw new DriveApiError(`Failed to create Drive folder "${name}".`, 502);
    }
    return payload.id;
  }

  private async authorizedRequest(url: string, init: RequestInit): Promise<Response> {
    const token = await this.tokenProvider.getAccessToken();
    const headers = {
      ...(init.headers as Record<string, string> | undefined),
      Authorization: `Bearer ${token}`,
    };
    const response = await this.fetchFn(url, { ...init, headers });
    if (!response.ok) {
      const errorText = await response.text();
      throw new DriveApiError(
        `Google Drive request failed (${response.status}): ${errorText}`,
        response.status
      );
    }
    return response;
  }
}
