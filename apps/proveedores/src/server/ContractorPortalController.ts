import {
  UnauthorizedActionError,
  type ActorContext,
  type ContractorSubmission,
  type DriveDocument,
  type ReviewSlot,
} from '@1515/domain';
import {
  ResourceNotFoundError,
  type ContractorPortalService,
  type ProjectSummary,
} from '@1515/database';
import type {
  ContractorDashboardResult,
  DocumentLinkViewModel,
  ProjectSubmissionsResult,
  ReviewSlotViewModel,
  SubmissionDetailResult,
  SubmissionSummaryViewModel,
} from './PortalViewModels';

function toSummary(item: ContractorSubmission): SubmissionSummaryViewModel {
  return {
    id: item.id,
    projectId: item.projectId,
    type: item.type,
    title: item.title,
    amount: item.amount,
    status: item.status,
    residentDecision: item.residentReview.decision,
    accountantDecision: item.accountantReview.decision,
  };
}

function toReviewViewModel(slot: ReviewSlot): ReviewSlotViewModel {
  return {
    decision: slot.decision,
    comment: slot.comment,
    reviewedAtIso: slot.reviewedAt?.toISOString(),
  };
}

function toDocLink(doc: DriveDocument | undefined): DocumentLinkViewModel | undefined {
  if (!doc) {
    return undefined;
  }
  return {
    id: doc.id,
    title: doc.title,
    webViewLink: doc.webViewLink,
  };
}

function findProject(
  projects: readonly ProjectSummary[],
  projectId: string
): ProjectSummary | undefined {
  return projects.find((project) => project.id === projectId);
}

export class ContractorPortalController {
  constructor(private readonly service: ContractorPortalService) {}

  public async loadDashboard(actor: ActorContext | undefined): Promise<ContractorDashboardResult> {
    if (!actor) {
      return { kind: 'unauthenticated' };
    }
    try {
      const projects = await this.service.listAssignedProjects(actor);
      return { kind: 'ok', projects };
    } catch (error) {
      if (error instanceof UnauthorizedActionError) {
        return { kind: 'forbidden' };
      }
      throw error;
    }
  }

  public async loadProjectSubmissions(
    actor: ActorContext | undefined,
    projectId: string
  ): Promise<ProjectSubmissionsResult> {
    if (!actor) {
      return { kind: 'unauthenticated' };
    }
    try {
      const submissions = await this.service.listProjectSubmissions(actor, projectId);
      const projects = await this.service.listAssignedProjects(actor);
      const project = findProject(projects, projectId);
      if (!project) {
        return { kind: 'not_found' };
      }
      return {
        kind: 'ok',
        project,
        submissions: submissions.map(toSummary),
      };
    } catch (error) {
      if (error instanceof UnauthorizedActionError) {
        return { kind: 'forbidden' };
      }
      throw error;
    }
  }

  public async loadSubmissionDetail(
    actor: ActorContext | undefined,
    projectId: string,
    submissionId: string
  ): Promise<SubmissionDetailResult> {
    if (!actor) {
      return { kind: 'unauthenticated' };
    }
    try {
      const detail = await this.service.getSubmissionDetail(actor, projectId, submissionId);
      const projects = await this.service.listAssignedProjects(actor);
      const project = findProject(projects, projectId);
      if (!project) {
        return { kind: 'not_found' };
      }
      const { submission } = detail;
      const canResubmit =
        submission.status === 'changes_requested' &&
        (actor.hasRole('admin') || submission.contractorId === actor.id);

      return {
        kind: 'ok',
        project,
        submission: {
          id: submission.id,
          projectId: submission.projectId,
          type: submission.type,
          title: submission.title,
          amount: submission.amount,
          status: submission.status,
          residentReview: toReviewViewModel(submission.residentReview),
          accountantReview: toReviewViewModel(submission.accountantReview),
          feedbackHistory: submission.feedbackHistory.map((entry) => ({
            actorRole: entry.actorRole,
            action: entry.action,
            comment: entry.comment,
            createdAtIso: entry.createdAt.toISOString(),
          })),
          paidAtIso: submission.paidAt?.toISOString(),
          document: toDocLink(detail.document),
          paymentReceiptDocument: toDocLink(detail.paymentReceiptDocument),
          canResubmit,
        },
      };
    } catch (error) {
      if (error instanceof UnauthorizedActionError) {
        return { kind: 'forbidden' };
      }
      if (error instanceof ResourceNotFoundError) {
        return { kind: 'not_found' };
      }
      throw error;
    }
  }
}
