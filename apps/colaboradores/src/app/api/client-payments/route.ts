import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';
import type { RecordClientPaymentPayload } from '@/server/CollaboratorApiController';

export async function POST(request: Request): Promise<Response> {
  let payload: RecordClientPaymentPayload;
  try {
    payload = (await request.json()) as RecordClientPaymentPayload;
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  return runtime.apiController.handleRecordClientPayment(session?.actor, payload);
}
