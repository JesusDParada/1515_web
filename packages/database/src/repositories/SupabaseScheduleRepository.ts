import { GanttTask } from '@1515/domain';
import { DatabaseError } from '../errors/DatabaseError';
import type { ScheduleTaskRow } from '../types/CollaboratorDatabaseRows';
import type { ScheduleRepository } from './CollaboratorContracts';
import type { SupabaseWritableClientLike } from './SupabaseWritableClientLike';

const COLUMNS = [
  'id',
  'project_id',
  'phase',
  'parent_task_id',
  'depends_on_task_id',
  'title',
  'assignee_id',
  'planned_start',
  'planned_end',
  'actual_start',
  'actual_end',
  'progress_percent',
].join(', ');

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function toDomain(row: ScheduleTaskRow): GanttTask {
  return new GanttTask({
    id: row.id,
    projectId: row.project_id,
    phase: row.phase,
    title: row.title,
    assigneeId: row.assignee_id,
    plannedStart: new Date(`${row.planned_start}T00:00:00.000Z`),
    plannedEnd: new Date(`${row.planned_end}T00:00:00.000Z`),
    actualStart: row.actual_start ? new Date(`${row.actual_start}T00:00:00.000Z`) : undefined,
    actualEnd: row.actual_end ? new Date(`${row.actual_end}T00:00:00.000Z`) : undefined,
    progressPercent: row.progress_percent,
    dependsOnTaskId: row.depends_on_task_id ?? undefined,
  });
}

export class SupabaseScheduleRepository implements ScheduleRepository {
  constructor(private readonly client: SupabaseWritableClientLike) {}

  public async listByProject(projectId: string): Promise<readonly GanttTask[]> {
    const result = await this.client
      .from('schedule_tasks')
      .select(COLUMNS)
      .eq('project_id', projectId)
      .order('planned_start', { ascending: true });

    if (result.error) {
      throw new DatabaseError(`Failed to list schedule tasks: ${result.error.message}`);
    }
    const rows = (result.data ?? []) as readonly ScheduleTaskRow[];
    return rows.map(toDomain);
  }

  public async create(task: GanttTask): Promise<GanttTask> {
    const result = await this.client
      .from('schedule_tasks')
      .insert({
        id: task.id,
        project_id: task.projectId,
        phase: task.phase,
        depends_on_task_id: task.dependsOnTaskId ?? null,
        title: task.title,
        assignee_id: task.assigneeId,
        planned_start: toIsoDate(task.plannedStart),
        planned_end: toIsoDate(task.plannedEnd),
        actual_start: task.actualStart ? toIsoDate(task.actualStart) : null,
        actual_end: task.actualEnd ? toIsoDate(task.actualEnd) : null,
        progress_percent: task.progressPercent,
      })
      .select(COLUMNS)
      .single();

    if (result.error || !result.data) {
      throw new DatabaseError(
        `Failed to create schedule task: ${result.error?.message ?? 'empty response'}`
      );
    }
    return toDomain(result.data as ScheduleTaskRow);
  }
}
