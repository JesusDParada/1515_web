import { redirect } from 'next/navigation';
import { formatReportDate } from '@1515/ui';
import { CollaboratorLayoutShell } from '@/components/CollaboratorLayoutShell';
import { NewMeetingForm } from '@/components/NewMeetingForm';
import { roleCanAccessModule } from '@/server/CollaboratorNavigation';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';

export const dynamic = 'force-dynamic';

export default async function DisenoPage() {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) redirect('/login');

  const canAccess = roleCanAccessModule(session.actor.role, 'diseno');
  if (!canAccess) {
    return (
      <CollaboratorLayoutShell
        role={session.actor.role}
        displayName={session.displayName}
        activeModule="diseno"
      >
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Módulo no disponible para tu rol</h1>
        </section>
      </CollaboratorLayoutShell>
    );
  }

  const projects = await runtime.listAccessibleProjects(session.actor);
  const projectId = projects[0]?.id ?? '';
  const meetings = projectId
    ? await runtime.operationsService.listMeetingsByProject(session.actor, projectId)
    : [];
  const canCreateMeeting =
    session.actor.hasRole('admin') || session.actor.hasRole('design_architect');

  return (
    <CollaboratorLayoutShell
      role={session.actor.role}
      displayName={session.displayName}
      activeModule="diseno"
    >
      <p className="portal-eyebrow">Arquitectura</p>
      <h1 className="portal-title">Diseño y Reuniones con Clientes</h1>
      <p className="portal-subtitle">
        Seguimiento de reuniones de diseño, asistentes y acuerdos clave del proyecto.
      </p>

      <div className="report-list">
        {meetings.map((meeting) => (
          <article key={meeting.id} className="glass-card">
            <div className="card-meta">
              <span>{projects[0]?.name ?? 'Proyecto'}</span>
              <span>{formatReportDate(meeting.meetingDateIso)}</span>
            </div>
            <h2 className="card-title">{meeting.title}</h2>
            <p className="doc-card__summary">{meeting.notes ?? 'Sin notas registradas.'}</p>
            <span className="doc-card__size">
              Asistentes: {meeting.attendees.join(', ') || 'Sin definir'}
            </span>
          </article>
        ))}
      </div>

      {canCreateMeeting && projectId && <NewMeetingForm projectId={projectId} />}
    </CollaboratorLayoutShell>
  );
}
