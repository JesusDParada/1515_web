import type { ProjectStatus } from '@1515/database';

const STATUS_LABELS: Readonly<Record<ProjectStatus, string>> = {
  design: 'Diseño',
  construction: 'En obra',
  paused: 'Pausado',
  completed: 'Finalizado',
  cancelled: 'Cancelado',
};

const SIZE_UNITS = ['B', 'KB', 'MB', 'GB'] as const;

const REPORT_DATE_FORMATTER = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < SIZE_UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const formatted = unitIndex === 0 ? Math.round(value).toString() : value.toFixed(1);
  return `${formatted} ${SIZE_UNITS[unitIndex] ?? 'B'}`;
}

export function formatProjectStatus(status: ProjectStatus): string {
  return STATUS_LABELS[status];
}

export function formatReportDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return REPORT_DATE_FORMATTER.format(parsed);
}

export function describeMediaKind(mimeType: string): string {
  if (mimeType.startsWith('image/')) {
    return 'Imagen';
  }
  if (mimeType.startsWith('video/')) {
    return 'Video';
  }
  if (mimeType === 'application/pdf') {
    return 'PDF';
  }
  return 'Documento';
}

export function clampProgress(percent: number): number {
  if (!Number.isFinite(percent)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(percent)));
}
