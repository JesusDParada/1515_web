import type { GanttTask, SchedulePhase } from '@1515/domain';

const MS_PER_DAY = 86_400_000;

export interface GanttBarProjection {
  readonly id: string;
  readonly title: string;
  readonly phase: SchedulePhase;
  readonly assigneeId: string;
  readonly plannedStartIso: string;
  readonly plannedEndIso: string;
  readonly actualStartIso?: string;
  readonly actualEndIso?: string;
  readonly progressPercent: number;
  readonly plannedLeftPercent: number;
  readonly plannedWidthPercent: number;
  readonly actualLeftPercent?: number;
  readonly actualWidthPercent?: number;
  readonly varianceDays?: number;
  readonly isDelayed: boolean;
}

export interface GanttTimelineProjection {
  readonly rangeStartIso?: string;
  readonly rangeEndIso?: string;
  readonly totalDays: number;
  readonly bars: readonly GanttBarProjection[];
}

function toPercent(ms: number, originMs: number, spanMs: number): number {
  const raw = ((ms - originMs) / spanMs) * 100;
  return Math.max(0, Math.min(100, Number(raw.toFixed(2))));
}

function resolveSpanBounds(tasks: readonly GanttTask[]): { startMs: number; endMs: number } {
  const timestamps: number[] = [];
  for (const task of tasks) {
    timestamps.push(task.plannedStart.getTime(), task.plannedEnd.getTime());
    if (task.actualStart) timestamps.push(task.actualStart.getTime());
    if (task.actualEnd) timestamps.push(task.actualEnd.getTime());
  }
  return {
    startMs: Math.min(...timestamps),
    endMs: Math.max(...timestamps),
  };
}

function projectTask(
  task: GanttTask,
  startMs: number,
  spanMs: number,
  referenceDate: Date
): GanttBarProjection {
  const plannedLeftPercent = toPercent(task.plannedStart.getTime(), startMs, spanMs);
  const plannedRightPercent = toPercent(task.plannedEnd.getTime(), startMs, spanMs);
  const hasActualRange = Boolean(task.actualStart && task.actualEnd);
  const actualLeftPercent = hasActualRange
    ? toPercent(task.actualStart!.getTime(), startMs, spanMs)
    : undefined;
  const actualRightPercent = hasActualRange
    ? toPercent(task.actualEnd!.getTime(), startMs, spanMs)
    : undefined;

  return {
    id: task.id,
    title: task.title,
    phase: task.phase,
    assigneeId: task.assigneeId,
    plannedStartIso: task.plannedStart.toISOString(),
    plannedEndIso: task.plannedEnd.toISOString(),
    actualStartIso: task.actualStart?.toISOString(),
    actualEndIso: task.actualEnd?.toISOString(),
    progressPercent: task.progressPercent,
    plannedLeftPercent,
    plannedWidthPercent: Math.max(1, Number((plannedRightPercent - plannedLeftPercent).toFixed(2))),
    actualLeftPercent,
    actualWidthPercent:
      actualLeftPercent !== undefined && actualRightPercent !== undefined
        ? Math.max(1, Number((actualRightPercent - actualLeftPercent).toFixed(2)))
        : undefined,
    varianceDays: task.getEndVarianceDays(),
    isDelayed: task.isDelayed(referenceDate),
  };
}

export function computeGanttTimeline(
  tasks: readonly GanttTask[],
  referenceDate: Date = new Date()
): GanttTimelineProjection {
  if (tasks.length === 0) {
    return { totalDays: 0, bars: [] };
  }
  const { startMs, endMs } = resolveSpanBounds(tasks);
  const spanMs = Math.max(MS_PER_DAY, endMs - startMs);

  return {
    rangeStartIso: new Date(startMs).toISOString(),
    rangeEndIso: new Date(endMs).toISOString(),
    totalDays: Math.max(1, Math.round(spanMs / MS_PER_DAY)),
    bars: tasks.map((task) => projectTask(task, startMs, spanMs, referenceDate)),
  };
}
