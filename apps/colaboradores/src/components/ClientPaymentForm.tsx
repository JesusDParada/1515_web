'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export interface ClientPaymentFormProps {
  readonly projectId: string;
  readonly receivables: readonly { readonly id: string; readonly description: string }[];
}

export function ClientPaymentForm({ projectId, receivables }: ClientPaymentFormProps) {
  const router = useRouter();
  const [receivableId, setReceivableId] = useState(receivables[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState('2026-12-23');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(undefined);
    setSuccessMessage(undefined);
    try {
      const response = await fetch('/api/client-payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          receivableId,
          amount: Number(amount),
          paymentDate,
          receiptUrl,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setErrorMessage(body.error ?? 'Error al registrar soporte de pago.');
        return;
      }
      setAmount('');
      setReceiptUrl('');
      setSuccessMessage('Pago de cliente registrado con soporte.');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="feedback-entry" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <p className="portal-eyebrow" style={{ marginBottom: 0 }}>
        Subir soporte de pago
      </p>
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor={`rec-${projectId}`}>Concepto</label>
          <select id={`rec-${projectId}`} value={receivableId} onChange={(e) => setReceivableId(e.target.value)}>
            {receivables.map((item) => (
              <option key={item.id} value={item.id}>
                {item.description}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor={`amt-${projectId}`}>Valor abonado (COP)</label>
          <input id={`amt-${projectId}`} type="number" min="1" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor={`pdate-${projectId}`}>Fecha de pago</label>
          <input id={`pdate-${projectId}`} type="date" required value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor={`purl-${projectId}`}>Soporte en Drive (HTTPS)</label>
          <input id={`purl-${projectId}`} type="url" required placeholder="https://drive.google.com/..." value={receiptUrl} onChange={(e) => setReceiptUrl(e.target.value)} />
        </div>
      </div>
      {errorMessage && <div role="alert" className="form-error">{errorMessage}</div>}
      {successMessage && <div role="status" className="form-success">{successMessage}</div>}
      <div>
        <button type="submit" disabled={busy} className="btn-pill btn-pill--primary">
          {busy ? 'Registrando...' : 'Registrar pago cliente'}
        </button>
      </div>
    </form>
  );
}
