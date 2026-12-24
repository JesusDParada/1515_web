import { redirect } from 'next/navigation';
import { CollaboratorLayoutShell } from '@/components/CollaboratorLayoutShell';
import { NewSiteReportForm } from '@/components/NewSiteReportForm';
import { roleCanAccessModule } from '@/server/CollaboratorNavigation';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

export const dynamic = 'force-dynamic';

export default async function ReportesPage() {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) redirect('/login');

  const canAccess = roleCanAccessModule(session.actor.role, 'reportes');
  const projects = canAccess ? await runtime.listAccessibleProjects(session.actor) : [];

  return (
    <CollaboratorLayoutShell
      role={session.actor.role}
      displayName={session.displayName}
      activeModule="reportes"
    >
      {!canAccess ? (
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Módulo no disponible para tu rol</h1>
        </section>
      ) : (
        <>
          <p className="portal-eyebrow">Residente de Obra</p>
          <h1 className="portal-title">Publicación de Reportes</h1>
          <p className="portal-subtitle">
            Los reportes marcados como publicados aparecen inmediatamente en el portal de clientes.
          </p>
          {projects[0] ? (
            <NewSiteReportForm projectId={projects[0].id} />
          ) : (
            <div className="empty-state">No tienes obras asignadas.</div>
          )}
        </>
      )}
    </CollaboratorLayoutShell>
  );
}
