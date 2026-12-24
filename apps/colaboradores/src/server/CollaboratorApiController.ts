import {
  InvalidStateTransitionError,
  UnauthorizedActionError,
  ValidationError,
  type ActiveReviewDecision,
  type ActorContext,
  type SchedulePhase,
} from '@1515/domain';
import {
  ResourceNotFoundError,
  type DriveDocumentRepository,
  type FinanceAndLegalService,
  type LegalDocumentType,
  type ScheduleGanttService,
  type SubmissionWorkflowService,
} from '@1515/database';

export interface ReviewPayload {
  readonly decision?: string;
  readonly comment?: string;
}

export interface PayPayload {
  readonly receiptUrl?: string;
  readonly title?: string;
}

export interface CreateScheduleTaskPayload {
  readonly projectId?: string;
  readonly phase?: string;
  readonly title?: string;
  readonly assigneeId?: string;
  readonly plannedStart?: string;
  readonly plannedEnd?: string;
  readonly actualStart?: string;
  readonly actualEnd?: string;
  readonly progressPercent?: number | string;
  readonly dependsOnTaskId?: string;
}

export interface RecordClientPaymentPayload {
  readonly projectId?: string;
  readonly receivableId?: string;
  readonly amount?: number | string;
  readonly paymentDate?: string;
  readonly receiptUrl?: string;
}

export interface RegisterLegalDocumentPayload {
  readonly projectId?: string;
  readonly projectName?: string;
  readonly clientId?: string;
  readonly clientName?: string;
  readonly docType?: string;
  readonly title?: string;
  readonly summary?: string;
  readonly driveUrl?: string;
}

export interface CollaboratorApiDependencies {
  readonly workflowService: SubmissionWorkflowService;
  readonly scheduleService: ScheduleGanttService;
  readonly financeLegalService: FinanceAndLegalService;
  readonly driveDocumentRepository: DriveDocumentRepository;
}

function json(status: number, body: object): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function mapError(error: unknown): Response {
  if (error instanceof ValidationError) {
    return json(400, { error: error.message });
  }
  if (error instanceof UnauthorizedActionError) {
    return json(403, { error: 'No tienes permisos para realizar esta acción.' });
  }
  if (error instanceof ResourceNotFoundError) {
    return json(404, { error: 'Registro no encontrado.' });
  }
  if (error instanceof InvalidStateTransitionError) {
    return json(409, { error: error.message });
  }
  return json(500, { error: 'Error interno al procesar la solicitud.' });
}

function assertHttps(rawUrl: string): string {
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

function resolveDriveFileId(driveUrl: string): string {
  const match = driveUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
  return match?.[1] ?? `link-${crypto.randomUUID()}`;
}

function parseDecision(raw: string | undefined): ActiveReviewDecision {
  if (raw === 'approved' || raw === 'changes_requested' || raw === 'rejected') {
    return raw;
  }
  throw new ValidationError('Decisión de revisión inválida.');
}

function parsePhase(raw: string | undefined): SchedulePhase {
  if (raw === 'design' || raw === 'construction') {
    return raw;
  }
  throw new ValidationError('La fase debe ser design o construction.');
}

function parseLegalType(raw: string | undefined): LegalDocumentType {
  if (raw === 'contract' || raw === 'addendum' || raw === 'minutes' || raw === 'other') {
    return raw;
  }
  throw new ValidationError('Tipo de documento legal inválido.');
}

export class CollaboratorApiController {
  constructor(private readonly deps: CollaboratorApiDependencies) {}

  public async handleReview(
    actor: ActorContext | undefined,
    submissionId: string,
    payload: ReviewPayload
  ): Promise<Response> {
    if (!actor) return json(401, { error: 'Sesión requerida.' });
    try {
      const updated = await this.deps.workflowService.recordReview(actor, {
        submissionId,
        decision: parseDecision(payload.decision),
        comment: payload.comment,
      });
      return json(200, { id: updated.id, status: updated.status });
    } catch (error) {
      return mapError(error);
    }
  }

  public async handlePay(
    actor: ActorContext | undefined,
    submissionId: string,
    payload: PayPayload
  ): Promise<Response> {
    if (!actor) return json(401, { error: 'Sesión requerida.' });
    try {
      if (!actor.hasRole('admin')) {
        throw new UnauthorizedActionError('Solo el administrador puede ejecutar pagos.');
      }
      const receiptUrl = assertHttps(payload.receiptUrl ?? '');
      const existing = (await this.deps.workflowService.listForActor(actor)).find(
        (item) => item.id === submissionId
      );
      if (!existing) {
        throw new ResourceNotFoundError(`Submission "${submissionId}" was not found.`);
      }
      if (existing.status !== 'ready_for_payment') {
        throw new InvalidStateTransitionError(
          `Cannot pay a submission while status is "${existing.status}".`
        );
      }

      const receiptDoc = await this.deps.driveDocumentRepository.create({
        id: crypto.randomUUID(),
        projectId: existing.projectId,
        driveFileId: resolveDriveFileId(receiptUrl),
        category: 'contractor_payment_receipt',
        title: payload.title?.trim() || 'Comprobante de pago',
        mimeType: 'application/pdf',
        sizeBytes: 1,
        webViewLink: receiptUrl,
        uploadedBy: actor.id,
      });

      const paid = await this.deps.workflowService.markAsPaid(actor, {
        submissionId,
        paymentReceiptDocumentId: receiptDoc.id,
      });
      return json(200, { id: paid.id, status: paid.status });
    } catch (error) {
      return mapError(error);
    }
  }

  public async handleCreateScheduleTask(
    actor: ActorContext | undefined,
    payload: CreateScheduleTaskPayload
  ): Promise<Response> {
    if (!actor) return json(401, { error: 'Sesión requerida.' });
    try {
      const plannedStart = new Date(`${payload.plannedStart ?? ''}T00:00:00.000Z`);
      const plannedEnd = new Date(`${payload.plannedEnd ?? ''}T00:00:00.000Z`);
      if (Number.isNaN(plannedStart.getTime()) || Number.isNaN(plannedEnd.getTime())) {
        throw new ValidationError('Debes indicar fechas planeadas válidas.');
      }

      const task = await this.deps.scheduleService.createTask(actor, {
        id: crypto.randomUUID(),
        projectId: payload.projectId?.trim() ?? '',
        phase: parsePhase(payload.phase),
        title: payload.title?.trim() ?? '',
        assigneeId: payload.assigneeId?.trim() ?? '',
        plannedStart,
        plannedEnd,
        actualStart: payload.actualStart ? new Date(`${payload.actualStart}T00:00:00.000Z`) : undefined,
        actualEnd: payload.actualEnd ? new Date(`${payload.actualEnd}T00:00:00.000Z`) : undefined,
        progressPercent: Number(payload.progressPercent ?? 0),
        dependsOnTaskId: payload.dependsOnTaskId?.trim() || undefined,
      });
      return json(201, { id: task.id, title: task.title });
    } catch (error) {
      return mapError(error);
    }
  }

  public async handleRecordClientPayment(
    actor: ActorContext | undefined,
    payload: RecordClientPaymentPayload
  ): Promise<Response> {
    if (!actor) return json(401, { error: 'Sesión requerida.' });
    try {
      if (!actor.hasRole('admin') && !actor.hasRole('accountant') && !actor.hasRole('lawyer')) {
        throw new UnauthorizedActionError('No autorizado para registrar pagos de clientes.');
      }
      const receiptUrl = assertHttps(payload.receiptUrl ?? '');
      const projectId = payload.projectId?.trim() ?? '';
      const receiptDoc = await this.deps.driveDocumentRepository.create({
        id: crypto.randomUUID(),
        projectId,
        driveFileId: resolveDriveFileId(receiptUrl),
        category: 'client_payment_receipt',
        title: 'Soporte pago cliente',
        mimeType: 'application/pdf',
        sizeBytes: 1,
        webViewLink: receiptUrl,
        uploadedBy: actor.id,
      });

      const payment = await this.deps.financeLegalService.recordClientPayment(actor, {
        id: crypto.randomUUID(),
        projectId,
        receivableId: payload.receivableId?.trim() ?? '',
        amount: Number(payload.amount),
        paymentDate: new Date(`${payload.paymentDate ?? ''}T00:00:00.000Z`),
        receiptDocumentId: receiptDoc.id,
      });
      return json(201, { id: payment.id, amount: payment.amount });
    } catch (error) {
      return mapError(error);
    }
  }

  public async handleRegisterLegalDocument(
    actor: ActorContext | undefined,
    payload: RegisterLegalDocumentPayload
  ): Promise<Response> {
    if (!actor) return json(401, { error: 'Sesión requerida.' });
    try {
      if (!actor.hasRole('admin') && !actor.hasRole('lawyer')) {
        throw new UnauthorizedActionError('Solo abogada o administrador pueden subir documentos legales.');
      }
      const driveUrl = assertHttps(payload.driveUrl ?? '');
      const projectId = payload.projectId?.trim() ?? '';
      const docType = parseLegalType(payload.docType);
      const title = payload.title?.trim() ?? '';
      if (!projectId || !title) {
        throw new ValidationError('Proyecto y título del documento legal son obligatorios.');
      }

      const driveDoc = await this.deps.driveDocumentRepository.create({
        id: crypto.randomUUID(),
        projectId,
        driveFileId: resolveDriveFileId(driveUrl),
        category: 'legal_document',
        title,
        mimeType: 'application/pdf',
        sizeBytes: 1,
        webViewLink: driveUrl,
        uploadedBy: actor.id,
      });

      const registered = await this.deps.financeLegalService.registerLegalDocument(actor, {
        id: crypto.randomUUID(),
        projectId,
        projectName: payload.projectName?.trim() || 'Proyecto',
        clientId: payload.clientId?.trim() || '',
        clientName: payload.clientName?.trim() || 'Cliente',
        docType,
        title,
        summary: payload.summary?.trim() || undefined,
        documentId: driveDoc.id,
        webViewLink: driveUrl,
        createdAtIso: new Date().toISOString(),
      });
      return json(201, { id: registered.id, title: registered.title });
    } catch (error) {
      return mapError(error);
    }
  }
}
