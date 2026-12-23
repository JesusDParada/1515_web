import { describe, expect, it, vi } from 'vitest';
import { ActorContext, DriveDocument, SiteReport } from '@1515/domain';
import {
  ClientPortalService,
  type ProjectRepository,
  type ProjectSummary,
  type SiteReportRepository,
} from '@1515/database';
import { DriveApiError, type ThumbnailDownload } from '@1515/drive';
import {
  ThumbnailProxyController,
  type ThumbnailFetcher,
} from '../src/server/ThumbnailProxyController';

const project: ProjectSummary = {
  id: 'proj-1',
  code: '1515-01',
  name: 'Casa Bruné',
  slug: 'casa-brune',
  clientId: 'client-1',
  status: 'construction',
};

const attachedDoc = new DriveDocument({
  id: 'doc-1',
  projectId: 'proj-1',
  driveFileId: 'drive-file-1',
  category: 'site_report_media',
  title: 'Avance fachada',
  summary: 'Vista frontal',
  mimeType: 'image/jpeg',
  sizeBytes: 2048,
  webViewLink: 'https://drive.google.com/file/d/drive-file-1/view',
  thumbnailUrl: 'https://lh3.googleusercontent.com/t-1',
  uploadedBy: 'res-1',
});

const publishedReport = new SiteReport({
  id: 'rep-pub',
  projectId: 'proj-1',
  reportNumber: 2,
  title: 'Reporte publicado',
  summary: 'Avance de estructura.',
  progressPercent: 45,
  reportDate: new Date('2026-12-15T00:00:00.000Z'),
  published: true,
  createdBy: 'res-1',
  attachments: [attachedDoc],
});

const draftReport = new SiteReport({
  id: 'rep-draft',
  projectId: 'proj-1',
  reportNumber: 3,
  title: 'Reporte borrador',
  summary: 'Pendiente de revisión.',
  progressPercent: 60,
  reportDate: new Date('2026-12-18T00:00:00.000Z'),
  published: false,
  createdBy: 'res-1',
  attachments: [attachedDoc],
});

class StubProjectRepo implements ProjectRepository {
  async findByClientId(): Promise<readonly ProjectSummary[]> {
    return [project];
  }
  async findAll(): Promise<readonly ProjectSummary[]> {
    return [project];
  }
  async findByIds(): Promise<readonly ProjectSummary[]> {
    return [project];
  }
}

class StubReportRepo implements SiteReportRepository {
  private readonly items = [publishedReport, draftReport];
  async listByProject(projectId: string): Promise<readonly SiteReport[]> {
    return this.items.filter((item) => item.projectId === projectId);
  }
  async findById(projectId: string, reportId: string): Promise<SiteReport | undefined> {
    return this.items.find((item) => item.projectId === projectId && item.id === reportId);
  }
}

const ownerClient = new ActorContext({
  id: 'client-1',
  role: 'client',
  ownedProjectIds: ['proj-1'],
});
const otherClient = new ActorContext({
  id: 'client-2',
  role: 'client',
  ownedProjectIds: ['proj-2'],
});

function createController(fetcher?: ThumbnailFetcher): {
  controller: ThumbnailProxyController;
  fetchThumbnail: ReturnType<typeof vi.fn<ThumbnailFetcher['fetchThumbnail']>>;
} {
  const fetchThumbnail = vi.fn<ThumbnailFetcher['fetchThumbnail']>(
    fetcher
      ? (id) => fetcher.fetchThumbnail(id)
      : async (): Promise<ThumbnailDownload> => ({
          bytes: new Uint8Array([1, 2, 3]),
          contentType: 'image/png',
        })
  );
  const service = new ClientPortalService(new StubProjectRepo(), new StubReportRepo());
  return {
    controller: new ThumbnailProxyController(service, { fetchThumbnail }),
    fetchThumbnail,
  };
}

describe('ThumbnailProxyController', () => {
  it('returns 401 when unauthenticated', async () => {
    const { controller, fetchThumbnail } = createController();
    const response = await controller.handle(undefined, {
      documentId: 'doc-1',
      projectId: 'proj-1',
      reportId: 'rep-pub',
    });

    expect(response.status).toBe(401);
    expect(fetchThumbnail).not.toHaveBeenCalled();
  });

  it('returns 400 when projectId or reportId is missing', async () => {
    const { controller } = createController();
    const response = await controller.handle(ownerClient, {
      documentId: 'doc-1',
      projectId: '',
      reportId: 'rep-pub',
    });
    expect(response.status).toBe(400);
  });

  it('returns 403 for foreign project or draft report without calling Drive', async () => {
    const { controller, fetchThumbnail } = createController();
    const foreignRes = await controller.handle(otherClient, {
      documentId: 'doc-1',
      projectId: 'proj-1',
      reportId: 'rep-pub',
    });
    const draftRes = await controller.handle(ownerClient, {
      documentId: 'doc-1',
      projectId: 'proj-1',
      reportId: 'rep-draft',
    });

    expect(foreignRes.status).toBe(403);
    expect(draftRes.status).toBe(403);
    expect(fetchThumbnail).not.toHaveBeenCalled();
  });

  it('returns 404 when report or document does not exist in report', async () => {
    const { controller, fetchThumbnail } = createController();
    const missingReport = await controller.handle(ownerClient, {
      documentId: 'doc-1',
      projectId: 'proj-1',
      reportId: 'rep-missing',
    });
    const missingDoc = await controller.handle(ownerClient, {
      documentId: 'doc-other',
      projectId: 'proj-1',
      reportId: 'rep-pub',
    });

    expect(missingReport.status).toBe(404);
    expect(missingDoc.status).toBe(404);
    expect(fetchThumbnail).not.toHaveBeenCalled();
  });

  it('streams binary thumbnail with private cache headers for authorized client', async () => {
    const { controller, fetchThumbnail } = createController();
    const response = await controller.handle(ownerClient, {
      documentId: 'doc-1',
      projectId: 'proj-1',
      reportId: 'rep-pub',
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    expect(response.headers.get('Cache-Control')).toBe('private, max-age=300');
    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual([1, 2, 3]);
    expect(fetchThumbnail).toHaveBeenCalledWith('drive-file-1');
  });

  it('propagates DriveApiError status cleanly (404 or 502)', async () => {
    const missingThumb = createController({
      fetchThumbnail: async () => {
        throw new DriveApiError('No thumbnail', 404);
      },
    });
    const upstreamFail = createController({
      fetchThumbnail: async () => {
        throw new DriveApiError('Upstream failure', 500);
      },
    });

    const res404 = await missingThumb.controller.handle(ownerClient, {
      documentId: 'doc-1',
      projectId: 'proj-1',
      reportId: 'rep-pub',
    });
    const res502 = await upstreamFail.controller.handle(ownerClient, {
      documentId: 'doc-1',
      projectId: 'proj-1',
      reportId: 'rep-pub',
    });

    expect(res404.status).toBe(404);
    expect(res502.status).toBe(502);
  });
});
