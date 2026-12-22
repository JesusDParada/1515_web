import { describe, expect, it } from 'vitest';
import { ValidationError } from '@1515/domain';
import { ActorContextMapper } from '../src/mappers/ActorContextMapper';
import { DriveDocumentMapper } from '../src/mappers/DriveDocumentMapper';
import { SiteReportMapper } from '../src/mappers/SiteReportMapper';
import type {
  DriveDocumentRow,
  ProjectAssignmentRow,
  SiteReportWithAttachmentsRow,
} from '../src/types/DatabaseRows';

function buildDocumentRow(overrides: Partial<DriveDocumentRow> = {}): DriveDocumentRow {
  return {
    id: overrides.id ?? 'doc-1',
    project_id: overrides.project_id ?? 'proj-1',
    drive_file_id: overrides.drive_file_id ?? 'drive-1',
    folder_category: overrides.folder_category ?? 'site_report_media',
    title: overrides.title ?? 'Foto cimentación',
    summary: overrides.summary ?? 'Vista norte',
    mime_type: overrides.mime_type ?? 'image/jpeg',
    size_bytes: overrides.size_bytes ?? 512_000,
    web_view_link: overrides.web_view_link ?? 'https://drive.google.com/file/d/drive-1/view',
    thumbnail_link: overrides.thumbnail_link ?? 'https://lh3.googleusercontent.com/thumb-1',
    uploaded_by: overrides.uploaded_by ?? 'res-1',
    created_at: overrides.created_at ?? '2026-12-10T10:00:00.000Z',
  };
}

function buildReportRow(
  overrides: Partial<SiteReportWithAttachmentsRow> = {}
): SiteReportWithAttachmentsRow {
  return {
    id: overrides.id ?? 'rep-1',
    project_id: overrides.project_id ?? 'proj-1',
    report_number: overrides.report_number ?? 2,
    title: overrides.title ?? 'Reporte semanal #2',
    summary: overrides.summary ?? 'Avance de estructura.',
    progress_percent: overrides.progress_percent ?? 35,
    report_date: overrides.report_date ?? '2026-12-15',
    published: overrides.published ?? true,
    created_by: overrides.created_by ?? 'res-1',
    created_at: overrides.created_at ?? '2026-12-15T10:00:00.000Z',
    updated_at: overrides.updated_at ?? '2026-12-15T10:00:00.000Z',
    site_report_attachments: overrides.site_report_attachments ?? [
      { display_order: 1, drive_documents: buildDocumentRow() },
    ],
  };
}

describe('DriveDocumentMapper', () => {
  it('maps a valid SQL row into a DriveDocument entity', () => {
    const doc = DriveDocumentMapper.toDomain(buildDocumentRow());

    expect(doc.id).toBe('doc-1');
    expect(doc.driveFileId).toBe('drive-1');
    expect(doc.category).toBe('site_report_media');
    expect(doc.hasThumbnail()).toBe(true);
  });

  it('propagates ValidationError when SQL row violates domain invariants', () => {
    expect(() =>
      DriveDocumentMapper.toDomain(buildDocumentRow({ web_view_link: 'http://insecure.local/file' }))
    ).toThrow(ValidationError);
  });
});

describe('SiteReportMapper', () => {
  it('maps a report row and sorts attachments by display_order', () => {
    const second = buildDocumentRow({ id: 'doc-2', drive_file_id: 'drive-2', title: 'Segunda' });
    const first = buildDocumentRow({ id: 'doc-1', drive_file_id: 'drive-1', title: 'Primera' });
    const report = SiteReportMapper.toDomain(
      buildReportRow({
        site_report_attachments: [
          { display_order: 2, drive_documents: second },
          { display_order: 1, drive_documents: first },
        ],
      })
    );

    expect(report.reportNumber).toBe(2);
    expect(report.isPublished).toBe(true);
    expect(report.attachments.map((item) => item.id)).toEqual(['doc-1', 'doc-2']);
  });

  it('propagates ValidationError for invalid progress percentages', () => {
    expect(() => SiteReportMapper.toDomain(buildReportRow({ progress_percent: 150 }))).toThrow(
      ValidationError
    );
  });
});

describe('ActorContextMapper', () => {
  it('separates owned and assigned project ids cleanly', () => {
    const assignments: readonly ProjectAssignmentRow[] = [
      {
        id: 'assign-1',
        project_id: 'proj-assigned',
        user_id: 'user-1',
        assignment_role: 'resident_architect',
      },
    ];
    const actor = ActorContextMapper.toDomain(
      { id: 'user-1', role: 'resident_architect' },
      ['proj-owned'],
      assignments
    );

    expect(actor.hasRole('resident_architect')).toBe(true);
    expect(actor.ownsProject('proj-owned')).toBe(true);
    expect(actor.isAssignedToProject('proj-assigned')).toBe(true);
    expect(actor.isAssignedToProject('proj-owned')).toBe(false);
  });
});
