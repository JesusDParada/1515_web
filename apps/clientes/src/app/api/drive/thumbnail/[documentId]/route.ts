import { createPortalRuntime } from '@/server/PortalRuntime';

interface RouteContext {
  readonly params: Promise<{ readonly documentId: string }>;
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const { documentId } = await context.params;
  const searchParams = new URL(request.url).searchParams;
  const runtime = await createPortalRuntime();
  const session = await runtime.getSessionIdentity();

  return runtime.thumbnailController.handle(session?.actor, {
    documentId,
    projectId: searchParams.get('projectId') ?? '',
    reportId: searchParams.get('reportId') ?? '',
  });
}
