import { UnauthorizedActionError, ValidationError } from '@1515/domain';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

interface MeetingPayload {
  readonly projectId?: string;
  readonly title?: string;
  readonly meetingDate?: string;
  readonly attendees?: string;
  readonly notes?: string;
}

export async function POST(request: Request): Promise<Response> {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) {
    return Response.json({ error: 'Sesión requerida.' }, { status: 401 });
  }
  let payload: MeetingPayload;
  try {
    payload = (await request.json()) as MeetingPayload;
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  try {
    const projectId = payload.projectId?.trim() ?? '';
    const title = payload.title?.trim() ?? '';
    const meetingDate = new Date(payload.meetingDate ?? '');
    if (!projectId || !title || Number.isNaN(meetingDate.getTime())) {
      throw new ValidationError('Proyecto, título y fecha de reunión son obligatorios.');
    }
    const attendees = (payload.attendees ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const created = await runtime.operationsService.createMeeting(session.actor, {
      id: crypto.randomUUID(),
      projectId,
      title,
      meetingDateIso: meetingDate.toISOString(),
      attendees,
      notes: payload.notes?.trim() || undefined,
      createdBy: session.actor.id,
    });
    return Response.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
    if (error instanceof UnauthorizedActionError) {
      return Response.json({ error: 'No tienes permisos para agendar reuniones.' }, { status: 403 });
    }
    return Response.json({ error: 'Error al registrar la reunión.' }, { status: 500 });
  }
}
