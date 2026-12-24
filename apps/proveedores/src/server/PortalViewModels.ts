import type {
  AppRole,
  ActiveReviewDecision,
  ReviewDecision,
  SubmissionStatus,
  SubmissionType,
} from '@1515/domain';
import type { ProjectSummary } from '@1515/database';

export interface DocumentLinkViewModel {
  readonly id: string;
  readonly title: string;
  readonly webViewLink: string;
}

export interface ReviewSlotViewModel {
  readonly decision: ReviewDecision;
  readonly comment?: string;
  readonly reviewedAtIso?: string;
}

export interface FeedbackEntryViewModel {
  readonly actorRole: AppRole;
  readonly action: ActiveReviewDecision | 'resubmitted';
  readonly comment: string;
  readonly createdAtIso: string;
}

export interface SubmissionSummaryViewModel {
  readonly id: string;
  readonly projectId: string;
  readonly type: SubmissionType;
  readonly title: string;
  readonly amount: number;
  readonly status: SubmissionStatus;
  readonly residentDecision: ReviewDecision;
  readonly accountantDecision: ReviewDecision;
}

export interface SubmissionDetailViewModel {
  readonly id: string;
  readonly projectId: string;
  readonly type: SubmissionType;
  readonly title: string;
  readonly amount: number;
  readonly status: SubmissionStatus;
  readonly residentReview: ReviewSlotViewModel;
  readonly accountantReview: ReviewSlotViewModel;
  readonly feedbackHistory: readonly FeedbackEntryViewModel[];
  readonly paidAtIso?: string;
  readonly document?: DocumentLinkViewModel;
  readonly paymentReceiptDocument?: DocumentLinkViewModel;
  readonly canResubmit: boolean;
}

export type ContractorDashboardResult =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'forbidden' }
  | { readonly kind: 'ok'; readonly projects: readonly ProjectSummary[] };

export type ProjectSubmissionsResult =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'forbidden' }
  | { readonly kind: 'not_found' }
  | {
      readonly kind: 'ok';
      readonly project: ProjectSummary;
      readonly submissions: readonly SubmissionSummaryViewModel[];
    };

export type SubmissionDetailResult =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'forbidden' }
  | { readonly kind: 'not_found' }
  | {
      readonly kind: 'ok';
      readonly project: ProjectSummary;
      readonly submission: SubmissionDetailViewModel;
    };
