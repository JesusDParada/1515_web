import {
  AccessPolicy,
  ContractorSubmission,
  UnauthorizedActionError,
  type ActorContext,
} from '@1515/domain';
import { ResourceNotFoundError } from '../errors/ResourceNotFoundError';
import type {
  ContractorSubmissionRepository,
  CreateSubmissionCommand,
  DriveDocumentRepository,
  ResubmitSubmissionCommand,
  SubmissionWithDocuments,
} from '../repositories/ContractorContracts';
import type { ProjectRepository, ProjectSummary } from '../repositories/Contracts';

function sortProjectsByName(projects: readonly ProjectSummary[]): readonly ProjectSummary[] {
  return [...projects].sort((left, right) => left.name.localeCompare(right.name, 'es'));
}

function canInspectSubmission(actor: ActorContext, submission: ContractorSubmission): boolean {
  if (actor.hasRole('admin') || actor.hasRole('accountant') || actor.hasRole('resident_architect')) {
    return true;
  }
  return submission.contractorId === actor.id;
}

export class ContractorPortalService {
  private readonly accessPolicy = new AccessPolicy();

  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly submissionRepository: ContractorSubmissionRepository,
    private readonly driveDocumentRepository: DriveDocumentRepository
  ) {}

  public async listAssignedProjects(actor: ActorContext): Promise<readonly ProjectSummary[]> {
    if (actor.hasRole('admin')) {
      return sortProjectsByName(await this.projectRepository.findAll());
    }
    if (actor.hasRole('contractor')) {
      return sortProjectsByName(
        await this.projectRepository.findByIds(actor.getAssignedProjectIds())
      );
    }
    throw new UnauthorizedActionError(
      `Role "${actor.role}" is not allowed to list contractor portal projects.`
    );
  }

  public async listProjectSubmissions(
    actor: ActorContext,
    projectId: string
  ): Promise<readonly ContractorSubmission[]> {
    this.accessPolicy.assertAllowed(actor, 'view_contractor_submission', projectId);
    const submissions = await this.submissionRepository.listByProject(projectId);
    return submissions.filter((submission) => canInspectSubmission(actor, submission));
  }

  public async getSubmissionDetail(
    actor: ActorContext,
    projectId: string,
    submissionId: string
  ): Promise<SubmissionWithDocuments> {
    this.accessPolicy.assertAllowed(actor, 'view_contractor_submission', projectId);
    const submission = await this.submissionRepository.findById(projectId, submissionId);
    if (!submission) {
      throw new ResourceNotFoundError(`Submission "${submissionId}" was not found.`);
    }
    if (!canInspectSubmission(actor, submission)) {
      throw new UnauthorizedActionError(`Submission "${submissionId}" belongs to another contractor.`);
    }

    const [document, paymentReceiptDocument] = await Promise.all([
      this.driveDocumentRepository.findById(submission.documentId),
      submission.paymentReceiptDocumentId
        ? this.driveDocumentRepository.findById(submission.paymentReceiptDocumentId)
        : Promise.resolve(undefined),
    ]);
    return { submission, document, paymentReceiptDocument };
  }

  public async submitDocument(
    actor: ActorContext,
    command: CreateSubmissionCommand
  ): Promise<ContractorSubmission> {
    this.accessPolicy.assertAllowed(actor, 'submit_contractor_document', command.projectId);
    const submission = ContractorSubmission.create({
      id: command.id,
      projectId: command.projectId,
      contractorId: actor.id,
      type: command.type,
      title: command.title,
      amount: command.amount,
      documentId: command.documentId,
    });
    return this.submissionRepository.create(submission);
  }

  public async resubmitDocument(
    actor: ActorContext,
    command: ResubmitSubmissionCommand
  ): Promise<ContractorSubmission> {
    const existing = await this.submissionRepository.findByIdGlobal(command.submissionId);
    if (!existing) {
      throw new ResourceNotFoundError(`Submission "${command.submissionId}" was not found.`);
    }
    const resubmittedAt = new Date();
    const updated = existing.resubmit(actor, command.updatedDocumentId, command.note, resubmittedAt);
    return this.submissionRepository.resubmit(updated, actor, command.note.trim(), resubmittedAt);
  }
}
