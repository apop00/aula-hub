import React, { useEffect, useState } from 'react';
import { Clock, Lock, AlertTriangle, CheckCircle2 } from 'lucide-react';

export function formatDeadline(iso) {
  if (!iso) return 'Nessuna scadenza';
  const d = new Date(iso);
  return d.toLocaleString('it-IT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CountdownTimer({
  deadlineAt,
  lockAfterDeadline = false,
  compact = false,
  submitted = false,
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadlineAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [deadlineAt]);

  if (!deadlineAt) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
        <Clock className="w-3.5 h-3.5" />
        Nessuna scadenza
      </span>
    );
  }

  const target = new Date(deadlineAt).getTime();
  const diff = target - now;
  const expired = diff <= 0;

  if (submitted && !expired) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Consegnato in tempo
      </span>
    );
  }

  if (expired) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
          lockAfterDeadline
            ? 'text-rose-700 bg-rose-50 border-rose-200'
            : 'text-amber-700 bg-amber-50 border-amber-200'
        }`}
        title={`Scadenza: ${formatDeadline(deadlineAt)}`}
      >
        {lockAfterDeadline ? (
          <>
            <Lock className="w-3.5 h-3.5" />
            {compact ? 'Scaduto (Bloccato)' : 'Tempo scaduto — Consegna bloccata'}
          </>
        ) : (
          <>
            <AlertTriangle className="w-3.5 h-3.5" />
            {compact ? 'Scaduto (In ritardo)' : 'Scaduto — Consegna in ritardo'}
          </>
        )}
      </span>
    );
  }

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const pad = (n) => String(n).padStart(2, '0');
  const label =
    days > 0
      ? `${days}g ${pad(hours)}h ${pad(mins)}m`
      : `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;

  const isUrgent = diff < 3 * 3600 * 1000; // < 3h
  const isSoon = diff < 24 * 3600 * 1000; // < 24h

  const colorClasses = isUrgent
    ? 'text-rose-700 bg-rose-50 border-rose-200'
    : isSoon
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : 'text-indigo-700 bg-indigo-50 border-indigo-200';

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border tabular-nums ${colorClasses}`}
      title={`Scadenza: ${formatDeadline(deadlineAt)}`}
    >
      <Clock className={`w-3.5 h-3.5 ${isUrgent ? 'animate-pulse' : ''}`} />
      <span>{compact ? label : `Scade tra ${label}`}</span>
    </span>
  );
}
