import { describe, expect, it } from 'vitest';
import { ActorContext, DriveDocument, SiteReport } from '@1515/domain';
import {
  ClientPortalService,
  type ProjectRepository,
  type ProjectSummary,
  type SiteReportRepository,
} from '@1515/database';
import { ClientPortalController } from '../src/server/ClientPortalController';

const ownedProject: ProjectSummary = {
  id: 'proj-1',
  code: '1515-01',
  name: 'Casa Bruné',
  slug: 'casa-brune',
  clientId: 'client-1',
  status: 'construction',
};

const foreignProject: ProjectSummary = {
  id: 'proj-2',
  code: '1515-02',
  name: 'Essen',
  slug: 'essen',
  clientId: 'client-2',
  status: 'design',
};

const media = new DriveDocument({
  id: 'doc-1',
  projectId: 'proj-1',
  driveFileId: 'drive-1',
  category: 'site_report_media',
  title: 'Avance cubierta',
  summary: 'Impermeabilización terminada',
  mimeType: 'image/webp',
  sizeBytes: 1_500_000,
  webViewLink: 'https://drive.google.com/file/d/drive-1/view',
  thumbnailUrl: 'https://lh3.googleusercontent.com/t-1',
  uploadedBy: 'res-1',
});

const publishedReport = new SiteReport({
  id: 'rep-1',
  projectId: 'proj-1',
  reportNumber: 1,
  title: 'Reporte semanal #1',
  summary: 'Avance general de cimentación.',
  progressPercent: 25,
  reportDate: new Date('2026-12-10T00:00:00.000Z'),
  published: true,
  createdBy: 'res-1',
  attachments: [media],
});

const draftReport = new SiteReport({
  id: 'rep-2',
  projectId: 'proj-1',
  reportNumber: 2,
  title: 'Borrador interno',
  summary: 'No visible para clientes.',
  progressPercent: 40,
  reportDate: new Date('2026-12-18T00:00:00.000Z'),
  published: false,
  createdBy: 'res-1',
});

class StubProjectRepo implements ProjectRepository {
  private readonly items = [ownedProject, foreignProject];
  async findByClientId(clientId: string): Promise<readonly ProjectSummary[]> {
    return this.items.filter((item) => item.clientId === clientId);
  }
  async findAll(): Promise<readonly ProjectSummary[]> {
    return this.items;
  }
  async findByIds(ids: readonly string[]): Promise<readonly ProjectSummary[]> {
    return this.items.filter((item) => ids.includes(item.id));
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

const controller = new ClientPortalController(
  new ClientPortalService(new StubProjectRepo(), new StubReportRepo())
);
const client = new ActorContext({
  id: 'client-1',
  role: 'client',
  ownedProjectIds: ['proj-1'],
});
const contractor = new ActorContext({
  id: 'contractor-1',
  role: 'contractor',
  assignedProjectIds: ['proj-1'],
});

describe('ClientPortalController', () => {
  it('loads dashboard projects or returns unauthenticated/forbidden states', async () => {
    expect((await controller.loadDashboard(undefined)).kind).toBe('unauthenticated');
    expect((await controller.loadDashboard(contractor)).kind).toBe('forbidden');

    const ok = await controller.loadDashboard(client);
    expect(ok.kind).toBe('ok');
    if (ok.kind === 'ok') {
      expect(ok.projects.map((item) => item.id)).toEqual(['proj-1']);
    }
  });

  it('loads only published reports for client and forbids foreign projects', async () => {
    const forbidden = await controller.loadProjectReports(client, 'proj-2');
    expect(forbidden.kind).toBe('forbidden');

    const ok = await controller.loadProjectReports(client, 'proj-1');
    expect(ok.kind).toBe('ok');
    if (ok.kind === 'ok') {
      expect(ok.project.name).toBe('Casa Bruné');
      expect(ok.reports.map((item) => item.id)).toEqual(['rep-1']);
      expect(ok.reports[0]?.attachmentCount).toBe(1);
    }
  });

  it('projects report attachments with proxied thumbnail URLs and enforces draft/not_found rules', async () => {
    const missing = await controller.loadReportDetail(client, 'proj-1', 'rep-missing');
    expect(missing.kind).toBe('not_found');

    const draft = await controller.loadReportDetail(client, 'proj-1', 'rep-2');
    expect(draft.kind).toBe('forbidden');

    const ok = await controller.loadReportDetail(client, 'proj-1', 'rep-1');
    expect(ok.kind).toBe('ok');
    if (ok.kind === 'ok') {
      const attachment = ok.report.attachments[0];
      expect(attachment?.thumbnailProxyUrl).toBe(
        '/api/drive/thumbnail/doc-1?projectId=proj-1&reportId=rep-1'
      );
      expect(attachment?.webViewLink).toBe('https://drive.google.com/file/d/drive-1/view');
      expect(attachment?.summary).toBe('Impermeabilización terminada');
    }
  });
});
