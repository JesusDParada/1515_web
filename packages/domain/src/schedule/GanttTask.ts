import { ValidationError } from '../errors/DomainError';
import { assertNonEmpty, assertPercentage } from '../validation/assertInvariants';

export type SchedulePhase = 'design' | 'construction';

export interface GanttTaskProps {
  readonly id: string;
  readonly projectId: string;
  readonly phase: SchedulePhase;
  readonly title: string;
  readonly assigneeId: string;
  readonly plannedStart: Date;
  readonly plannedEnd: Date;
  readonly actualStart?: Date;
  readonly actualEnd?: Date;
  readonly progressPercent?: number;
  readonly dependsOnTaskId?: string;
}

const MS_PER_DAY = 86_400_000;

function diffInDays(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}

function assertDateOrder(start: Date, end: Date, label: string): void {
  if (end.getTime() < start.getTime()) {
    throw new ValidationError(`${label} end date cannot precede start date.`);
  }
}

export class GanttTask {
  public readonly id: string;
  public readonly projectId: string;
  public readonly phase: SchedulePhase;
  public readonly title: string;
  public readonly assigneeId: string;
  public readonly plannedStart: Date;
  public readonly plannedEnd: Date;
  public readonly actualStart?: Date;
  public readonly actualEnd?: Date;
  public readonly progressPercent: number;
  public readonly dependsOnTaskId?: string;

  constructor(props: GanttTaskProps) {
    assertDateOrder(props.plannedStart, props.plannedEnd, 'Planned');
    if (props.actualStart && props.actualEnd) {
      assertDateOrder(props.actualStart, props.actualEnd, 'Actual');
    }

    this.id = assertNonEmpty(props.id, 'Task id');
    this.projectId = assertNonEmpty(props.projectId, 'Project id');
    this.phase = props.phase;
    this.title = assertNonEmpty(props.title, 'Task title');
    this.assigneeId = assertNonEmpty(props.assigneeId, 'Assignee id');
    this.plannedStart = new Date(props.plannedStart.getTime());
    this.plannedEnd = new Date(props.plannedEnd.getTime());
    this.actualStart = props.actualStart ? new Date(props.actualStart.getTime()) : undefined;
    this.actualEnd = props.actualEnd ? new Date(props.actualEnd.getTime()) : undefined;
    this.progressPercent = assertPercentage(props.progressPercent ?? 0, 'Progress percent');
    this.dependsOnTaskId = props.dependsOnTaskId?.trim() || undefined;
    Object.freeze(this);
  }

  public getPlannedDurationDays(): number {
    return diffInDays(this.plannedStart, this.plannedEnd);
  }

  public getEndVarianceDays(): number | undefined {
    if (!this.actualEnd) {
      return undefined;
    }
    return diffInDays(this.plannedEnd, this.actualEnd);
  }

  public isDelayed(referenceDate: Date): boolean {
    if (this.actualEnd) {
      return this.actualEnd.getTime() > this.plannedEnd.getTime();
    }
    return this.progressPercent < 100 && referenceDate.getTime() > this.plannedEnd.getTime();
  }
}
