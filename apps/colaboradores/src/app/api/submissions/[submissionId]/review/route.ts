import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';
import type { ReviewPayload } from '@/server/CollaboratorApiController';

interface RouteContext {
  readonly params: Promise<{ readonly submissionId: string }>;
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  let payload: ReviewPayload;
  try {
    payload = (await request.json()) as ReviewPayload;
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }
  const { submissionId } = await context.params;
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  return runtime.apiController.handleReview(session?.actor, submissionId, payload);
}
