import { redirect } from 'next/navigation';
import {
  formatCurrencyCop,
  formatReviewDecision,
  formatSubmissionStatus,
  formatSubmissionType,
} from '@1515/ui';
import { CollaboratorLayoutShell } from '@/components/CollaboratorLayoutShell';
import { SubmissionActionsCard } from '@/components/SubmissionActionsCard';
import { roleCanAccessModule } from '@/server/CollaboratorNavigation';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

export const dynamic = 'force-dynamic';

export default async function RadicacionesPage() {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) redirect('/login');

  const canAccess = roleCanAccessModule(session.actor.role, 'radicaciones');
  const submissions = canAccess ? await runtime.workflowService.listForActor(session.actor) : [];
  const canReview =
    session.actor.hasRole('admin') ||
    session.actor.hasRole('resident_architect') ||
    session.actor.hasRole('accountant');
  const canPay = session.actor.hasRole('admin');

  return (
    <CollaboratorLayoutShell
      role={session.actor.role}
      displayName={session.displayName}
      activeModule="radicaciones"
    >
      {!canAccess ? (
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Módulo no disponible para tu rol</h1>
        </section>
      ) : (
        <>
          <p className="portal-eyebrow">Contratistas</p>
          <h1 className="portal-title">Cotizaciones y Cuentas de Cobro</h1>
          <p className="portal-subtitle">
            Revisión independiente de Residente y Contadora. El pago y su comprobante los registra únicamente el Administrador.
          </p>
          <div className="report-list">
            {submissions.map((item) => (
              <article key={item.id} className="glass-card">
                <div className="card-meta">
                  <span>{formatSubmissionType(item.type)}</span>
                  <span className={`status-pill submission-pill--${item.status}`}>
                    {formatSubmissionStatus(item.status)}
                  </span>
                </div>
                <h2 className="card-title">{item.title}</h2>
                <p className="amount-highlight">{formatCurrencyCop(item.amount)}</p>
                <p className="doc-card__size">
                  Residente: {formatReviewDecision(item.residentReview.decision)} · Contadora:{' '}
                  {formatReviewDecision(item.accountantReview.decision)}
                </p>
                <SubmissionActionsCard
                  submissionId={item.id}
                  status={item.status}
                  canReview={canReview}
                  canPay={canPay}
                />
              </article>
            ))}
          </div>
        </>
      )}
    </CollaboratorLayoutShell>
  );
}
