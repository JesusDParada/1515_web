import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PortalShell, formatProjectStatus } from '@1515/ui';
import { createPortalRuntime } from '@/server/PortalRuntime';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const runtime = await createPortalRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) {
    redirect('/login');
  }

  const result = await runtime.portalController.loadDashboard(session.actor);

  return (
    <PortalShell portalLabel="Portal Clientes" userLabel={session.displayName}>
      {result.kind === 'forbidden' ? (
        <section className="empty-state">
          <p className="portal-eyebrow">Acceso restringido</p>
          <h1 className="portal-title">Sin permisos para este portal</h1>
          <p className="portal-subtitle" style={{ margin: '0.75rem auto 0' }}>
            Tu cuenta no tiene acceso al portal de reportes para clientes.
          </p>
        </section>
      ) : (
        <>
          <p className="portal-eyebrow">Mis proyectos</p>
          <h1 className="portal-title">Reportes de Obra</h1>
          <p className="portal-subtitle">
            Selecciona una obra para revisar el historial de reportes publicados y su evidencia.
          </p>

          {result.kind === 'ok' && result.projects.length > 0 ? (
            <div className="card-grid">
              {result.projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/proyectos/${project.id}`}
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
                    Ver reportes →
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">Aún no tienes proyectos asignados en tu cuenta.</div>
          )}
        </>
      )}
    </PortalShell>
  );
}
