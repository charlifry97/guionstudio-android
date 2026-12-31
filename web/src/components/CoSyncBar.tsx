// Barra fina bajo las pestañas en un proyecto con coescritura: cómo está y el botón Sincronizar.
import { RefreshCw, Users } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { COWRITE_DICT } from '../lib/i18nCowrite';
import type { CoStatus } from '../lib/coSync';

export function CoSyncBar({ status, busy, onSync, onPeople }: { status: CoStatus; busy: boolean; onSync: () => void; onPeople?: () => void }) {
  const { lang } = useI18n();
  const c = COWRITE_DICT[lang];
  if (status.kind === 'none') return null;
  const text =
    status.kind === 'waiting' ? c.status.waiting(status.count, status.who.join(', '))
      : status.kind === 'ok' ? c.status.ok
        : status.kind === 'too-big' ? c.status.tooBig
          : status.kind === 'closed' ? c.status.closed
            : status.kind === 'gone' ? c.status.gone
              : c.status.offline;
  const alert = status.kind !== 'ok' && status.kind !== 'waiting';
  return (
    <div role="status" className={`shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-1.5 text-xs border-b border-[var(--gs-border)] ${alert ? 'bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100' : 'bg-violet-100 text-violet-950 dark:bg-violet-950 dark:text-violet-100'}`}>
      <span className="flex-1 min-w-[10rem]">{text}</span>
      {onPeople && (
        <button type="button" className="gs-press h-7 px-2 rounded-md inline-flex items-center gap-1.5 underline underline-offset-2 cursor-pointer" onClick={onPeople}>
          <Users className="w-3.5 h-3.5" /> {c.title}
        </button>
      )}
      {status.kind !== 'closed' && (
        <button type="button" disabled={busy} className="gs-press h-7 px-3 rounded-md inline-flex items-center gap-1.5 font-semibold bg-violet-950 text-violet-50 dark:bg-violet-100 dark:text-violet-950 cursor-pointer disabled:opacity-60" onClick={onSync}>
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin motion-reduce:animate-none' : ''}`} /> {busy ? c.syncing : c.sync}
        </button>
      )}
    </div>
  );
}
