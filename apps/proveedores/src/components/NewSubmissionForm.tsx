'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export interface NewSubmissionFormProps {
  readonly projectId: string;
}

export function NewSubmissionForm({ projectId }: NewSubmissionFormProps) {
  const router = useRouter();
  const [type, setType] = useState<'quote' | 'invoice'>('invoice');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [driveUrl, setDriveUrl] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(undefined);
    setSuccessMessage(undefined);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          type,
          title,
          amount: Number(amount),
          driveUrl,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(payload.error ?? 'No fue posible radicar el documento.');
        return;
      }

      setTitle('');
      setAmount('');
      setDriveUrl('');
      setSuccessMessage('Radicación registrada correctamente.');
      router.refresh();
    } catch {
      setErrorMessage('Error de conexión al radicar. Intenta nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card" style={{ marginTop: '1.75rem' }}>
      <div>
        <p className="portal-eyebrow">Nueva radicación</p>
        <h2 className="card-title">Radicar cotización o cuenta de cobro</h2>
      </div>

      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="submission-type">Tipo de documento</label>
          <select
            id="submission-type"
            value={type}
            onChange={(event) => setType(event.target.value as 'quote' | 'invoice')}
          >
            <option value="invoice">Cuenta de cobro</option>
            <option value="quote">Cotización</option>
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="submission-amount">Valor (COP)</label>
          <input
            id="submission-amount"
            type="number"
            min="1"
            step="1"
            required
            placeholder="8500000"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="submission-title">Concepto o título</label>
        <input
          id="submission-title"
          type="text"
          required
          placeholder="Corte #2 — Mampostería primer piso"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="submission-drive-url">Enlace del soporte en Google Drive (HTTPS)</label>
        <input
          id="submission-drive-url"
          type="url"
          required
          placeholder="https://drive.google.com/file/d/..."
          value={driveUrl}
          onChange={(event) => setDriveUrl(event.target.value)}
        />
      </div>

      {errorMessage && (
        <div role="alert" className="form-error">
          {errorMessage}
        </div>
      )}
      {successMessage && (
        <div role="status" className="form-success">
          {successMessage}
        </div>
      )}

      <div>
        <button type="submit" disabled={isSubmitting} className="btn-pill btn-pill--primary">
          {isSubmitting ? 'Radicando...' : 'Radicar documento'}
        </button>
      </div>
    </form>
  );
}
