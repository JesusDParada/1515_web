import type { ReviewDecision, SubmissionStatus, SubmissionType } from '@1515/domain';

const COP_FORMATTER = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const TYPE_LABELS: Readonly<Record<SubmissionType, string>> = {
  quote: 'Cotización',
  invoice: 'Cuenta de cobro',
};

const STATUS_LABELS: Readonly<Record<SubmissionStatus, string>> = {
  submitted: 'Radicada',
  in_review: 'En revisión',
  changes_requested: 'Ajustes solicitados',
  ready_for_payment: 'Lista para pago',
  paid: 'Pagada',
  rejected: 'Rechazada',
};

const DECISION_LABELS: Readonly<Record<ReviewDecision, string>> = {
  pending: 'Pendiente',
  approved: 'Aprobada',
  changes_requested: 'Ajustes solicitados',
  rejected: 'Rechazada',
};

export function formatCurrencyCop(amount: number): string {
  return COP_FORMATTER.format(Number.isFinite(amount) ? amount : 0);
}

export function formatSubmissionType(type: SubmissionType): string {
  return TYPE_LABELS[type];
}

export function formatSubmissionStatus(status: SubmissionStatus): string {
  return STATUS_LABELS[status];
}

export function formatReviewDecision(decision: ReviewDecision): string {
  return DECISION_LABELS[decision];
}
