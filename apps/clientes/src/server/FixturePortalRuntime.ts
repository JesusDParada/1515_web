import { ActorContext, DriveDocument, SiteReport } from '@1515/domain';
import {
  ClientPortalService,
  type ProjectRepository,
  type ProjectSummary,
  type SiteReportRepository,
} from '@1515/database';
import type { ThumbnailDownload } from '@1515/drive';
import { ClientPortalController } from './ClientPortalController';
import { ThumbnailProxyController } from './ThumbnailProxyController';

export const FIXTURE_SESSION_COOKIE = '1515_fixture_session';

interface FixtureUser {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly actor: ActorContext;
}

const FIXTURE_USERS: readonly FixtureUser[] = [
  {
    email: 'cliente.brune@1515arquitectura.com',
    password: 'DemoCliente2026!',
    displayName: 'María Camila Restrepo',
    actor: new ActorContext({
      id: 'fixture-client-1',
      role: 'client',
      ownedProjectIds: ['proj-brune', 'proj-quo'],
    }),
  },
  {
    email: 'cliente.essen@1515arquitectura.com',
    password: 'DemoEssen2026!',
    displayName: 'Santiago Gómez',
    actor: new ActorContext({
      id: 'fixture-client-2',
      role: 'client',
      ownedProjectIds: ['proj-essen'],
    }),
  },
  {
    email: 'contratista@1515arquitectura.com',
    password: 'DemoContratista2026!',
    displayName: 'Obras Civiles SAS',
    actor: new ActorContext({
      id: 'fixture-contractor-1',
      role: 'contractor',
      assignedProjectIds: ['proj-brune'],
    }),
  },
];

const FIXTURE_PROJECTS: readonly ProjectSummary[] = [
  {
    id: 'proj-brune',
    code: '1515-002',
    name: 'Casa Bruné',
    slug: 'casa-brune',
    clientId: 'fixture-client-1',
    status: 'construction',
  },
  {
    id: 'proj-quo',
    code: '1515-006',
    name: 'Consultorio Quo',
    slug: 'consultorio-quo',
    clientId: 'fixture-client-1',
    status: 'design',
  },
  {
    id: 'proj-essen',
    code: '1515-001',
    name: 'Essen',
    slug: 'essen',
    clientId: 'fixture-client-2',
    status: 'construction',
  },
];

const docCimentacion = new DriveDocument({
  id: 'doc-brune-foto-1',
  projectId: 'proj-brune',
  driveFileId: 'drive-brune-foto-1',
  category: 'site_report_media',
  title: 'Registro fotográfico losa nivel 1',
  summary: 'Fundición completada con control de asentamiento y curado inicial.',
  mimeType: 'image/jpeg',
  sizeBytes: 2_450_000,
  webViewLink: 'https://drive.google.com/file/d/drive-brune-foto-1/view',
  thumbnailUrl: 'https://lh3.googleusercontent.com/fixture-thumb-1',
  uploadedBy: 'fixture-resident-1',
});

const docActa = new DriveDocument({
  id: 'doc-brune-pdf-1',
  projectId: 'proj-brune',
  driveFileId: 'drive-brune-pdf-1',
  category: 'site_report_media',
  title: 'Informe técnico semanal #2',
  summary: 'Resumen ejecutivo de avance, cuadrillas y próximos hitos de estructura.',
  mimeType: 'application/pdf',
  sizeBytes: 980_000,
  webViewLink: 'https://drive.google.com/file/d/drive-brune-pdf-1/view',
  thumbnailUrl: 'https://lh3.googleusercontent.com/fixture-thumb-2',
  uploadedBy: 'fixture-resident-1',
});

const FIXTURE_REPORTS: readonly SiteReport[] = [
  new SiteReport({
    id: 'rep-brune-1',
    projectId: 'proj-brune',
    reportNumber: 1,
    title: 'Replanteo y excavación inicial',
    summary: 'Se realizó localización topográfica, cerramiento provisional y excavación de zanjas.',
    progressPercent: 18,
    reportDate: new Date('2026-11-28T00:00:00.000Z'),
    published: true,
    createdBy: 'fixture-resident-1',
  }),
  new SiteReport({
    id: 'rep-brune-2',
    projectId: 'proj-brune',
    reportNumber: 2,
    title: 'Estructura primer nivel y losa',
    summary: 'Avance conforme al cronograma: fundición de columnas y losa de entrepiso terminada.',
    progressPercent: 46,
    reportDate: new Date('2026-12-12T00:00:00.000Z'),
    published: true,
    createdBy: 'fixture-resident-1',
    attachments: [docCimentacion, docActa],
  }),
  new SiteReport({
    id: 'rep-brune-draft',
    projectId: 'proj-brune',
    reportNumber: 3,
    title: 'Borrador interno semana 3',
    summary: 'Pendiente de revisión del residente antes de publicar.',
    progressPercent: 60,
    reportDate: new Date('2026-12-19T00:00:00.000Z'),
    published: false,
    createdBy: 'fixture-resident-1',
    attachments: [docCimentacion],
  }),
  new SiteReport({
    id: 'rep-essen-1',
    projectId: 'proj-essen',
    reportNumber: 1,
    title: 'Adecuaciones interiores Essen',
    summary: 'Inicio de carpintería metálica y acabados arquitectónicos.',
    progressPercent: 72,
    reportDate: new Date('2026-12-10T00:00:00.000Z'),
    published: true,
    createdBy: 'fixture-resident-1',
  }),
];

class FixtureProjectRepository implements ProjectRepository {
  async findByClientId(clientId: string): Promise<readonly ProjectSummary[]> {
    return FIXTURE_PROJECTS.filter((project) => project.clientId === clientId);
  }
  async findAll(): Promise<readonly ProjectSummary[]> {
    return FIXTURE_PROJECTS;
  }
  async findByIds(ids: readonly string[]): Promise<readonly ProjectSummary[]> {
    return FIXTURE_PROJECTS.filter((project) => ids.includes(project.id));
  }
}

class FixtureSiteReportRepository implements SiteReportRepository {
  async listByProject(projectId: string): Promise<readonly SiteReport[]> {
    return FIXTURE_REPORTS.filter((report) => report.projectId === projectId);
  }
  async findById(projectId: string, reportId: string): Promise<SiteReport | undefined> {
    return FIXTURE_REPORTS.find(
      (report) => report.projectId === projectId && report.id === reportId
    );
  }
}

function buildThumbnailSvg(label: string): ThumbnailDownload {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">',
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    '<stop offset="0%" stop-color="#14151c"/><stop offset="100%" stop-color="#ec2a90"/>',
    '</linearGradient></defs>',
    '<rect width="640" height="400" fill="url(#g)"/>',
    '<text x="320" y="210" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="28" font-weight="700">',
    label,
    '</text></svg>',
  ].join('');
  return {
    bytes: new TextEncoder().encode(svg),
    contentType: 'image/svg+xml',
  };
}

const fixtureService = new ClientPortalService(
  new FixtureProjectRepository(),
  new FixtureSiteReportRepository()
);

export const fixturePortalController = new ClientPortalController(fixtureService);

export const fixtureThumbnailController = new ThumbnailProxyController(fixtureService, {
  async fetchThumbnail(driveFileId: string): Promise<ThumbnailDownload> {
    return buildThumbnailSvg(driveFileId.includes('pdf') ? 'PDF 1515' : 'OBRA 1515');
  },
});

export function authenticateFixtureUser(
  email: string,
  password: string
): { readonly userId: string; readonly displayName: string } | undefined {
  const normalized = email.trim().toLowerCase();
  const match = FIXTURE_USERS.find(
    (user) => user.email === normalized && user.password === password
  );
  if (!match) {
    return undefined;
  }
  return { userId: match.actor.id, displayName: match.displayName };
}

export function findFixtureSession(
  userId: string | undefined
): { readonly actor: ActorContext; readonly displayName: string; readonly email: string } | undefined {
  if (!userId) {
    return undefined;
  }
  const match = FIXTURE_USERS.find((user) => user.actor.id === userId);
  if (!match) {
    return undefined;
  }
  return { actor: match.actor, displayName: match.displayName, email: match.email };
}
