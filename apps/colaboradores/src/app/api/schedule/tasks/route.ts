import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';
import type { CreateScheduleTaskPayload } from '@/server/CollaboratorApiController';

export async function POST(request: Request): Promise<Response> {
  let payload: CreateScheduleTaskPayload;
  try {
    payload = (await request.json()) as CreateScheduleTaskPayload;
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  return runtime.apiController.handleCreateScheduleTask(session?.actor, payload);
}
