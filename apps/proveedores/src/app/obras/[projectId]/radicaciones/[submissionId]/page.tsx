import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  PortalShell,
  formatCurrencyCop,
  formatReportDate,
  formatReviewDecision,
  formatSubmissionStatus,
  formatSubmissionType,
} from '@1515/ui';
import { ResubmitForm } from '@/components/ResubmitForm';
import { createContractorRuntime } from '@/server/ContractorRuntime';

export const dynamic = 'force-dynamic';

interface SubmissionDetailPageProps {
  readonly params: Promise<{ readonly projectId: string; readonly submissionId: string }>;
  readonly searchParams: Promise<{ readonly resubmitted?: string }>;
}

const ROLE_LABELS: Readonly<Record<string, string>> = {
  admin: 'Administrador',
  resident_architect: 'Residente de Obra',
  accountant: 'Contadora',
  contractor: 'Contratista',
};

export default async function SubmissionDetailPage({
  params,
  searchParams,
}: SubmissionDetailPageProps) {
  const { projectId, submissionId } = await params;
  const { resubmitted } = await searchParams;
  const justResubmitted = resubmitted === '1';
  const runtime = await createContractorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) {
    redirect('/login');
  }

  const result = await runtime.portalController.loadSubmissionDetail(
    session.actor,
    projectId,
    submissionId
  );

  return (
    <PortalShell portalLabel="Portal Proveedores" userLabel={session.displayName}>
      <Link href={`/obras/${projectId}`} className="portal-breadcrumb">
        ← Volver a radicaciones de la obra
      </Link>

      {result.kind === 'forbidden' && (
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Radicación no autorizada</h1>
        </section>
      )}

      {result.kind === 'not_found' && (
        <section className="empty-state">
          <p className="portal-eyebrow">404</p>
          <h1 className="portal-title">Radicación no encontrada</h1>
        </section>
      )}

      {result.kind === 'ok' && (
        <>
          <div className="card-meta" style={{ justifyContent: 'flex-start', marginBottom: '0.6rem' }}>
            <span>{result.project.name}</span>
            <span>{formatSubmissionType(result.submission.type)}</span>
            <span className={`status-pill submission-pill--${result.submission.status}`}>
              {formatSubmissionStatus(result.submission.status)}
            </span>
          </div>
          <h1 className="portal-title">{result.submission.title}</h1>
          <p className="amount-highlight" style={{ marginTop: '0.65rem' }}>
            {formatCurrencyCop(result.submission.amount)}
          </p>

          {justResubmitted && (
            <div role="status" className="form-success" style={{ marginTop: '1rem' }}>
              Documento re-radicado y enviado nuevamente a revisión.
            </div>
          )}

          <div className="card-grid">
            <article className="glass-card">
              <p className="portal-eyebrow" style={{ marginBottom: 0 }}>
                Residente de Obra
              </p>
              <h2 className="card-title">
                {formatReviewDecision(result.submission.residentReview.decision)}
              </h2>
              <p className="doc-card__summary">
                {result.submission.residentReview.comment ?? 'Sin observaciones registradas.'}
              </p>
            </article>

            <article className="glass-card">
              <p className="portal-eyebrow" style={{ marginBottom: 0 }}>
                Contadora
              </p>
              <h2 className="card-title">
                {formatReviewDecision(result.submission.accountantReview.decision)}
              </h2>
              <p className="doc-card__summary">
                {result.submission.accountantReview.comment ?? 'Sin observaciones registradas.'}
              </p>
            </article>
          </div>

          <div className="card-grid">
            {result.submission.document && (
              <article className="glass-card">
                <p className="portal-eyebrow" style={{ marginBottom: 0 }}>
                  Soporte radicado
                </p>
                <h2 className="card-title">{result.submission.document.title}</h2>
                <div>
                  <a
                    href={result.submission.document.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-pill btn-pill--ghost"
                  >
                    Abrir documento en Google Drive
                  </a>
                </div>
              </article>
            )}

            {result.submission.paymentReceiptDocument && (
              <article className="glass-card">
                <p className="portal-eyebrow" style={{ marginBottom: 0 }}>
                  Pago realizado por Administrador
                </p>
                <h2 className="card-title">{result.submission.paymentReceiptDocument.title}</h2>
                {result.submission.paidAtIso && (
                  <p className="doc-card__summary">
                    Fecha de pago: {formatReportDate(result.submission.paidAtIso)}
                  </p>
                )}
                <div>
                  <a
                    href={result.submission.paymentReceiptDocument.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-pill btn-pill--primary"
                  >
                    Ver comprobante de pago
                  </a>
                </div>
              </article>
            )}
          </div>

          {result.submission.canResubmit && (
            <ResubmitForm submissionId={result.submission.id} projectId={result.project.id} />
          )}

          <section style={{ marginTop: '2.5rem' }}>
            <p className="portal-eyebrow">Trazabilidad</p>
            <h2 className="card-title">Historial de retroalimentación</h2>
            {result.submission.feedbackHistory.length > 0 ? (
              <div className="feedback-timeline">
                {result.submission.feedbackHistory.map((entry, idx) => (
                  <div key={`${entry.createdAtIso}-${idx}`} className="feedback-entry">
                    <div className="card-meta">
                      <span>{ROLE_LABELS[entry.actorRole] ?? entry.actorRole}</span>
                      <span>{formatReportDate(entry.createdAtIso)}</span>
                    </div>
                    <p className="doc-card__summary" style={{ marginTop: '0.45rem' }}>
                      {entry.comment || entry.action}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">Aún no hay comentarios en esta radicación.</div>
            )}
          </section>
        </>
      )}
    </PortalShell>
  );
}
