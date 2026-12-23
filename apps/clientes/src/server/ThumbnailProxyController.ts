import { UnauthorizedActionError, type ActorContext } from '@1515/domain';
import { ResourceNotFoundError, type ClientPortalService } from '@1515/database';
import { DriveApiError, type ThumbnailDownload } from '@1515/drive';

export interface ThumbnailFetcher {
  fetchThumbnail(driveFileId: string): Promise<ThumbnailDownload>;
}

export interface ThumbnailRequestParams {
  readonly documentId: string;
  readonly projectId: string;
  readonly reportId: string;
}

function jsonError(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function toSafeErrorResponse(error: unknown): Response {
  if (error instanceof UnauthorizedActionError) {
    return jsonError(403, 'Acceso denegado a este archivo.');
  }
  if (error instanceof ResourceNotFoundError) {
    return jsonError(404, 'Reporte no encontrado.');
  }
  if (error instanceof DriveApiError) {
    const status = error.statusCode === 404 ? 404 : 502;
    return jsonError(status, 'Miniatura no disponible en Google Drive.');
  }
  return jsonError(500, 'Error interno al obtener la miniatura.');
}

export class ThumbnailProxyController {
  constructor(
    private readonly portalService: ClientPortalService,
    private readonly thumbnailFetcher: ThumbnailFetcher
  ) {}

  public async handle(
    actor: ActorContext | undefined,
    params: ThumbnailRequestParams
  ): Promise<Response> {
    if (!actor) {
      return jsonError(401, 'Sesión requerida.');
    }
    if (!params.projectId.trim() || !params.reportId.trim() || !params.documentId.trim()) {
      return jsonError(400, 'Parámetros projectId, reportId y documentId son obligatorios.');
    }

    try {
      const report = await this.portalService.getReportDetail(
        actor,
        params.projectId,
        params.reportId
      );
      const attachment = report.attachments.find((item) => item.id === params.documentId);
      if (!attachment) {
        return jsonError(404, 'Documento no encontrado en el reporte.');
      }

      const download = await this.thumbnailFetcher.fetchThumbnail(attachment.driveFileId);
      return new Response(download.bytes as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': download.contentType,
          'Cache-Control': 'private, max-age=300',
        },
      });
    } catch (error) {
      return toSafeErrorResponse(error);
    }
  }
}
