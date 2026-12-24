import type { GanttBarProjection, GanttTimelineProjection } from '../formatters/ganttLayout';
import { formatReportDate } from '../formatters/portalFormatters';

export interface GanttTimelineProps {
  readonly timeline: GanttTimelineProjection;
  readonly assigneeNames?: Readonly<Record<string, string>>;
}

function varianceBadgeLabel(bar: GanttBarProjection): string {
  if (bar.varianceDays === undefined) {
    return bar.isDelayed ? 'Atrasada' : 'En curso';
  }
  if (bar.varianceDays > 0) {
    return `+${bar.varianceDays} d atraso`;
  }
  if (bar.varianceDays < 0) {
    return `${bar.varianceDays} d adelanto`;
  }
  return 'En fecha';
}

export function GanttTimeline({ timeline, assigneeNames = {} }: GanttTimelineProps) {
  if (timeline.bars.length === 0) {
    return <div className="empty-state">No hay tareas registradas en el cronograma.</div>;
  }

  return (
    <div className="gantt-board">
      <div className="gantt-legend">
        <span>
          <i className="gantt-swatch gantt-swatch--planned" /> Planeado
        </span>
        <span>
          <i className="gantt-swatch gantt-swatch--actual" /> Real
        </span>
        {timeline.rangeStartIso && timeline.rangeEndIso && (
          <span className="doc-card__size">
            {formatReportDate(timeline.rangeStartIso)} → {formatReportDate(timeline.rangeEndIso)} (
            {timeline.totalDays} días)
          </span>
        )}
      </div>

      <div className="gantt-rows">
        {timeline.bars.map((bar) => (
          <article key={bar.id} className="gantt-row">
            <div className="gantt-row__info">
              <div className="card-meta" style={{ justifyContent: 'flex-start' }}>
                <span className="status-pill" style={{ color: bar.phase === 'design' ? '#60a5fa' : '#ec2a90' }}>
                  {bar.phase === 'design' ? 'Diseño' : 'Obra'}
                </span>
                <span
                  className="status-pill"
                  style={{ color: bar.isDelayed ? '#f87171' : '#4ade80' }}
                >
                  {varianceBadgeLabel(bar)}
                </span>
              </div>
              <strong className="gantt-row__title">{bar.title}</strong>
              <span className="doc-card__size">
                Responsable: {assigneeNames[bar.assigneeId] ?? bar.assigneeId} · {bar.progressPercent}%
              </span>
            </div>

            <div className="gantt-row__track">
              <div
                className="gantt-bar gantt-bar--planned"
                title={`Planeado: ${formatReportDate(bar.plannedStartIso)} - ${formatReportDate(bar.plannedEndIso)}`}
                style={{
                  left: `${bar.plannedLeftPercent}%`,
                  width: `${bar.plannedWidthPercent}%`,
                }}
              />
              {bar.actualLeftPercent !== undefined && bar.actualWidthPercent !== undefined && (
                <div
                  className={`gantt-bar gantt-bar--actual${bar.isDelayed ? ' gantt-bar--delayed' : ''}`}
                  title={`Real: ${formatReportDate(bar.actualStartIso ?? '')} - ${formatReportDate(bar.actualEndIso ?? '')}`}
                  style={{
                    left: `${bar.actualLeftPercent}%`,
                    width: `${bar.actualWidthPercent}%`,
                  }}
                />
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
