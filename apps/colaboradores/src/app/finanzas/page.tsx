import { redirect } from 'next/navigation';
import { formatCurrencyCop } from '@1515/ui';
import { CollaboratorLayoutShell } from '@/components/CollaboratorLayoutShell';
import { roleCanAccessModule } from '@/server/CollaboratorNavigation';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

export const dynamic = 'force-dynamic';

export default async function FinanzasPage() {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) redirect('/login');

  const canAccess = roleCanAccessModule(session.actor.role, 'finanzas');
  const balances = canAccess
    ? await runtime.financeLegalService.getFinancialBalances(session.actor)
    : [];

  return (
    <CollaboratorLayoutShell
      role={session.actor.role}
      displayName={session.displayName}
      activeModule="finanzas"
    >
      {!canAccess ? (
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Módulo exclusivo de Contabilidad y Dirección</h1>
        </section>
      ) : (
        <>
          <p className="portal-eyebrow">Balances financieros</p>
          <h1 className="portal-title">Ingresos vs. Egresos</h1>
          <p className="portal-subtitle">
            Consolidado por proyecto: recaudos registrados de clientes frente a pagos ejecutados a contratistas.
          </p>
          <div className="card-grid">
            {balances.map((row) => (
              <article key={row.projectId} className="glass-card">
                <div className="card-meta">
                  <span>{row.projectCode}</span>
                  <span>Balance neto</span>
                </div>
                <h2 className="card-title">{row.projectName}</h2>
                <p className="amount-highlight">{formatCurrencyCop(row.netBalance)}</p>
                <p className="doc-card__size">
                  Ingresos clientes: {formatCurrencyCop(row.totalIncome)} · Egresos contratistas:{' '}
                  {formatCurrencyCop(row.totalExpenses)}
                </p>
              </article>
            ))}
          </div>
        </>
      )}
    </CollaboratorLayoutShell>
  );
}
