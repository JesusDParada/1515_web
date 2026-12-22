import type { AppRole, DriveFolderCategory } from '@1515/domain';

export type ProjectStatus = 'design' | 'construction' | 'paused' | 'completed' | 'cancelled';

export interface ProfileRow {
  readonly id: string;
  readonly role: AppRole;
}

export interface ProjectRow {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly slug: string;
  readonly client_id: string;
  readonly status: ProjectStatus;
}

export interface ProjectAssignmentRow {
  readonly id: string;
  readonly project_id: string;
  readonly user_id: string;
  readonly assignment_role: 'resident_architect' | 'design_architect' | 'contractor';
}

export interface DriveDocumentRow {
  readonly id: string;
  readonly project_id: string;
  readonly drive_file_id: string;
  readonly folder_category: DriveFolderCategory;
  readonly title: string;
  readonly summary: string | null;
  readonly mime_type: string;
  readonly size_bytes: number;
  readonly web_view_link: string;
  readonly thumbnail_link: string | null;
  readonly uploaded_by: string;
  readonly created_at: string;
}

export interface SiteReportAttachmentJoinRow {
  readonly display_order: number;
  readonly drive_documents: DriveDocumentRow | null;
}

export interface SiteReportRow {
  readonly id: string;
  readonly project_id: string;
  readonly report_number: number;
  readonly title: string;
  readonly summary: string;
  readonly progress_percent: number;
  readonly report_date: string;
  readonly published: boolean;
  readonly created_by: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface SiteReportWithAttachmentsRow extends SiteReportRow {
  readonly site_report_attachments: readonly SiteReportAttachmentJoinRow[];
}
