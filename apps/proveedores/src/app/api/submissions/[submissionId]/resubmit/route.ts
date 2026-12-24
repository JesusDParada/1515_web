import { createContractorRuntime } from '@/server/ContractorRuntime';
import type { ResubmitSubmissionPayload } from '@/server/SubmissionApiController';

interface RouteContext {
  readonly params: Promise<{ readonly submissionId: string }>;
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  let payload: ResubmitSubmissionPayload;
  try {
    payload = (await request.json()) as ResubmitSubmissionPayload;
  } catch {
    return Response.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const { submissionId } = await context.params;
  const runtime = await createContractorRuntime();
  const session = await runtime.getSessionIdentity();
  return runtime.submissionApiController.handleResubmit(session?.actor, submissionId, payload);
}
