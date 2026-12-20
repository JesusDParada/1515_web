import { ValidationError } from '../errors/DomainError';
import { assertNonEmpty } from '../validation/assertInvariants';
import type { GanttTask, SchedulePhase } from './GanttTask';

export class ProjectSchedule {
  public readonly projectId: string;
  public readonly tasks: readonly GanttTask[];
  private readonly tasksById: ReadonlyMap<string, GanttTask>;

  constructor(projectId: string, tasks: readonly GanttTask[]) {
    this.projectId = assertNonEmpty(projectId, 'Project id');
    this.tasks = Object.freeze([...tasks]);
    this.tasksById = this.indexTasks(tasks);
    this.assertValidDependencies();
    Object.freeze(this);
  }

  public getByPhase(phase: SchedulePhase): readonly GanttTask[] {
    return this.tasks.filter((task) => task.phase === phase);
  }

  public getByAssignee(assigneeId: string): readonly GanttTask[] {
    return this.tasks.filter((task) => task.assigneeId === assigneeId);
  }

  private indexTasks(tasks: readonly GanttTask[]): ReadonlyMap<string, GanttTask> {
    const map = new Map<string, GanttTask>();
    for (const task of tasks) {
      if (task.projectId !== this.projectId) {
        throw new ValidationError(`Task "${task.id}" belongs to a different project.`);
      }
      if (map.has(task.id)) {
        throw new ValidationError(`Duplicate task id "${task.id}" in schedule.`);
      }
      map.set(task.id, task);
    }
    return map;
  }

  private assertValidDependencies(): void {
    for (const task of this.tasks) {
      this.assertNoCycleFrom(task);
    }
  }

  private assertNoCycleFrom(startTask: GanttTask): void {
    const visited = new Set<string>([startTask.id]);
    let currentDependencyId = startTask.dependsOnTaskId;

    while (currentDependencyId) {
      const dependencyTask = this.tasksById.get(currentDependencyId);
      if (!dependencyTask) {
        throw new ValidationError(
          `Task "${startTask.id}" depends on unknown task "${currentDependencyId}".`
        );
      }
      if (visited.has(dependencyTask.id)) {
        throw new ValidationError(
          `Circular dependency detected involving task "${dependencyTask.id}".`
        );
      }
      visited.add(dependencyTask.id);
      currentDependencyId = dependencyTask.dependsOnTaskId;
    }
  }
}
