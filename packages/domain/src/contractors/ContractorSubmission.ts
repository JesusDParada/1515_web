import {
  InvalidStateTransitionError,
  UnauthorizedActionError,
  ValidationError,
} from '../errors/DomainError';
import { AccessPolicy } from '../identity/AccessPolicy';
import type { ActorContext, AppRole } from '../identity/Role';
import { assertNonEmpty, assertPositiveNumber } from '../validation/assertInvariants';

export type SubmissionType = 'quote' | 'invoice';

export type SubmissionStatus =
  | 'submitted'
  | 'in_review'
  | 'changes_requested'
  | 'ready_for_payment'
  | 'paid'
  | 'rejected';

export type ReviewDecision = 'pending' | 'approved' | 'changes_requested' | 'rejected';

export type ActiveReviewDecision = Exclude<ReviewDecision, 'pending'>;

export interface ReviewInput {
  readonly decision: ActiveReviewDecision;
  readonly comment?: string;
  readonly reviewedAt?: Date;
}

export interface ReviewSlot {
  readonly decision: ReviewDecision;
  readonly reviewerId?: string;
  readonly comment?: string;
  readonly reviewedAt?: Date;
}

export interface SubmissionFeedbackEntry {
  readonly actorId: string;
  readonly actorRole: AppRole;
  readonly action: ActiveReviewDecision | 'resubmitted';
  readonly comment: string;
  readonly createdAt: Date;
}

export interface CreateContractorSubmissionProps {
  readonly id: string;
  readonly projectId: string;
  readonly contractorId: string;
  readonly type: SubmissionType;
  readonly title: string;
  readonly amount: number;
  readonly documentId: string;
}

export interface RehydrateContractorSubmissionProps extends CreateContractorSubmissionProps {
  readonly status: SubmissionStatus;
  readonly residentReview: ReviewSlot;
  readonly accountantReview: ReviewSlot;
  readonly feedbackHistory: readonly SubmissionFeedbackEntry[];
  readonly paidBy?: string;
  readonly paidAt?: Date;
  readonly paymentReceiptDocumentId?: string;
}

interface ContractorSubmissionState extends RehydrateContractorSubmissionProps {}

const PENDING_REVIEW: ReviewSlot = Object.freeze({ decision: 'pending' });
const REVIEWABLE_STATUSES: ReadonlySet<SubmissionStatus> = new Set([
  'submitted',
  'in_review',
  'changes_requested',
]);

function deriveStatus(
  resident: ReviewSlot,
  accountant: ReviewSlot
): SubmissionStatus {
  if (resident.decision === 'rejected' || accountant.decision === 'rejected') {
    return 'rejected';
  }
  if (
    resident.decision === 'changes_requested' ||
    accountant.decision === 'changes_requested'
  ) {
    return 'changes_requested';
  }
  if (resident.decision === 'approved' && accountant.decision === 'approved') {
    return 'ready_for_payment';
  }
  if (resident.decision === 'approved' || accountant.decision === 'approved') {
    return 'in_review';
  }
  return 'submitted';
}

function resolveReviewComment(input: ReviewInput): string {
  const normalized = input.comment?.trim() ?? '';
  if (input.decision !== 'approved' && !normalized) {
    throw new ValidationError(`A comment is required when decision is "${input.decision}".`);
  }
  return normalized;
}

export class ContractorSubmission {
  public readonly id: string;
  public readonly projectId: string;
  public readonly contractorId: string;
  public readonly type: SubmissionType;
  public readonly title: string;
  public readonly amount: number;
  public readonly documentId: string;
  public readonly status: SubmissionStatus;
  public readonly residentReview: ReviewSlot;
  public readonly accountantReview: ReviewSlot;
  public readonly feedbackHistory: readonly SubmissionFeedbackEntry[];
  public readonly paidBy?: string;
  public readonly paidAt?: Date;
  public readonly paymentReceiptDocumentId?: string;

  private static readonly accessPolicy = new AccessPolicy();

  private constructor(state: ContractorSubmissionState) {
    this.id = assertNonEmpty(state.id, 'Submission id');
    this.projectId = assertNonEmpty(state.projectId, 'Project id');
    this.contractorId = assertNonEmpty(state.contractorId, 'Contractor id');
    this.type = state.type;
    this.title = assertNonEmpty(state.title, 'Submission title');
    this.amount = assertPositiveNumber(state.amount, 'Submission amount');
    this.documentId = assertNonEmpty(state.documentId, 'Document id');
    this.status = state.status;
    this.residentReview = Object.freeze({ ...state.residentReview });
    this.accountantReview = Object.freeze({ ...state.accountantReview });
    this.feedbackHistory = Object.freeze(state.feedbackHistory.map((entry) => Object.freeze({ ...entry })));
    this.paidBy = state.paidBy;
    this.paidAt = state.paidAt ? new Date(state.paidAt.getTime()) : undefined;
    this.paymentReceiptDocumentId = state.paymentReceiptDocumentId;
    Object.freeze(this);
  }

  public static create(props: CreateContractorSubmissionProps): ContractorSubmission {
    return new ContractorSubmission({
      ...props,
      status: 'submitted',
      residentReview: PENDING_REVIEW,
      accountantReview: PENDING_REVIEW,
      feedbackHistory: [],
    });
  }

  public static rehydrate(props: RehydrateContractorSubmissionProps): ContractorSubmission {
    if (props.status === 'paid') {
      assertNonEmpty(props.paymentReceiptDocumentId ?? '', 'Payment receipt document id');
      assertNonEmpty(props.paidBy ?? '', 'Payer id');
      if (!props.paidAt) {
        throw new ValidationError('Payment date is required for paid submissions.');
      }
    }
    return new ContractorSubmission(props);
  }

  public recordResidentReview(actor: ActorContext, input: ReviewInput): ContractorSubmission {
    this.assertReviewerRole(actor, 'resident_architect');
    return this.applyReview('residentReview', actor, input);
  }

  public recordAccountantReview(actor: ActorContext, input: ReviewInput): ContractorSubmission {
    this.assertReviewerRole(actor, 'accountant');
    return this.applyReview('accountantReview', actor, input);
  }

  public resubmit(
    actor: ActorContext,
    updatedDocumentId: string,
    note: string,
    resubmittedAt: Date = new Date()
  ): ContractorSubmission {
    this.assertOwnerContractor(actor);
    if (this.status !== 'changes_requested') {
      throw new InvalidStateTransitionError(
        `Cannot resubmit a submission while status is "${this.status}".`
      );
    }

    const cleanNote = assertNonEmpty(note, 'Resubmission note');
    const cleanDocumentId = assertNonEmpty(updatedDocumentId, 'Updated document id');
    return new ContractorSubmission({
      ...this.snapshot(),
      documentId: cleanDocumentId,
      status: 'submitted',
      residentReview: PENDING_REVIEW,
      accountantReview: PENDING_REVIEW,
      feedbackHistory: [
        ...this.feedbackHistory,
        {
          actorId: actor.id,
          actorRole: actor.role,
          action: 'resubmitted',
          comment: cleanNote,
          createdAt: new Date(resubmittedAt.getTime()),
        },
      ],
    });
  }

  public markAsPaid(
    actor: ActorContext,
    paymentReceiptDocumentId: string,
    paidAt: Date = new Date()
  ): ContractorSubmission {
    ContractorSubmission.accessPolicy.assertAllowed(
      actor,
      'pay_contractor_submission',
      this.projectId
    );
    if (this.status !== 'ready_for_payment') {
      throw new InvalidStateTransitionError(
        `Cannot pay a submission while status is "${this.status}".`
      );
    }

    const cleanReceiptId = assertNonEmpty(paymentReceiptDocumentId, 'Payment receipt document id');
    return new ContractorSubmission({
      ...this.snapshot(),
      status: 'paid',
      paidBy: actor.id,
      paidAt: new Date(paidAt.getTime()),
      paymentReceiptDocumentId: cleanReceiptId,
    });
  }

  private applyReview(
    slot: 'residentReview' | 'accountantReview',
    actor: ActorContext,
    input: ReviewInput
  ): ContractorSubmission {
    if (!REVIEWABLE_STATUSES.has(this.status)) {
      throw new InvalidStateTransitionError(
        `Cannot review a submission while status is "${this.status}".`
      );
    }

    const comment = resolveReviewComment(input);
    const reviewedAt = new Date((input.reviewedAt ?? new Date()).getTime());
    const nextSlot: ReviewSlot = {
      decision: input.decision,
      reviewerId: actor.id,
      comment: comment || undefined,
      reviewedAt,
    };

    const nextResident = slot === 'residentReview' ? nextSlot : this.residentReview;
    const nextAccountant = slot === 'accountantReview' ? nextSlot : this.accountantReview;

    return new ContractorSubmission({
      ...this.snapshot(),
      residentReview: nextResident,
      accountantReview: nextAccountant,
      status: deriveStatus(nextResident, nextAccountant),
      feedbackHistory: [
        ...this.feedbackHistory,
        {
          actorId: actor.id,
          actorRole: actor.role,
          action: input.decision,
          comment,
          createdAt: reviewedAt,
        },
      ],
    });
  }

  private assertReviewerRole(actor: ActorContext, expectedRole: 'resident_architect' | 'accountant'): void {
    const isAllowedRole = actor.hasRole('admin') || actor.hasRole(expectedRole);
    if (!isAllowedRole) {
      throw new UnauthorizedActionError(`Role "${actor.role}" cannot perform ${expectedRole} review.`);
    }
    ContractorSubmission.accessPolicy.assertAllowed(
      actor,
      'review_contractor_submission',
      this.projectId
    );
  }

  private assertOwnerContractor(actor: ActorContext): void {
    const isOwner = actor.hasRole('contractor') && actor.id === this.contractorId;
    if (!isOwner && !actor.hasRole('admin')) {
      throw new UnauthorizedActionError('Only the owning contractor can resubmit this document.');
    }
    ContractorSubmission.accessPolicy.assertAllowed(
      actor,
      'submit_contractor_document',
      this.projectId
    );
  }

  private snapshot(): ContractorSubmissionState {
    return {
      id: this.id,
      projectId: this.projectId,
      contractorId: this.contractorId,
      type: this.type,
      title: this.title,
      amount: this.amount,
      documentId: this.documentId,
      status: this.status,
      residentReview: this.residentReview,
      accountantReview: this.accountantReview,
      feedbackHistory: this.feedbackHistory,
      paidBy: this.paidBy,
      paidAt: this.paidAt,
      paymentReceiptDocumentId: this.paymentReceiptDocumentId,
    };
  }
}
