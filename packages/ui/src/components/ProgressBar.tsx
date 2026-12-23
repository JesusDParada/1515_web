import { clampProgress } from '../formatters/portalFormatters';

export interface ProgressBarProps {
  readonly percent: number;
  readonly label?: string;
}

export function ProgressBar({ percent, label = 'Avance de obra' }: ProgressBarProps) {
  const safePercent = clampProgress(percent);
  return (
    <div className="progress-block">
      <div className="progress-block__header">
        <span>{label}</span>
        <strong>{safePercent}%</strong>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={safePercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="progress-fill" style={{ width: `${safePercent}%` }} />
      </div>
    </div>
  );
}
