'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export interface ResubmitFormProps {
  readonly submissionId: string;
  readonly projectId: string;
}

export function ResubmitForm({ submissionId, projectId }: ResubmitFormProps) {
  const router = useRouter();
  const [driveUrl, setDriveUrl] = useState('');
  const [note, setNote] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(undefined);
    setSuccessMessage(undefined);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/submissions/${encodeURIComponent(submissionId)}/resubmit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, driveUrl, note }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(payload.error ?? 'No fue posible re-radicar el documento.');
        return;
      }

      setDriveUrl('');
      setNote('');
      setSuccessMessage('Documento re-radicado y enviado nuevamente a revisión.');
      router.replace(
        `/obras/${encodeURIComponent(projectId)}/radicaciones/${encodeURIComponent(submissionId)}?resubmitted=1`
      );
      router.refresh();
    } catch {
      setErrorMessage('Error de conexión. Intenta nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card" style={{ marginTop: '1.75rem' }}>
      <div>
        <p className="portal-eyebrow">Ajustes solicitados</p>
        <h2 className="card-title">Re-radicar soporte corregido</h2>
      </div>

      <div className="form-field">
        <label htmlFor="resubmit-drive-url">Nuevo enlace en Google Drive (HTTPS)</label>
        <input
          id="resubmit-drive-url"
          type="url"
          required
          placeholder="https://drive.google.com/file/d/..."
          value={driveUrl}
          onChange={(event) => setDriveUrl(event.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="resubmit-note">Nota de respuesta</label>
        <textarea
          id="resubmit-note"
          required
          placeholder="Describe los ajustes realizados para el residente y contadora..."
          value={note}
          onChange={(event) => setNote(event.target.value)}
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
          {isSubmitting ? 'Enviando...' : 'Re-radicar documento'}
        </button>
      </div>
    </form>
  );
}
