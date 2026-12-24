import {
  AccessPolicy,
  GanttTask,
  ProjectSchedule,
  type ActorContext,
} from '@1515/domain';
import type { CreateTaskInput, ScheduleRepository } from '../repositories/CollaboratorContracts';

export class ScheduleGanttService {
  private readonly accessPolicy = new AccessPolicy();

  constructor(private readonly repository: ScheduleRepository) {}

  public async getProjectSchedule(
    actor: ActorContext,
    projectId: string
  ): Promise<ProjectSchedule> {
    this.accessPolicy.assertAllowed(actor, 'manage_schedule', projectId);
    const tasks = await this.repository.listByProject(projectId);
    return new ProjectSchedule(projectId, tasks);
  }

  public async createTask(actor: ActorContext, input: CreateTaskInput): Promise<GanttTask> {
    this.accessPolicy.assertAllowed(actor, 'manage_schedule', input.projectId);
    const existingTasks = await this.repository.listByProject(input.projectId);
    const candidate = new GanttTask(input);
    new ProjectSchedule(input.projectId, [...existingTasks, candidate]);
    return this.repository.create(candidate);
  }
}
