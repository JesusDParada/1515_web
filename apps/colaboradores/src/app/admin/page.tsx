import { redirect } from 'next/navigation';
import { formatProjectStatus } from '@1515/ui';
import { CollaboratorLayoutShell } from '@/components/CollaboratorLayoutShell';
import { roleCanAccessModule } from '@/server/CollaboratorNavigation';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) redirect('/login');

  const canAccess = roleCanAccessModule(session.actor.role, 'admin');
  const projects = canAccess ? await runtime.listAccessibleProjects(session.actor) : [];

  return (
    <CollaboratorLayoutShell
      role={session.actor.role}
      displayName={session.displayName}
      activeModule="admin"
    >
      {!canAccess ? (
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Panel exclusivo del Administrador</h1>
        </section>
      ) : (
        <>
          <p className="portal-eyebrow">Dirección</p>
          <h1 className="portal-title">Panel de Administración</h1>
          <p className="portal-subtitle">
            Vista global de proyectos activos. Las cuentas de clientes, contratistas y colaboradores se gestionan desde Supabase Auth + tabla profiles.
          </p>
          <div className="card-grid">
            {projects.map((project) => (
              <article key={project.id} className="glass-card">
                <div className="card-meta">
                  <span>{project.code}</span>
                  <span className={`status-pill status-pill--${project.status}`}>
                    {formatProjectStatus(project.status)}
                  </span>
                </div>
                <h2 className="card-title">{project.name}</h2>
                <span className="doc-card__size">Slug: {project.slug}</span>
              </article>
            ))}
          </div>
        </>
      )}
    </CollaboratorLayoutShell>
  );
}
