import { describe, expect, it } from 'vitest';
import { DriveDocument, type DriveFolderCategory } from '../src/documents/DriveDocument';
import { ValidationError } from '../src/errors/DomainError';
import { ActorContext } from '../src/identity/Role';
import { SiteReport } from '../src/reports/SiteReport';

function buildDriveDocument(
  overrides: Partial<{
    id: string;
    projectId: string;
    driveFileId: string;
    category: DriveFolderCategory;
    title: string;
    summary: string;
    mimeType: string;
    sizeBytes: number;
    webViewLink: string;
    thumbnailUrl: string;
    uploadedBy: string;
  }> = {}
): DriveDocument {
  return new DriveDocument({
    id: overrides.id ?? 'doc-1',
    projectId: overrides.projectId ?? 'proj-1',
    driveFileId: overrides.driveFileId ?? 'drive-file-001',
    category: overrides.category ?? 'site_report_media',
    title: overrides.title ?? 'Avance cimentación semana 4',
    summary: overrides.summary ?? 'Registro fotográfico de vigas de amarre.',
    mimeType: overrides.mimeType ?? 'image/jpeg',
    sizeBytes: overrides.sizeBytes ?? 2_048_000,
    webViewLink: overrides.webViewLink ?? 'https://drive.google.com/file/d/drive-file-001/view',
    thumbnailUrl: overrides.thumbnailUrl,
    uploadedBy: overrides.uploadedBy ?? 'user-resident',
  });
}

function buildSiteReport(
  overrides: Partial<{
    id: string;
    projectId: string;
    reportNumber: number;
    title: string;
    summary: string;
    progressPercent: number;
    reportDate: Date;
    published: boolean;
    createdBy: string;
    attachments: readonly DriveDocument[];
  }> = {}
): SiteReport {
  return new SiteReport({
    id: overrides.id ?? 'report-1',
    projectId: overrides.projectId ?? 'proj-1',
    reportNumber: overrides.reportNumber ?? 1,
    title: overrides.title ?? 'Reporte de Obra #1',
    summary: overrides.summary ?? 'Inicio de excavación y replanteo.',
    progressPercent: overrides.progressPercent ?? 15,
    reportDate: overrides.reportDate ?? new Date('2026-12-10T00:00:00.000Z'),
    published: overrides.published,
    createdBy: overrides.createdBy ?? 'user-resident',
    attachments: overrides.attachments,
  });
}

describe('DriveDocument', () => {
  it('creates a valid document and reports thumbnail and visual media flags', () => {
    const photo = buildDriveDocument({
      mimeType: 'image/webp',
      thumbnailUrl: 'https://clientes.1515arquitectura.com/api/drive/thumbnail/doc-1',
    });
    const video = buildDriveDocument({ driveFileId: 'vid-1', mimeType: 'video/mp4' });
    const pdf = buildDriveDocument({ driveFileId: 'pdf-1', mimeType: 'application/pdf' });
    const sheet = buildDriveDocument({
      driveFileId: 'sheet-1',
      mimeType: 'application/vnd.ms-excel',
    });

    expect(photo.hasThumbnail()).toBe(true);
    expect(photo.isVisualMedia()).toBe(true);
    expect(video.hasThumbnail()).toBe(false);
    expect(video.isVisualMedia()).toBe(true);
    expect(pdf.isVisualMedia()).toBe(true);
    expect(sheet.isVisualMedia()).toBe(false);
  });

  it('rejects empty required fields, non-positive size, and insecure web view links', () => {
    expect(() => buildDriveDocument({ driveFileId: '   ' })).toThrow(ValidationError);
    expect(() => buildDriveDocument({ title: '' })).toThrow(ValidationError);
    expect(() => buildDriveDocument({ mimeType: ' ' })).toThrow(ValidationError);
    expect(() => buildDriveDocument({ sizeBytes: 0 })).toThrow(ValidationError);
    expect(() => buildDriveDocument({ sizeBytes: -50 })).toThrow(ValidationError);
    expect(() =>
      buildDriveDocument({ webViewLink: 'http://drive.google.com/insecure' })
    ).toThrow(ValidationError);
    expect(() => buildDriveDocument({ webViewLink: 'not-a-url' })).toThrow(ValidationError);
  });
});

describe('SiteReport', () => {
  it('validates reportNumber, progressPercent range, title, and summary', () => {
    expect(() => buildSiteReport({ reportNumber: 0 })).toThrow(ValidationError);
    expect(() => buildSiteReport({ progressPercent: -1 })).toThrow(ValidationError);
    expect(() => buildSiteReport({ progressPercent: 101 })).toThrow(ValidationError);
    expect(() => buildSiteReport({ title: '   ' })).toThrow(ValidationError);
    expect(() => buildSiteReport({ summary: '' })).toThrow(ValidationError);
  });

  it('defaults to draft and becomes published when publish is called', () => {
    const draft = buildSiteReport();
    expect(draft.isPublished).toBe(false);

    const published = draft.publish();
    expect(draft.isPublished).toBe(false);
    expect(published.isPublished).toBe(true);
  });

  it('controls visibility by role, project scope, and publication status', () => {
    const draft = buildSiteReport({ projectId: 'proj-1', published: false });
    const published = draft.publish();

    const ownerClient = new ActorContext({
      id: 'client-1',
      role: 'client',
      ownedProjectIds: ['proj-1'],
    });
    const otherClient = new ActorContext({
      id: 'client-2',
      role: 'client',
      ownedProjectIds: ['proj-2'],
    });
    const assignedResident = new ActorContext({
      id: 'res-1',
      role: 'resident_architect',
      assignedProjectIds: ['proj-1'],
    });
    const unassignedResident = new ActorContext({
      id: 'res-2',
      role: 'resident_architect',
      assignedProjectIds: ['proj-9'],
    });
    const admin = new ActorContext({ id: 'admin-1', role: 'admin' });
    const contractor = new ActorContext({
      id: 'cont-1',
      role: 'contractor',
      assignedProjectIds: ['proj-1'],
    });

    expect(draft.isVisibleTo(ownerClient)).toBe(false);
    expect(published.isVisibleTo(ownerClient)).toBe(true);
    expect(published.isVisibleTo(otherClient)).toBe(false);
    expect(draft.isVisibleTo(assignedResident)).toBe(true);
    expect(published.isVisibleTo(unassignedResident)).toBe(false);
    expect(draft.isVisibleTo(admin)).toBe(true);
    expect(published.isVisibleTo(contractor)).toBe(false);
  });

  it('attaches only site_report_media documents belonging to the project without duplicates', () => {
    const report = buildSiteReport({ projectId: 'proj-1' });
    const media = buildDriveDocument({ id: 'doc-1', driveFileId: 'drive-1', projectId: 'proj-1' });
    const legalDoc = buildDriveDocument({
      id: 'doc-2',
      driveFileId: 'drive-2',
      category: 'legal_document',
      projectId: 'proj-1',
    });
    const otherProjectMedia = buildDriveDocument({
      id: 'doc-3',
      driveFileId: 'drive-3',
      projectId: 'proj-2',
    });

    const withMedia = report.attachDocument(media);
    expect(withMedia.attachments).toHaveLength(1);
    expect(() => withMedia.attachDocument(media)).toThrow(ValidationError);
    expect(() => report.attachDocument(legalDoc)).toThrow(ValidationError);
    expect(() => report.attachDocument(otherProjectMedia)).toThrow(ValidationError);
  });
});
