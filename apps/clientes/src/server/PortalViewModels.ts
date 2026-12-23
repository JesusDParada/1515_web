import type { ProjectSummary } from '@1515/database';

export interface ReportSummaryViewModel {
  readonly id: string;
  readonly projectId: string;
  readonly reportNumber: number;
  readonly title: string;
  readonly summary: string;
  readonly progressPercent: number;
  readonly reportDateIso: string;
  readonly isPublished: boolean;
  readonly attachmentCount: number;
}

export interface ReportAttachmentViewModel {
  readonly id: string;
  readonly title: string;
  readonly summary?: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly webViewLink: string;
  readonly thumbnailProxyUrl?: string;
}

export interface ReportDetailViewModel extends Omit<ReportSummaryViewModel, 'attachmentCount'> {
  readonly attachments: readonly ReportAttachmentViewModel[];
}

export type DashboardResult =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'forbidden' }
  | { readonly kind: 'ok'; readonly projects: readonly ProjectSummary[] };

export type ProjectReportsResult =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'forbidden' }
  | { readonly kind: 'not_found' }
  | {
      readonly kind: 'ok';
      readonly project: ProjectSummary;
      readonly reports: readonly ReportSummaryViewModel[];
    };

export type ReportDetailResult =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'forbidden' }
  | { readonly kind: 'not_found' }
  | {
      readonly kind: 'ok';
      readonly project: ProjectSummary;
      readonly report: ReportDetailViewModel;
    };
