import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';
import type { RegisterLegalDocumentPayload } from '@/server/CollaboratorApiController';

export async function POST(request: Request): Promise<Response> {
  let payload: RegisterLegalDocumentPayload;
  try {
    payload = (await request.json()) as RegisterLegalDocumentPayload;
  } catch {
    return Response.json({ error: 'JSON inválido.' }, { status: 400 });
  }
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  return runtime.apiController.handleRegisterLegalDocument(session?.actor, payload);
}
