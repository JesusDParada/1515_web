'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export interface NewSiteReportFormProps {
  readonly projectId: string;
}

export function NewSiteReportForm({ projectId }: NewSiteReportFormProps) {
  const router = useRouter();
  const [reportNumber, setReportNumber] = useState('1');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [progressPercent, setProgressPercent] = useState('20');
  const [reportDate, setReportDate] = useState('2026-12-23');
  const [published, setPublished] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(undefined);
    setSuccessMessage(undefined);
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          reportNumber: Number(reportNumber),
          title,
          summary,
          progressPercent: Number(progressPercent),
          reportDate,
          published,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(body.error ?? 'Error al crear el reporte.');
        return;
      }
      setTitle('');
      setSummary('');
      setSuccessMessage('Reporte de obra guardado.');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card" style={{ marginTop: '1.75rem' }}>
      <p className="portal-eyebrow" style={{ marginBottom: 0 }}>
        Nuevo reporte
      </p>
      <h2 className="card-title">Cargar avance para clientes</h2>
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="rep-num">Número de reporte</label>
          <input id="rep-num" type="number" min="1" required value={reportNumber} onChange={(e) => setReportNumber(e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="rep-progress">Avance acumulado (%)</label>
          <input id="rep-progress" type="number" min="0" max="100" required value={progressPercent} onChange={(e) => setProgressPercent(e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="rep-date">Fecha</label>
          <input id="rep-date" type="date" required value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
        </div>
      </div>
      <div className="form-field">
        <label htmlFor="rep-title">Título</label>
        <input id="rep-title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="rep-summary">Resumen ejecutivo</label>
        <textarea id="rep-summary" required value={summary} onChange={(e) => setSummary(e.target.value)} />
      </div>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem' }}>
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
        Publicar inmediatamente al portal de clientes
      </label>
      {errorMessage && <div role="alert" className="form-error">{errorMessage}</div>}
      {successMessage && <div role="status" className="form-success">{successMessage}</div>}
      <div>
        <button type="submit" disabled={busy} className="btn-pill btn-pill--primary">
          {busy ? 'Guardando...' : 'Guardar reporte'}
        </button>
      </div>
    </form>
  );
}
