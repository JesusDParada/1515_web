import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PortalShell, formatProjectStatus } from '@1515/ui';
import { createContractorRuntime } from '@/server/ContractorRuntime';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const runtime = await createContractorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) {
    redirect('/login');
  }

  const result = await runtime.portalController.loadDashboard(session.actor);

  return (
    <PortalShell portalLabel="Portal Proveedores" userLabel={session.displayName}>
      {result.kind === 'forbidden' ? (
        <section className="empty-state">
          <p className="portal-eyebrow">Acceso restringido</p>
          <h1 className="portal-title">Sin permisos para este portal</h1>
          <p className="portal-subtitle" style={{ margin: '0.75rem auto 0' }}>
            Tu cuenta no tiene acceso al portal de proveedores y contratistas.
          </p>
        </section>
      ) : (
        <>
          <p className="portal-eyebrow">Mis obras asignadas</p>
          <h1 className="portal-title">Cotizaciones y Cuentas de Cobro</h1>
          <p className="portal-subtitle">
            Selecciona una obra asignada para radicar nuevos documentos o consultar retroalimentación y comprobantes de pago.
          </p>

          {result.kind === 'ok' && result.projects.length > 0 ? (
            <div className="card-grid">
              {result.projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/obras/${project.id}`}
                  className="glass-card glass-card--interactive"
                >
                  <div className="card-meta">
                    <span>{project.code}</span>
                    <span className={`status-pill status-pill--${project.status}`}>
                      {formatProjectStatus(project.status)}
                    </span>
                  </div>
                  <h2 className="card-title">{project.name}</h2>
                  <span className="portal-eyebrow" style={{ marginBottom: 0 }}>
                    Gestionar radicaciones →
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">Aún no tienes obras asignadas en tu cuenta.</div>
          )}
        </>
      )}
    </PortalShell>
  );
}
