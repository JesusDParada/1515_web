import { describe, expect, it, vi } from 'vitest';
import { ValidationError } from '@1515/domain';
import type { DriveTokenProvider, FetchLike } from '../src/auth/DriveTokenProvider';
import { GoogleDriveClient } from '../src/client/GoogleDriveClient';
import { DriveApiError } from '../src/errors/DriveError';
import { ProjectFolderLayout } from '../src/folders/ProjectFolderLayout';

const staticTokenProvider: DriveTokenProvider = {
  async getAccessToken(): Promise<string> {
    return 'test-access-token';
  },
};

function decodeBody(init?: RequestInit): string {
  if (!init?.body) {
    return '';
  }
  if (typeof init.body === 'string') {
    return init.body;
  }
  if (init.body instanceof Uint8Array) {
    return new TextDecoder().decode(init.body);
  }
  return '';
}

describe('ProjectFolderLayout', () => {
  it('resolves exact folder hierarchy for every DriveFolderCategory', () => {
    expect(ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'design_deliverable')).toEqual([
      'Proyectos',
      '1515-01_casa-brune',
      '01_Diseno',
      'Entregables_y_Planos',
    ]);
    expect(ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'meeting_minutes')).toEqual([
      'Proyectos',
      '1515-01_casa-brune',
      '01_Diseno',
      'Actas_Reuniones',
    ]);
    expect(ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'site_report_media')).toEqual([
      'Proyectos',
      '1515-01_casa-brune',
      '02_Obra',
      'Reportes_Clientes',
    ]);
    expect(
      ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'contractor_quote', 'electrico-sas')
    ).toEqual([
      'Proyectos',
      '1515-01_casa-brune',
      '02_Obra',
      'Contratistas',
      'electrico-sas',
      'Cotizaciones',
    ]);
    expect(
      ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'contractor_invoice', 'electrico-sas')
    ).toEqual([
      'Proyectos',
      '1515-01_casa-brune',
      '02_Obra',
      'Contratistas',
      'electrico-sas',
      'Cuentas_de_Cobro',
    ]);
    expect(
      ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'contractor_payment_receipt')
    ).toEqual([
      'Proyectos',
      '1515-01_casa-brune',
      '03_Finanzas',
      'Comprobantes_Pago_Contratistas',
    ]);
    expect(ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'legal_document')).toEqual([
      'Proyectos',
      '1515-01_casa-brune',
      '04_Legal_y_Cartera',
      'Documentos_Legales',
    ]);
    expect(
      ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'client_payment_receipt')
    ).toEqual([
      'Proyectos',
      '1515-01_casa-brune',
      '04_Legal_y_Cartera',
      'Soportes_Pago_Clientes',
    ]);
  });

  it('requires contractorSlug for contractor quotes and invoices', () => {
    expect(() =>
      ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'contractor_quote')
    ).toThrow(ValidationError);
    expect(() =>
      ProjectFolderLayout.resolveSegments('1515-01', 'casa-brune', 'contractor_invoice', '  ')
    ).toThrow(ValidationError);
  });
});

describe('GoogleDriveClient', () => {
  it('ensures folder hierarchy idempotently in My Drive without corpora=drive and escapes quotes', async () => {
    const fetchMock = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ files: [{ id: 'f-proyectos' }] }), { status: 200 })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ files: [] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'f-project' }), { status: 200 }));

    const client = new GoogleDriveClient({
      rootFolderId: 'root-my-drive',
      tokenProvider: staticTokenProvider,
      fetchFn: fetchMock,
    });

    const folderId = await client.ensureFolderPath(['Proyectos', "O'Brien_House"]);
    expect(folderId).toBe('f-project');
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const firstUrl = new URL(fetchMock.mock.calls[0]?.[0] ?? '');
    expect(firstUrl.searchParams.get('supportsAllDrives')).toBe('true');
    expect(firstUrl.searchParams.get('includeItemsFromAllDrives')).toBe('true');
    expect(firstUrl.searchParams.get('corpora')).toBeNull();
    expect(firstUrl.searchParams.get('driveId')).toBeNull();

    const secondUrl = new URL(fetchMock.mock.calls[1]?.[0] ?? '');
    expect(secondUrl.searchParams.get('q')).toContain("name = 'O\\'Brien_House'");

    const createPayload = JSON.parse(decodeBody(fetchMock.mock.calls[2]?.[1])) as Record<
      string,
      unknown
    >;
    expect(createPayload.parents).toEqual(['f-proyectos']);
    expect(createPayload.mimeType).toBe('application/vnd.google-apps.folder');
  });

  it('includes corpora=drive and driveId when sharedDriveId is configured', async () => {
    const fetchMock = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ files: [{ id: 'f-shared' }] }), { status: 200 })
      );

    const client = new GoogleDriveClient({
      rootFolderId: 'root-shared',
      sharedDriveId: '0A-shared-drive',
      tokenProvider: staticTokenProvider,
      fetchFn: fetchMock,
    });

    const folderId = await client.ensureFolderPath(['Proyectos']);
    expect(folderId).toBe('f-shared');

    const searchUrl = new URL(fetchMock.mock.calls[0]?.[0] ?? '');
    expect(searchUrl.searchParams.get('corpora')).toBe('drive');
    expect(searchUrl.searchParams.get('driveId')).toBe('0A-shared-drive');
  });

  it('uploads a file via multipart/related and converts it to a validated DriveDocument', async () => {
    const fetchMock = vi.fn<FetchLike>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 'drive-file-99',
          name: 'avance.jpg',
          mimeType: 'image/jpeg',
          size: '4096',
          webViewLink: 'https://drive.google.com/file/d/drive-file-99/view',
          thumbnailLink: 'https://lh3.googleusercontent.com/thumb-99',
        }),
        { status: 200 }
      )
    );

    const client = new GoogleDriveClient({
      rootFolderId: 'root-1',
      tokenProvider: staticTokenProvider,
      fetchFn: fetchMock,
    });

    const uploaded = await client.uploadFile({
      folderId: 'folder-reportes',
      fileName: 'avance.jpg',
      mimeType: 'image/jpeg',
      content: new Uint8Array([1, 2, 3, 4]),
      description: 'Registro de fachada',
    });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toContain('https://www.googleapis.com/upload/drive/v3/files?');
    expect(String(url)).toContain('uploadType=multipart');
    expect(String(url)).toContain('supportsAllDrives=true');
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer test-access-token');
    expect(headers['Content-Type']).toContain('multipart/related; boundary=');

    const bodyText = decodeBody(init);
    expect(bodyText).toContain('"name":"avance.jpg"');
    expect(bodyText).toContain('"parents":["folder-reportes"]');
    expect(bodyText).toContain('"description":"Registro de fachada"');

    const doc = uploaded.toDriveDocument({
      id: 'doc-uuid-99',
      projectId: 'proj-1',
      category: 'site_report_media',
      title: 'Avance fachada',
      summary: 'Vista frontal semana 5',
      uploadedBy: 'res-1',
    });
    expect(doc.driveFileId).toBe('drive-file-99');
    expect(doc.sizeBytes).toBe(4096);
    expect(doc.hasThumbnail()).toBe(true);
  });

  it('retrieves file metadata and downloads authenticated thumbnails, throwing on missing thumbnail', async () => {
    const fetchMock = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'drive-1',
            name: 'foto.png',
            mimeType: 'image/png',
            size: '2048',
            webViewLink: 'https://drive.google.com/file/d/drive-1/view',
            thumbnailLink: 'https://lh3.googleusercontent.com/t-1',
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array([9, 8, 7]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'drive-no-thumb',
            name: 'plano.dwg',
            mimeType: 'application/octet-stream',
            size: '1024',
            webViewLink: 'https://drive.google.com/file/d/drive-no-thumb/view',
          }),
          { status: 200 }
        )
      );

    const client = new GoogleDriveClient({
      rootFolderId: 'root-1',
      tokenProvider: staticTokenProvider,
      fetchFn: fetchMock,
    });

    const thumb = await client.fetchThumbnail('drive-1');
    expect(thumb.contentType).toBe('image/png');
    expect(Array.from(thumb.bytes)).toEqual([9, 8, 7]);
    const thumbHeaders = fetchMock.mock.calls[1]?.[1]?.headers as Record<string, string>;
    expect(thumbHeaders.Authorization).toBe('Bearer test-access-token');

    await expect(client.fetchThumbnail('drive-no-thumb')).rejects.toThrow(DriveApiError);
  });
});
