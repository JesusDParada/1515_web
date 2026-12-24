import { UnauthorizedActionError, ValidationError } from '@1515/domain';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

interface ReportPayload {
  readonly projectId?: string;
  readonly reportNumber?: number | string;
  readonly title?: string;
  readonly summary?: string;
  readonly progressPercent?: number | string;
  readonly reportDate?: string;
  readonly published?: boolean;
}

export async function POST(request: Request): Promise<Response> {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) {
    return Response.json({ error: 'Sesión requerida.' }, { status: 401 });
  }
  let payload: ReportPayload;
  try {
    payload = (await request.json()) as ReportPayload;
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  try {
    const reportDate = new Date(`${payload.reportDate ?? ''}T00:00:00.000Z`);
    if (Number.isNaN(reportDate.getTime())) {
      throw new ValidationError('Fecha del reporte inválida.');
    }
    const id = crypto.randomUUID();
    await runtime.operationsService.createSiteReport(session.actor, {
      id,
      projectId: payload.projectId?.trim() ?? '',
      reportNumber: Number(payload.reportNumber),
      title: payload.title?.trim() ?? '',
      summary: payload.summary?.trim() ?? '',
      progressPercent: Number(payload.progressPercent),
      reportDate,
      published: Boolean(payload.published),
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
    if (error instanceof UnauthorizedActionError) {
      return Response.json({ error: 'No tienes permisos para crear reportes.' }, { status: 403 });
    }
    return Response.json({ error: 'Error al guardar el reporte.' }, { status: 500 });
  }
}
