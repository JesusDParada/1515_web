import { redirect } from 'next/navigation';
import { formatCurrencyCop } from '@1515/ui';
import { ClientPaymentForm } from '@/components/ClientPaymentForm';
import { CollaboratorLayoutShell } from '@/components/CollaboratorLayoutShell';
import { LegalDocumentForm } from '@/components/LegalDocumentForm';
import { roleCanAccessModule } from '@/server/CollaboratorNavigation';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

export const dynamic = 'force-dynamic';

export default async function CarteraPage() {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) redirect('/login');

  const canAccess = roleCanAccessModule(session.actor.role, 'cartera');
  if (!canAccess) {
    return (
      <CollaboratorLayoutShell
        role={session.actor.role}
        displayName={session.displayName}
        activeModule="cartera"
      >
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Módulo no disponible para tu rol</h1>
        </section>
      </CollaboratorLayoutShell>
    );
  }

  const billing = await runtime.financeLegalService.getClientBillingOverview(session.actor);
  const canManageLegal = session.actor.hasRole('admin') || session.actor.hasRole('lawyer');
  const legalDocs = canManageLegal
    ? await runtime.financeLegalService.listLegalDocuments(session.actor)
    : [];

  return (
    <CollaboratorLayoutShell
      role={session.actor.role}
      displayName={session.displayName}
      activeModule="cartera"
    >
      <p className="portal-eyebrow">Cartera y Jurídica</p>
      <h1 className="portal-title">Saldos de Clientes y Documentos Legales</h1>
      <p className="portal-subtitle">
        Consulta de saldos por diseño, obra y extras, datos de contacto de clientes y soportes de pago.
      </p>

      <div className="report-list">
        {billing.map((item) => (
          <article key={item.projectId} className="glass-card">
            <div className="card-meta">
              <span>{item.projectCode}</span>
              <span>Saldo pendiente</span>
            </div>
            <h2 className="card-title">{item.projectName}</h2>
            <p className="amount-highlight">{formatCurrencyCop(item.summary.total.balance)}</p>
            <p className="doc-card__summary">
              Cliente: <strong>{item.clientName}</strong> · {item.clientEmail}
              {item.clientPhone ? ` · ${item.clientPhone}` : ''}
            </p>
            <p className="doc-card__size">
              Diseño pendiente: {formatCurrencyCop(item.summary.design.balance)} · Obra pendiente:{' '}
              {formatCurrencyCop(item.summary.construction.balance)} · Extras pendientes:{' '}
              {formatCurrencyCop(item.summary.extra.balance)}
            </p>
            {item.receivables.length > 0 && (
              <ClientPaymentForm
                projectId={item.projectId}
                receivables={item.receivables.map((rec) => ({
                  id: rec.id,
                  description: rec.description,
                }))}
              />
            )}
          </article>
        ))}
      </div>

      {canManageLegal && (
        <section style={{ marginTop: '2.5rem' }}>
          <p className="portal-eyebrow">Jurídica</p>
          <h2 className="card-title">Contratos y Documentos Legales</h2>
          <div className="card-grid">
            {legalDocs.map((doc) => (
              <article key={doc.id} className="glass-card">
                <div className="card-meta">
                  <span>{doc.docType}</span>
                  <span>{doc.projectName}</span>
                </div>
                <h3 className="card-title">{doc.title}</h3>
                <p className="doc-card__summary">{doc.summary ?? doc.clientName}</p>
                <a
                  href={doc.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-pill btn-pill--ghost"
                >
                  Abrir en Google Drive
                </a>
              </article>
            ))}
          </div>
          {billing.length > 0 && (
            <LegalDocumentForm
              projects={billing.map((item) => ({
                projectId: item.projectId,
                projectName: item.projectName,
                clientId: item.clientId,
                clientName: item.clientName,
              }))}
            />
          )}
        </section>
      )}
    </CollaboratorLayoutShell>
  );
}
