import {
  assertHttpsUrl,
  assertNonEmpty,
  assertPositiveNumber,
} from '../validation/assertInvariants';

export type DriveFolderCategory =
  | 'design_deliverable'
  | 'meeting_minutes'
  | 'site_report_media'
  | 'contractor_quote'
  | 'contractor_invoice'
  | 'contractor_payment_receipt'
  | 'legal_document'
  | 'client_payment_receipt';

export interface DriveDocumentProps {
  readonly id: string;
  readonly projectId: string;
  readonly driveFileId: string;
  readonly category: DriveFolderCategory;
  readonly title: string;
  readonly summary?: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly webViewLink: string;
  readonly thumbnailUrl?: string;
  readonly uploadedBy: string;
}

export class DriveDocument {
  public readonly id: string;
  public readonly projectId: string;
  public readonly driveFileId: string;
  public readonly category: DriveFolderCategory;
  public readonly title: string;
  public readonly summary?: string;
  public readonly mimeType: string;
  public readonly sizeBytes: number;
  public readonly webViewLink: string;
  public readonly thumbnailUrl?: string;
  public readonly uploadedBy: string;

  constructor(props: DriveDocumentProps) {
    this.id = assertNonEmpty(props.id, 'Document id');
    this.projectId = assertNonEmpty(props.projectId, 'Project id');
    this.driveFileId = assertNonEmpty(props.driveFileId, 'Drive file id');
    this.category = props.category;
    this.title = assertNonEmpty(props.title, 'Document title');
    this.summary = props.summary?.trim() || undefined;
    this.mimeType = assertNonEmpty(props.mimeType, 'MIME type');
    this.sizeBytes = assertPositiveNumber(props.sizeBytes, 'File size');
    this.webViewLink = assertHttpsUrl(props.webViewLink, 'Web view link');
    this.thumbnailUrl = props.thumbnailUrl
      ? assertHttpsUrl(props.thumbnailUrl, 'Thumbnail URL')
      : undefined;
    this.uploadedBy = assertNonEmpty(props.uploadedBy, 'Uploader id');
    Object.freeze(this);
  }

  public hasThumbnail(): boolean {
    return this.thumbnailUrl !== undefined;
  }

  public isVisualMedia(): boolean {
    return (
      this.mimeType.startsWith('image/') ||
      this.mimeType.startsWith('video/') ||
      this.mimeType === 'application/pdf'
    );
  }
}
