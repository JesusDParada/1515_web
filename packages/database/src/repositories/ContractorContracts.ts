import type {
  ActorContext,
  ContractorSubmission,
  DriveDocument,
  DriveFolderCategory,
  SubmissionType,
} from '@1515/domain';

export interface CreateDriveDocumentInput {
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

export interface DriveDocumentRepository {
  findById(documentId: string): Promise<DriveDocument | undefined>;
  create(input: CreateDriveDocumentInput): Promise<DriveDocument>;
}

export interface ContractorSubmissionRepository {
  listByProject(projectId: string): Promise<readonly ContractorSubmission[]>;
  findById(projectId: string, submissionId: string): Promise<ContractorSubmission | undefined>;
  findByIdGlobal(submissionId: string): Promise<ContractorSubmission | undefined>;
  create(submission: ContractorSubmission): Promise<ContractorSubmission>;
  resubmit(
    submission: ContractorSubmission,
    actor: ActorContext,
    note: string,
    resubmittedAt: Date
  ): Promise<ContractorSubmission>;
}

export interface CreateSubmissionCommand {
  readonly id: string;
  readonly projectId: string;
  readonly type: SubmissionType;
  readonly title: string;
  readonly amount: number;
  readonly documentId: string;
}

export interface ResubmitSubmissionCommand {
  readonly submissionId: string;
  readonly updatedDocumentId: string;
  readonly note: string;
}

export interface SubmissionWithDocuments {
  readonly submission: ContractorSubmission;
  readonly document?: DriveDocument;
  readonly paymentReceiptDocument?: DriveDocument;
}
