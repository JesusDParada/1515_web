'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { SubmissionStatus } from '@1515/domain';

export interface SubmissionActionsCardProps {
  readonly submissionId: string;
  readonly status: SubmissionStatus;
  readonly canReview: boolean;
  readonly canPay: boolean;
}

export function SubmissionActionsCard({
  submissionId,
  status,
  canReview,
  canPay,
}: SubmissionActionsCardProps) {
  const router = useRouter();
  const [comment, setComment] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  async function sendReview(decision: 'approved' | 'changes_requested' | 'rejected') {
    setBusy(true);
    setErrorMessage(undefined);
    setMessage(undefined);
    try {
      const response = await fetch(`/api/submissions/${encodeURIComponent(submissionId)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, comment }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(body.error ?? 'Error al registrar la revisión.');
        return;
      }
      setComment('');
      setMessage('Revisión registrada correctamente.');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handlePay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(undefined);
    setMessage(undefined);
    try {
      const response = await fetch(`/api/submissions/${encodeURIComponent(submissionId)}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiptUrl, title: 'Comprobante de pago administrador' }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(body.error ?? 'No se pudo registrar el pago.');
        return;
      }
      setReceiptUrl('');
      setMessage('Pago registrado con comprobante.');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const isReviewable =
    canReview && (status === 'submitted' || status === 'in_review' || status === 'changes_requested');
  const isPayable = canPay && status === 'ready_for_payment';

  if (!isReviewable && !isPayable) {
    return undefined;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', marginTop: '0.6rem' }}>
      {isReviewable && (
        <div className="feedback-entry" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div className="form-field">
            <label htmlFor={`comment-${submissionId}`}>Observación de revisión</label>
            <textarea
              id={`comment-${submissionId}`}
              placeholder="Escribe tu retroalimentación..."
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
            <button
              type="button"
              disabled={busy}
              className="btn-pill btn-pill--primary"
              onClick={() => sendReview('approved')}
            >
              Aprobar
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn-pill btn-pill--ghost"
              onClick={() => sendReview('changes_requested')}
            >
              Pedir ajustes
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn-pill btn-pill--ghost"
              onClick={() => sendReview('rejected')}
            >
              Rechazar
            </button>
          </div>
        </div>
      )}

      {isPayable && (
        <form
          onSubmit={handlePay}
          className="feedback-entry"
          style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
        >
          <div className="form-field">
            <label htmlFor={`receipt-${submissionId}`}>Enlace comprobante de pago (HTTPS)</label>
            <input
              id={`receipt-${submissionId}`}
              type="url"
              required
              placeholder="https://drive.google.com/file/d/..."
              value={receiptUrl}
              onChange={(event) => setReceiptUrl(event.target.value)}
            />
          </div>
          <div>
            <button type="submit" disabled={busy} className="btn-pill btn-pill--primary">
              Registrar pago y comprobante
            </button>
          </div>
        </form>
      )}

      {errorMessage && (
        <div role="alert" className="form-error">
          {errorMessage}
        </div>
      )}
      {message && (
        <div role="status" className="form-success">
          {message}
        </div>
      )}
    </div>
  );
}
