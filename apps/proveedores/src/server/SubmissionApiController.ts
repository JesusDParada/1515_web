import {
  InvalidStateTransitionError,
  UnauthorizedActionError,
  ValidationError,
  type ActorContext,
  type DriveFolderCategory,
  type SubmissionType,
} from '@1515/domain';
import {
  ResourceNotFoundError,
  type ContractorPortalService,
  type DriveDocumentRepository,
} from '@1515/database';

export interface CreateSubmissionPayload {
  readonly projectId?: string;
  readonly type?: string;
  readonly title?: string;
  readonly amount?: number | string;
  readonly driveUrl?: string;
  readonly documentTitle?: string;
}

export interface ResubmitSubmissionPayload {
  readonly driveUrl?: string;
  readonly note?: string;
  readonly documentTitle?: string;
  readonly projectId?: string;
}

function jsonResponse(status: number, body: object): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function mapDomainError(error: unknown): Response {
  if (error instanceof ValidationError) {
    return jsonResponse(400, { error: error.message });
  }
  if (error instanceof UnauthorizedActionError) {
    return jsonResponse(403, { error: 'No tienes permisos para realizar esta acción.' });
  }
  if (error instanceof ResourceNotFoundError) {
    return jsonResponse(404, { error: 'Radicación no encontrada.' });
  }
  if (error instanceof InvalidStateTransitionError) {
    return jsonResponse(409, { error: error.message });
  }
  return jsonResponse(500, { error: 'Error interno al procesar la radicación.' });
}

function resolveDriveFileId(driveUrl: string): string {
  const fileMatch = driveUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) {
    return fileMatch[1];
  }
  return `link-${crypto.randomUUID()}`;
}

function validateSubmissionType(rawType: string | undefined): SubmissionType {
  if (rawType === 'quote' || rawType === 'invoice') {
    return rawType;
  }
  throw new ValidationError('El tipo de radicación debe ser quote o invoice.');
}

function categoryFor(type: SubmissionType): DriveFolderCategory {
  return type === 'quote' ? 'contractor_quote' : 'contractor_invoice';
}

function assertHttpsUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError('Debes ingresar un enlace HTTPS válido de Google Drive.');
  }
  if (parsed.protocol !== 'https:') {
    throw new ValidationError('El enlace del documento debe usar HTTPS.');
  }
  return trimmed;
}

export class SubmissionApiController {
  constructor(
    private readonly portalService: ContractorPortalService,
    private readonly driveDocumentRepository: DriveDocumentRepository
  ) {}

  public async handleCreate(
    actor: ActorContext | undefined,
    payload: CreateSubmissionPayload
  ): Promise<Response> {
    if (!actor) {
      return jsonResponse(401, { error: 'Sesión requerida.' });
    }

    try {
      const projectId = payload.projectId?.trim() ?? '';
      const title = payload.title?.trim() ?? '';
      const type = validateSubmissionType(payload.type);
      const amount = Number(payload.amount);
      const driveUrl = assertHttpsUrl(payload.driveUrl ?? '');

      if (!projectId || !title || !Number.isFinite(amount) || amount <= 0) {
        throw new ValidationError('Proyecto, título y monto mayor a cero son obligatorios.');
      }

      if (!actor.hasRole('admin') && (!actor.hasRole('contractor') || !actor.isAssignedToProject(projectId))) {
        throw new UnauthorizedActionError('No estás asignado a esta obra.');
      }

      const document = await this.driveDocumentRepository.create({
        id: crypto.randomUUID(),
        projectId,
        driveFileId: resolveDriveFileId(driveUrl),
        category: categoryFor(type),
        title: payload.documentTitle?.trim() || title,
        mimeType: 'application/pdf',
        sizeBytes: 1,
        webViewLink: driveUrl,
        uploadedBy: actor.id,
      });

      const submission = await this.portalService.submitDocument(actor, {
        id: crypto.randomUUID(),
        projectId,
        type,
        title,
        amount,
        documentId: document.id,
      });

      return jsonResponse(201, {
        id: submission.id,
        projectId: submission.projectId,
        type: submission.type,
        title: submission.title,
        amount: submission.amount,
        status: submission.status,
      });
    } catch (error) {
      return mapDomainError(error);
    }
  }

  public async handleResubmit(
    actor: ActorContext | undefined,
    submissionId: string,
    payload: ResubmitSubmissionPayload
  ): Promise<Response> {
    if (!actor) {
      return jsonResponse(401, { error: 'Sesión requerida.' });
    }

    try {
      const cleanId = submissionId.trim();
      const note = payload.note?.trim() ?? '';
      const driveUrl = assertHttpsUrl(payload.driveUrl ?? '');
      if (!cleanId || !note) {
        throw new ValidationError('La nota de respuesta y el enlace HTTPS son obligatorios.');
      }

      const existing = await this.resolveAuthorizedSubmission(actor, cleanId, payload.projectId);
      if (existing.status !== 'changes_requested') {
        throw new InvalidStateTransitionError(
          `Cannot resubmit a submission while status is "${existing.status}".`
        );
      }
      const updatedDoc = await this.driveDocumentRepository.create({
        id: crypto.randomUUID(),
        projectId: existing.projectId,
        driveFileId: resolveDriveFileId(driveUrl),
        category: categoryFor(existing.type),
        title: payload.documentTitle?.trim() || 'Soporte actualizado',
        mimeType: 'application/pdf',
        sizeBytes: 1,
        webViewLink: driveUrl,
        uploadedBy: actor.id,
      });

      const resubmitted = await this.portalService.resubmitDocument(actor, {
        submissionId: cleanId,
        updatedDocumentId: updatedDoc.id,
        note,
      });

      return jsonResponse(200, {
        id: resubmitted.id,
        status: resubmitted.status,
      });
    } catch (error) {
      return mapDomainError(error);
    }
  }

  private async resolveAuthorizedSubmission(
    actor: ActorContext,
    submissionId: string,
    hintProjectId?: string
  ) {
    const projectIds = hintProjectId?.trim()
      ? [hintProjectId.trim()]
      : actor.getAssignedProjectIds();

    for (const projectId of projectIds) {
      try {
        const detail = await this.portalService.getSubmissionDetail(actor, projectId, submissionId);
        return detail.submission;
      } catch (error) {
        if (error instanceof ResourceNotFoundError) {
          continue;
        }
        throw error;
      }
    }

    throw new ResourceNotFoundError(`Submission "${submissionId}" was not found.`);
  }
}
