'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export interface NewGanttTaskFormProps {
  readonly projectId: string;
  readonly defaultAssigneeId: string;
}

export function NewGanttTaskForm({ projectId, defaultAssigneeId }: NewGanttTaskFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [phase, setPhase] = useState<'design' | 'construction'>('design');
  const [assigneeId, setAssigneeId] = useState(defaultAssigneeId);
  const [plannedStart, setPlannedStart] = useState('2026-12-20');
  const [plannedEnd, setPlannedEnd] = useState('2026-12-30');
  const [actualStart, setActualStart] = useState('');
  const [actualEnd, setActualEnd] = useState('');
  const [progressPercent, setProgressPercent] = useState('0');
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(undefined);
    setSuccessMessage(undefined);
    try {
      const response = await fetch('/api/schedule/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          phase,
          title,
          assigneeId,
          plannedStart,
          plannedEnd,
          actualStart: actualStart || undefined,
          actualEnd: actualEnd || undefined,
          progressPercent: Number(progressPercent),
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(body.error ?? 'No fue posible crear la tarea.');
        return;
      }
      setTitle('');
      setActualStart('');
      setActualEnd('');
      setProgressPercent('0');
      setSuccessMessage('Tarea agregada al cronograma Gantt.');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card" style={{ marginTop: '1.75rem' }}>
      <p className="portal-eyebrow" style={{ marginBottom: 0 }}>
        Nueva actividad
      </p>
      <h2 className="card-title">Agregar tarea al cronograma</h2>
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="task-title">Actividad</label>
          <input
            id="task-title"
            type="text"
            required
            placeholder="Planos constructivos finales"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="task-phase">Fase</label>
          <select
            id="task-phase"
            value={phase}
            onChange={(event) => setPhase(event.target.value as 'design' | 'construction')}
          >
            <option value="design">Diseño</option>
            <option value="construction">Obra</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="task-assignee">Responsable (ID)</label>
          <input
            id="task-assignee"
            type="text"
            required
            value={assigneeId}
            onChange={(event) => setAssigneeId(event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="task-progress">Avance (%)</label>
          <input
            id="task-progress"
            type="number"
            min="0"
            max="100"
            value={progressPercent}
            onChange={(event) => setProgressPercent(event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="task-planned-start">Inicio planeado</label>
          <input
            id="task-planned-start"
            type="date"
            required
            value={plannedStart}
            onChange={(event) => setPlannedStart(event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="task-planned-end">Fin planeado</label>
          <input
            id="task-planned-end"
            type="date"
            required
            value={plannedEnd}
            onChange={(event) => setPlannedEnd(event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="task-actual-start">Inicio real (opcional)</label>
          <input
            id="task-actual-start"
            type="date"
            value={actualStart}
            onChange={(event) => setActualStart(event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="task-actual-end">Fin real (opcional)</label>
          <input
            id="task-actual-end"
            type="date"
            value={actualEnd}
            onChange={(event) => setActualEnd(event.target.value)}
          />
        </div>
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
        <button type="submit" disabled={busy} className="btn-pill btn-pill--primary">
          {busy ? 'Guardando...' : 'Agregar tarea Gantt'}
        </button>
      </div>
    </form>
  );
}
