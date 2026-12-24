import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  PortalShell,
  formatCurrencyCop,
  formatProjectStatus,
  formatReviewDecision,
  formatSubmissionStatus,
  formatSubmissionType,
} from '@1515/ui';
import { NewSubmissionForm } from '@/components/NewSubmissionForm';
import { createContractorRuntime } from '@/server/ContractorRuntime';

export const dynamic = 'force-dynamic';

interface ProjectSubmissionsPageProps {
  readonly params: Promise<{ readonly projectId: string }>;
}

export default async function ProjectSubmissionsPage({ params }: ProjectSubmissionsPageProps) {
  const { projectId } = await params;
  const runtime = await createContractorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) {
    redirect('/login');
  }

  const result = await runtime.portalController.loadProjectSubmissions(session.actor, projectId);

  return (
    <PortalShell portalLabel="Portal Proveedores" userLabel={session.displayName}>
      <Link href="/" className="portal-breadcrumb">
        ← Volver a mis obras asignadas
      </Link>

      {result.kind === 'forbidden' && (
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Obra no asignada</h1>
          <p className="portal-subtitle" style={{ margin: '0.75rem auto 0' }}>
            No tienes permisos para ver ni radicar documentos en esta obra.
          </p>
        </section>
      )}

      {result.kind === 'not_found' && (
        <section className="empty-state">
          <p className="portal-eyebrow">404</p>
          <h1 className="portal-title">Obra no encontrada</h1>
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
            Radica tus cotizaciones y cuentas de cobro y haz seguimiento al visto bueno del Residente, Contadora y pago del Administrador.
          </p>

          <NewSubmissionForm projectId={result.project.id} />

          <section style={{ marginTop: '2.5rem' }}>
            <p className="portal-eyebrow">Historial en esta obra</p>
            <h2 className="card-title">Mis radicaciones</h2>

            {result.submissions.length > 0 ? (
              <div className="report-list">
                {result.submissions.map((item) => (
                  <Link
                    key={item.id}
                    href={`/obras/${result.project.id}/radicaciones/${item.id}`}
                    className="glass-card glass-card--interactive"
                  >
                    <div className="card-meta">
                      <span>{formatSubmissionType(item.type)}</span>
                      <span className={`status-pill submission-pill--${item.status}`}>
                        {formatSubmissionStatus(item.status)}
                      </span>
                    </div>
                    <h3 className="card-title">{item.title}</h3>
                    <p className="amount-highlight">{formatCurrencyCop(item.amount)}</p>
                    <div className="doc-card__footer">
                      <span className="doc-card__size">
                        Residente: {formatReviewDecision(item.residentDecision)} · Contadora:{' '}
                        {formatReviewDecision(item.accountantDecision)}
                      </span>
                      <span className="portal-eyebrow" style={{ marginBottom: 0 }}>
                        Ver detalle →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="empty-state">Aún no has radicado documentos en esta obra.</div>
            )}
          </section>
        </>
      )}
    </PortalShell>
  );
}
