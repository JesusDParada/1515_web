import { describe, expect, it } from 'vitest';
import {
  ActorContext,
  GanttTask,
  UnauthorizedActionError,
  ValidationError,
} from '@1515/domain';
import type { ScheduleRepository } from '../src/repositories/CollaboratorContracts';
import { ScheduleGanttService } from '../src/services/ScheduleGanttService';

const projectId = 'proj-brune';
const designer = new ActorContext({
  id: 'des-1',
  role: 'design_architect',
  assignedProjectIds: [projectId],
});
const resident = new ActorContext({
  id: 'res-1',
  role: 'resident_architect',
  assignedProjectIds: [projectId],
});
const unassignedDesigner = new ActorContext({
  id: 'des-2',
  role: 'design_architect',
  assignedProjectIds: ['other'],
});
const accountant = new ActorContext({ id: 'acc-1', role: 'accountant' });
const admin = new ActorContext({ id: 'admin-1', role: 'admin' });

class InMemoryScheduleRepo implements ScheduleRepository {
  public readonly tasks: GanttTask[] = [
    new GanttTask({
      id: 'task-a',
      projectId,
      phase: 'design',
      title: 'Anteproyecto',
      assigneeId: 'des-1',
      plannedStart: new Date('2026-12-01T00:00:00.000Z'),
      plannedEnd: new Date('2026-12-10T00:00:00.000Z'),
      progressPercent: 100,
    }),
    new GanttTask({
      id: 'task-b',
      projectId,
      phase: 'construction',
      title: 'Replanteo',
      assigneeId: 'res-1',
      plannedStart: new Date('2026-12-11T00:00:00.000Z'),
      plannedEnd: new Date('2026-12-20T00:00:00.000Z'),
      dependsOnTaskId: 'task-a',
    }),
  ];

  async listByProject(targetProjectId: string): Promise<readonly GanttTask[]> {
    return this.tasks.filter((task) => task.projectId === targetProjectId);
  }
  async create(task: GanttTask): Promise<GanttTask> {
    this.tasks.push(task);
    return task;
  }
}

describe('ScheduleGanttService', () => {
  it('allows assigned design/resident architects and admin while denying other roles', async () => {
    const service = new ScheduleGanttService(new InMemoryScheduleRepo());

    expect((await service.getProjectSchedule(designer, projectId)).tasks).toHaveLength(2);
    expect((await service.getProjectSchedule(resident, projectId)).tasks).toHaveLength(2);
    expect((await service.getProjectSchedule(admin, projectId)).tasks).toHaveLength(2);

    await expect(service.getProjectSchedule(unassignedDesigner, projectId)).rejects.toThrow(
      UnauthorizedActionError
    );
    await expect(service.getProjectSchedule(accountant, projectId)).rejects.toThrow(
      UnauthorizedActionError
    );
  });

  it('validates task invariants and rejects missing dependencies or cycles before saving', async () => {
    const repo = new InMemoryScheduleRepo();
    const service = new ScheduleGanttService(repo);

    await expect(
      service.createTask(designer, {
        id: 'task-bad-dep',
        projectId,
        phase: 'design',
        title: 'Planos',
        assigneeId: 'des-1',
        plannedStart: new Date('2026-12-12T00:00:00.000Z'),
        plannedEnd: new Date('2026-12-22T00:00:00.000Z'),
        dependsOnTaskId: 'task-missing',
      })
    ).rejects.toThrow(ValidationError);

    await expect(
      service.createTask(designer, {
        id: 'task-self',
        projectId,
        phase: 'design',
        title: 'Self cycle',
        assigneeId: 'des-1',
        plannedStart: new Date('2026-12-12T00:00:00.000Z'),
        plannedEnd: new Date('2026-12-22T00:00:00.000Z'),
        dependsOnTaskId: 'task-self',
      })
    ).rejects.toThrow(ValidationError);

    expect(repo.tasks).toHaveLength(2);

    const created = await service.createTask(designer, {
      id: 'task-c',
      projectId,
      phase: 'design',
      title: 'Renders finales',
      assigneeId: 'des-1',
      plannedStart: new Date('2026-12-11T00:00:00.000Z'),
      plannedEnd: new Date('2026-12-19T00:00:00.000Z'),
      actualStart: new Date('2026-12-12T00:00:00.000Z'),
      progressPercent: 50,
      dependsOnTaskId: 'task-a',
    });

    expect(created.id).toBe('task-c');
    expect(repo.tasks).toHaveLength(3);
  });
});
