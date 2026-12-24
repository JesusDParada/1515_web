'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export interface LegalDocumentFormProps {
  readonly projects: readonly {
    readonly projectId: string;
    readonly projectName: string;
    readonly clientId: string;
    readonly clientName: string;
  }[];
}

export function LegalDocumentForm({ projects }: LegalDocumentFormProps) {
  const router = useRouter();
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.projectId ?? '');
  const [docType, setDocType] = useState<'contract' | 'addendum' | 'minutes' | 'other'>('contract');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [driveUrl, setDriveUrl] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(undefined);
    setSuccessMessage(undefined);
    const project = projects.find((item) => item.projectId === selectedProjectId);
    try {
      const response = await fetch('/api/legal-documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProjectId,
          projectName: project?.projectName,
          clientId: project?.clientId,
          clientName: project?.clientName,
          docType,
          title,
          summary,
          driveUrl,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(body.error ?? 'Error al registrar documento legal.');
        return;
      }
      setTitle('');
      setSummary('');
      setDriveUrl('');
      setSuccessMessage('Documento legal registrado.');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card" style={{ marginTop: '1.5rem' }}>
      <p className="portal-eyebrow" style={{ marginBottom: 0 }}>
        Archivo legal
      </p>
      <h2 className="card-title">Subir documento legal</h2>
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="leg-project">Proyecto</label>
          <select id="leg-project" value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)}>
            {projects.map((item) => (
              <option key={item.projectId} value={item.projectId}>
                {item.projectName} — {item.clientName}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="leg-type">Tipo legal</label>
          <select id="leg-type" value={docType} onChange={(e) => setDocType(e.target.value as 'contract' | 'addendum' | 'minutes' | 'other')}>
            <option value="contract">Contrato</option>
            <option value="addendum">Otrosí</option>
            <option value="minutes">Acta</option>
            <option value="other">Otro</option>
          </select>
        </div>
      </div>
      <div className="form-field">
        <label htmlFor="leg-title">Título del documento legal</label>
        <input id="leg-title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="leg-url">Enlace en Google Drive (HTTPS)</label>
        <input id="leg-url" type="url" required placeholder="https://drive.google.com/..." value={driveUrl} onChange={(e) => setDriveUrl(e.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="leg-summary">Resumen</label>
        <textarea id="leg-summary" value={summary} onChange={(e) => setSummary(e.target.value)} />
      </div>
      {errorMessage && <div role="alert" className="form-error">{errorMessage}</div>}
      {successMessage && <div role="status" className="form-success">{successMessage}</div>}
      <div>
        <button type="submit" disabled={busy} className="btn-pill btn-pill--primary">
          {busy ? 'Guardando...' : 'Registrar documento legal'}
        </button>
      </div>
    </form>
  );
}
