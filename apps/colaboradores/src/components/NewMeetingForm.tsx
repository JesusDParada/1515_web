'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export interface NewMeetingFormProps {
  readonly projectId: string;
}

export function NewMeetingForm({ projectId }: NewMeetingFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [meetingDate, setMeetingDate] = useState('2026-12-29T10:00');
  const [attendees, setAttendees] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(undefined);
    setSuccessMessage(undefined);
    try {
      const response = await fetch('/api/meetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, title, meetingDate, attendees, notes }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(body.error ?? 'Error al agendar reunión.');
        return;
      }
      setTitle('');
      setAttendees('');
      setNotes('');
      setSuccessMessage('Reunión registrada.');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card" style={{ marginTop: '1.75rem' }}>
      <p className="portal-eyebrow" style={{ marginBottom: 0 }}>
        Reuniones con clientes
      </p>
      <h2 className="card-title">Registrar reunión de diseño</h2>
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="meet-title">Asunto</label>
          <input id="meet-title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="meet-date">Fecha y hora</label>
          <input id="meet-date" type="datetime-local" required value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} />
        </div>
      </div>
      <div className="form-field">
        <label htmlFor="meet-attendees">Asistentes (separados por coma)</label>
        <input id="meet-attendees" type="text" value={attendees} onChange={(e) => setAttendees(e.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="meet-notes">Notas / acuerdos</label>
        <textarea id="meet-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      {errorMessage && <div role="alert" className="form-error">{errorMessage}</div>}
      {successMessage && <div role="status" className="form-success">{successMessage}</div>}
      <div>
        <button type="submit" disabled={busy} className="btn-pill btn-pill--primary">
          {busy ? 'Guardando...' : 'Agendar reunión'}
        </button>
      </div>
    </form>
  );
}
