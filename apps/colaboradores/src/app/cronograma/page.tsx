import { redirect } from 'next/navigation';
import { GanttTimeline, computeGanttTimeline } from '@1515/ui';
import { CollaboratorLayoutShell } from '@/components/CollaboratorLayoutShell';
import { NewGanttTaskForm } from '@/components/NewGanttTaskForm';
import { roleCanAccessModule } from '@/server/CollaboratorNavigation';
import { createCollaboratorRuntime } from '@/server/CollaboratorRuntime';
import { FIXTURE_ASSIGNEE_NAMES } from '@/server/FixtureCollaboratorRuntime';
import { isFixtureModeEnabled } from '@/server/PortalConfig';

export const dynamic = 'force-dynamic';

interface CronogramaPageProps {
  readonly searchParams: Promise<{ readonly projectId?: string; readonly phase?: string }>;
}

export default async function CronogramaPage({ searchParams }: CronogramaPageProps) {
  const runtime = await createCollaboratorRuntime();
  const session = await runtime.getSessionIdentity();
  if (!session) redirect('/login');

  const canAccess = roleCanAccessModule(session.actor.role, 'cronograma');
  const query = await searchParams;

  if (!canAccess) {
    return (
      <CollaboratorLayoutShell
        role={session.actor.role}
        displayName={session.displayName}
        activeModule="cronograma"
      >
        <section className="empty-state">
          <p className="portal-eyebrow">403 — Acceso denegado</p>
          <h1 className="portal-title">Módulo exclusivo de Diseño y Obra</h1>
        </section>
      </CollaboratorLayoutShell>
    );
  }

  const projects = await runtime.listAccessibleProjects(session.actor);
  const selectedProjectId = query.projectId ?? projects[0]?.id ?? '';
  const schedule = selectedProjectId
    ? await runtime.scheduleService.getProjectSchedule(session.actor, selectedProjectId)
    : undefined;
  const filteredTasks = schedule
    ? query.phase === 'design' || query.phase === 'construction'
      ? schedule.getByPhase(query.phase)
      : schedule.tasks
    : [];
  const timeline = computeGanttTimeline(filteredTasks, new Date());

  return (
    <CollaboratorLayoutShell
      role={session.actor.role}
      displayName={session.displayName}
      activeModule="cronograma"
    >
      <p className="portal-eyebrow">Calendario y seguimiento</p>
      <h1 className="portal-title">Cronograma Gantt</h1>
      <p className="portal-subtitle">
        Comparativa de fechas planeadas vs. reales, desviaciones en días y responsables de diseño y obra.
      </p>

      <GanttTimeline
        timeline={timeline}
        assigneeNames={isFixtureModeEnabled() ? FIXTURE_ASSIGNEE_NAMES : undefined}
      />

      {selectedProjectId && (
        <NewGanttTaskForm
          projectId={selectedProjectId}
          defaultAssigneeId={session.actor.id}
        />
      )}
    </CollaboratorLayoutShell>
  );
}
