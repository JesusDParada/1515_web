import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  DocumentPreviewCard,
  PortalShell,
  ProgressBar,
  formatReportDate,
} from '@1515/ui';
import { createPortalRuntime } from '@/server/PortalRuntime';

export const dynamic = 'force-dynamic';

interface ReportDetailPageProps {
  readonly params: Promise<{ readonly projectId: string; readonly reportId: string }>;
}

export default async function ReportDetailPage({ params }: ReportDetailPageProps) {
  const { projectId, reportId } = await params;
  const runtime = await createPortalRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) {
    redirect('/login');
  }

  const result = await runtime.portalController.loadReportDetail(
    session.actor,
    projectId,
    reportId
  );

  return (
    <PortalShell portalLabel="Portal Clientes" userLabel={session.displayName}>
      <Link href={`/proyectos/${projectId}`} className="portal-breadcrumb">
        ← Volver a reportes de la obra
      </Link>

      {result.kind === 'forbidden' && (
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Reporte no disponible</h1>
          <p className="portal-subtitle" style={{ margin: '0.75rem auto 0' }}>
            Este reporte aún no está publicado o pertenece a otra obra.
          </p>
        </section>
      )}

      {result.kind === 'not_found' && (
        <section className="empty-state">
          <p className="portal-eyebrow">404</p>
          <h1 className="portal-title">Reporte no encontrado</h1>
        </section>
      )}

      {result.kind === 'ok' && (
        <>
          <div className="card-meta" style={{ justifyContent: 'flex-start', marginBottom: '0.6rem' }}>
            <span>{result.project.name}</span>
            <span>Reporte #{result.report.reportNumber}</span>
            <span>{formatReportDate(result.report.reportDateIso)}</span>
          </div>
          <h1 className="portal-title">{result.report.title}</h1>
          <p className="portal-subtitle">{result.report.summary}</p>

          <div className="glass-card" style={{ marginTop: '1.5rem' }}>
            <ProgressBar percent={result.report.progressPercent} label="Progreso acumulado de la obra" />
          </div>

          <section style={{ marginTop: '2.5rem' }}>
            <p className="portal-eyebrow">Evidencia y documentos</p>
            <h2 className="card-title">Archivos en Google Drive</h2>

            {result.report.attachments.length > 0 ? (
              <div className="card-grid">
                {result.report.attachments.map((attachment) => (
                  <DocumentPreviewCard
                    key={attachment.id}
                    title={attachment.title}
                    summary={attachment.summary}
                    mimeType={attachment.mimeType}
                    sizeBytes={attachment.sizeBytes}
                    thumbnailUrl={attachment.thumbnailProxyUrl}
                    webViewLink={attachment.webViewLink}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">Este reporte no tiene archivos adjuntos.</div>
            )}
          </section>
        </>
      )}
    </PortalShell>
  );
}
