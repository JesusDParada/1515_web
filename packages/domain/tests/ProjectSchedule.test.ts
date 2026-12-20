import { describe, expect, it } from 'vitest';
import { ValidationError } from '../src/errors/DomainError';
import { GanttTask, type SchedulePhase } from '../src/schedule/GanttTask';
import { ProjectSchedule } from '../src/schedule/ProjectSchedule';

function createTask(
  overrides: Partial<{
    id: string;
    projectId: string;
    phase: SchedulePhase;
    title: string;
    assigneeId: string;
    plannedStart: Date;
    plannedEnd: Date;
    actualStart: Date;
    actualEnd: Date;
    progressPercent: number;
    dependsOnTaskId: string;
  }> = {}
): GanttTask {
  return new GanttTask({
    id: overrides.id ?? 'task-1',
    projectId: overrides.projectId ?? 'proj-1',
    phase: overrides.phase ?? 'design',
    title: overrides.title ?? 'Anteproyecto arquitectónico',
    assigneeId: overrides.assigneeId ?? 'designer-1',
    plannedStart: overrides.plannedStart ?? new Date('2026-12-01T00:00:00.000Z'),
    plannedEnd: overrides.plannedEnd ?? new Date('2026-12-11T00:00:00.000Z'),
    actualStart: overrides.actualStart,
    actualEnd: overrides.actualEnd,
    progressPercent: overrides.progressPercent ?? 0,
    dependsOnTaskId: overrides.dependsOnTaskId,
  });
}

describe('GanttTask', () => {
  it('validates date ordering, progress bounds, and non-empty assignee', () => {
    expect(() =>
      createTask({
        plannedStart: new Date('2026-12-15T00:00:00.000Z'),
        plannedEnd: new Date('2026-12-10T00:00:00.000Z'),
      })
    ).toThrow(ValidationError);

    expect(() =>
      createTask({
        actualStart: new Date('2026-12-15T00:00:00.000Z'),
        actualEnd: new Date('2026-12-10T00:00:00.000Z'),
      })
    ).toThrow(ValidationError);

    expect(() => createTask({ progressPercent: 105 })).toThrow(ValidationError);
    expect(() => createTask({ assigneeId: '   ' })).toThrow(ValidationError);
  });

  it('calculates planned duration and end date variance in days', () => {
    const ongoing = createTask();
    const late = createTask({ actualEnd: new Date('2026-12-14T00:00:00.000Z') });
    const early = createTask({ actualEnd: new Date('2026-12-09T00:00:00.000Z') });
    const onTime = createTask({ actualEnd: new Date('2026-12-11T00:00:00.000Z') });

    expect(ongoing.getPlannedDurationDays()).toBe(10);
    expect(ongoing.getEndVarianceDays()).toBeUndefined();
    expect(late.getEndVarianceDays()).toBe(3);
    expect(early.getEndVarianceDays()).toBe(-2);
    expect(onTime.getEndVarianceDays()).toBe(0);
  });

  it('detects delayed tasks based on actualEnd or referenceDate when incomplete', () => {
    const overdueOpen = createTask({ progressPercent: 60 });
    const completedOnTime = createTask({
      progressPercent: 100,
      actualEnd: new Date('2026-12-11T00:00:00.000Z'),
    });
    const completedLate = createTask({
      progressPercent: 100,
      actualEnd: new Date('2026-12-13T00:00:00.000Z'),
    });

    expect(overdueOpen.isDelayed(new Date('2026-12-12T00:00:00.000Z'))).toBe(true);
    expect(overdueOpen.isDelayed(new Date('2026-12-10T00:00:00.000Z'))).toBe(false);
    expect(completedOnTime.isDelayed(new Date('2026-12-20T00:00:00.000Z'))).toBe(false);
    expect(completedLate.isDelayed(new Date('2026-12-12T00:00:00.000Z'))).toBe(true);
  });
});

describe('ProjectSchedule', () => {
  it('filters tasks by phase and assignee', () => {
    const designTask = createTask({ id: 't-design', phase: 'design', assigneeId: 'designer-1' });
    const buildTask = createTask({
      id: 't-build',
      phase: 'construction',
      assigneeId: 'resident-1',
      dependsOnTaskId: 't-design',
    });

    const schedule = new ProjectSchedule('proj-1', [designTask, buildTask]);

    expect(schedule.getByPhase('design').map((t) => t.id)).toEqual(['t-design']);
    expect(schedule.getByPhase('construction').map((t) => t.id)).toEqual(['t-build']);
    expect(schedule.getByAssignee('resident-1').map((t) => t.id)).toEqual(['t-build']);
  });

  it('rejects missing dependencies, foreign project tasks, self-dependencies, and cycles', () => {
    const foreignTask = createTask({ id: 't-foreign', projectId: 'other-project' });
    expect(() => new ProjectSchedule('proj-1', [foreignTask])).toThrow(ValidationError);

    const missingDep = createTask({ id: 't-1', dependsOnTaskId: 't-missing' });
    expect(() => new ProjectSchedule('proj-1', [missingDep])).toThrow(ValidationError);

    const selfCycle = createTask({ id: 't-self', dependsOnTaskId: 't-self' });
    expect(() => new ProjectSchedule('proj-1', [selfCycle])).toThrow(ValidationError);

    const taskA = createTask({ id: 't-a', dependsOnTaskId: 't-b' });
    const taskB = createTask({ id: 't-b', dependsOnTaskId: 't-a' });
    expect(() => new ProjectSchedule('proj-1', [taskA, taskB])).toThrow(ValidationError);
  });
});
