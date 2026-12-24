import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';
import type { PayPayload } from '@/server/CollaboratorApiController';

interface RouteContext {
  readonly params: Promise<{ readonly submissionId: string }>;
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  let payload: PayPayload;
  try {
    payload = (await request.json()) as PayPayload;
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }
  const { submissionId } = await context.params;
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  return runtime.apiController.handlePay(session?.actor, submissionId, payload);
}
