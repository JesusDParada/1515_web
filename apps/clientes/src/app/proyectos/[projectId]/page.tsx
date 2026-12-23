import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  PortalShell,
  ProgressBar,
  formatProjectStatus,
  formatReportDate,
} from '@1515/ui';
import { createPortalRuntime } from '@/server/PortalRuntime';

export const dynamic = 'force-dynamic';

interface ProjectReportsPageProps {
  readonly params: Promise<{ readonly projectId: string }>;
}

export default async function ProjectReportsPage({ params }: ProjectReportsPageProps) {
  const { projectId } = await params;
  const runtime = await createPortalRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) {
    redirect('/login');
  }

  const result = await runtime.portalController.loadProjectReports(session.actor, projectId);

  return (
    <PortalShell portalLabel="Portal Clientes" userLabel={session.displayName}>
      <Link href="/" className="portal-breadcrumb">
        ← Volver a mis proyectos
      </Link>

      {result.kind === 'forbidden' && (
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Proyecto no autorizado</h1>
          <p className="portal-subtitle" style={{ margin: '0.75rem auto 0' }}>
            No tienes permisos para consultar los reportes de esta obra.
          </p>
        </section>
      )}

      {result.kind === 'not_found' && (
        <section className="empty-state">
          <p className="portal-eyebrow">404</p>
          <h1 className="portal-title">Proyecto no encontrado</h1>
        </section>
      )}

      {result.kind === 'ok' && (
        <>
          <div className="card-meta" style={{ justifyContent: 'flex-start', marginBottom: '0.6rem' }}>
            <span>{result.project.code}</span>
            <span className={`status-pill status-pill--${result.project.status}`}>
              {formatProjectStatus(result.project.status)}
            </span>
          </div>
          <h1 className="portal-title">{result.project.name}</h1>
          <p className="portal-subtitle">
            Reportes publicados ordenados del más reciente al más antiguo.
          </p>

          {result.reports.length > 0 ? (
            <div className="report-list">
              {result.reports.map((report) => (
                <Link
                  key={report.id}
                  href={`/proyectos/${result.project.id}/reportes/${report.id}`}
                  className="glass-card glass-card--interactive"
                >
                  <div className="card-meta">
                    <span>Reporte #{report.reportNumber}</span>
                    <span>{formatReportDate(report.reportDateIso)}</span>
                  </div>
                  <h2 className="card-title">{report.title}</h2>
                  <p className="doc-card__summary">{report.summary}</p>
                  <ProgressBar percent={report.progressPercent} />
                  <div className="doc-card__footer">
                    <span className="doc-card__size">
                      {report.attachmentCount}{' '}
                      {report.attachmentCount === 1 ? 'archivo adjunto' : 'archivos adjuntos'}
                    </span>
                    <span className="portal-eyebrow" style={{ marginBottom: 0 }}>
                      Abrir reporte →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">Todavía no hay reportes publicados para esta obra.</div>
          )}
        </>
      )}
    </PortalShell>
  );
}
