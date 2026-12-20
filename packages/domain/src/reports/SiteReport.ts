import type { DriveDocument } from '../documents/DriveDocument';
import { ValidationError } from '../errors/DomainError';
import { AccessPolicy } from '../identity/AccessPolicy';
import type { ActorContext } from '../identity/Role';
import { assertNonEmpty, assertPercentage } from '../validation/assertInvariants';

export interface SiteReportProps {
  readonly id: string;
  readonly projectId: string;
  readonly reportNumber: number;
  readonly title: string;
  readonly summary: string;
  readonly progressPercent: number;
  readonly reportDate: Date;
  readonly published?: boolean;
  readonly createdBy: string;
  readonly attachments?: readonly DriveDocument[];
}

export class SiteReport {
  public readonly id: string;
  public readonly projectId: string;
  public readonly reportNumber: number;
  public readonly title: string;
  public readonly summary: string;
  public readonly progressPercent: number;
  public readonly reportDate: Date;
  public readonly isPublished: boolean;
  public readonly createdBy: string;
  public readonly attachments: readonly DriveDocument[];

  private static readonly accessPolicy = new AccessPolicy();

  constructor(props: SiteReportProps) {
    if (!Number.isInteger(props.reportNumber) || props.reportNumber < 1) {
      throw new ValidationError('Report number must be a positive integer.');
    }

    this.id = assertNonEmpty(props.id, 'Report id');
    this.projectId = assertNonEmpty(props.projectId, 'Project id');
    this.reportNumber = props.reportNumber;
    this.title = assertNonEmpty(props.title, 'Report title');
    this.summary = assertNonEmpty(props.summary, 'Report summary');
    this.progressPercent = assertPercentage(props.progressPercent, 'Progress percent');
    this.reportDate = new Date(props.reportDate.getTime());
    this.isPublished = props.published ?? false;
    this.createdBy = assertNonEmpty(props.createdBy, 'Creator id');
    this.attachments = Object.freeze([...(props.attachments ?? [])]);
    this.validateInitialAttachments();
    Object.freeze(this);
  }

  public publish(): SiteReport {
    return this.withUpdates({ published: true });
  }

  public isVisibleTo(actor: ActorContext): boolean {
    if (!SiteReport.accessPolicy.canPerform(actor, 'view_site_report', this.projectId)) {
      return false;
    }
    if (actor.hasRole('client')) {
      return this.isPublished;
    }
    return true;
  }

  public attachDocument(document: DriveDocument): SiteReport {
    this.assertAttachableDocument(document);
    return this.withUpdates({ attachments: [...this.attachments, document] });
  }

  private withUpdates(overrides: Partial<Pick<SiteReportProps, 'published' | 'attachments'>>): SiteReport {
    return new SiteReport({
      id: this.id,
      projectId: this.projectId,
      reportNumber: this.reportNumber,
      title: this.title,
      summary: this.summary,
      progressPercent: this.progressPercent,
      reportDate: this.reportDate,
      published: overrides.published ?? this.isPublished,
      createdBy: this.createdBy,
      attachments: overrides.attachments ?? this.attachments,
    });
  }

  private validateInitialAttachments(): void {
    const seenDriveIds = new Set<string>();
    for (const attachment of this.attachments) {
      this.assertDocumentBelongsToReport(attachment);
      if (seenDriveIds.has(attachment.driveFileId)) {
        throw new ValidationError(`Duplicate Drive file "${attachment.driveFileId}" in report.`);
      }
      seenDriveIds.add(attachment.driveFileId);
    }
  }

  private assertAttachableDocument(document: DriveDocument): void {
    this.assertDocumentBelongsToReport(document);
    if (this.attachments.some((item) => item.driveFileId === document.driveFileId)) {
      throw new ValidationError(`Drive file "${document.driveFileId}" is already attached.`);
    }
  }

  private assertDocumentBelongsToReport(document: DriveDocument): void {
    if (document.category !== 'site_report_media') {
      throw new ValidationError('Only site_report_media documents can be attached to site reports.');
    }
    if (document.projectId !== this.projectId) {
      throw new ValidationError('Attached document must belong to the same project.');
    }
  }
}
