import { describe, expect, it } from 'vitest';
import { GanttTask } from '@1515/domain';
import { computeGanttTimeline } from '../src/formatters/ganttLayout';

describe('computeGanttTimeline', () => {
  it('returns an empty structure cleanly when there are no tasks', () => {
    const timeline = computeGanttTimeline([], new Date('2026-12-15T00:00:00.000Z'));
    expect(timeline.bars).toEqual([]);
    expect(timeline.totalDays).toBe(0);
  });

  it('projects planned and actual bars with variance and delay indicators', () => {
    const earlyTask = new GanttTask({
      id: 't1',
      projectId: 'proj-1',
      phase: 'design',
      title: 'Anteproyecto',
      assigneeId: 'des-1',
      plannedStart: new Date('2026-12-01T00:00:00.000Z'),
      plannedEnd: new Date('2026-12-11T00:00:00.000Z'),
      actualStart: new Date('2026-12-01T00:00:00.000Z'),
      actualEnd: new Date('2026-12-11T00:00:00.000Z'),
      progressPercent: 100,
    });
    const lateTask = new GanttTask({
      id: 't2',
      projectId: 'proj-1',
      phase: 'construction',
      title: 'Cimentación',
      assigneeId: 'res-1',
      plannedStart: new Date('2026-12-11T00:00:00.000Z'),
      plannedEnd: new Date('2026-12-21T00:00:00.000Z'),
      actualStart: new Date('2026-12-13T00:00:00.000Z'),
      actualEnd: new Date('2026-12-25T00:00:00.000Z'),
      progressPercent: 100,
    });

    const timeline = computeGanttTimeline(
      [earlyTask, lateTask],
      new Date('2026-12-20T00:00:00.000Z')
    );

    expect(timeline.totalDays).toBe(24);
    expect(timeline.bars[0]?.plannedLeftPercent).toBe(0);
    expect(timeline.bars[0]?.isDelayed).toBe(false);
    expect(timeline.bars[0]?.varianceDays).toBe(0);

    expect(timeline.bars[1]?.isDelayed).toBe(true);
    expect(timeline.bars[1]?.varianceDays).toBe(4);
    expect(timeline.bars[1]?.actualLeftPercent).toBeDefined();
    expect(timeline.bars[1]?.actualWidthPercent).toBeDefined();
    expect((timeline.bars[1]?.actualLeftPercent ?? 0) + (timeline.bars[1]?.actualWidthPercent ?? 0)).toBeCloseTo(
      100,
      1
    );
  });
});
