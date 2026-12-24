import { createContractorRuntime } from '@/server/ContractorRuntime';
import type { CreateSubmissionPayload } from '@/server/SubmissionApiController';

export async function POST(request: Request): Promise<Response> {
  let payload: CreateSubmissionPayload;
  try {
    payload = (await request.json()) as CreateSubmissionPayload;
  } catch {
    return Response.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const runtime = await createContractorRuntime();
  const session = await runtime.getSessionIdentity();
  return runtime.submissionApiController.handleCreate(session?.actor, payload);
}
