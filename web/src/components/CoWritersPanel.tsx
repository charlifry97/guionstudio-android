// Coguionistas del proyecto abierto: su enlace, renovar, cortar, y sus propuestas fuera del guion.
import { useState, type FormEvent } from 'react';
import { Check, Copy, RefreshCw, UserMinus, UserPlus, X } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { COWRITE_DICT } from '../lib/i18nCowrite';
import { addCoWriter, coWritersOf, cutCoWriter, decidePiece, piecesWaiting, renewCoWriter } from '../lib/coAuthor';
import { keepsDriveAccess, shareCoFolder } from '../lib/coDrive';
import { validEmail } from '../lib/driveSend';
import { cloudDrive, googleSession } from '../lib/googleSession';
import { GOOGLE_DICT, problemText } from '../lib/i18nGoogle';
import { mailbox } from '../lib/mailbox';
import { useLinkErrors } from './LinkDialogs';
import { ModalFrame, btnPrimary, btnSecondary, inputCls } from './Modals';
import type { ProjectDocument } from '../types/guion';

const show = (v: unknown) => (typeof v === 'string' ? v : v === undefined ? '—' : JSON.stringify(v, null, 1));

export function CoWritersPanel({ doc, me, onChange, onClose }: {
  doc: ProjectDocument;
  /** El nombre del autor, como lo verán sus coguionistas */
  me: string;
  onChange: (doc: ProjectDocument) => void;
  onClose: () => void;
}) {
  const { lang } = useI18n();
  const c = COWRITE_DICT[lang];
  const explain = useLinkErrors();
  const g = GOOGLE_DICT[lang];
  const google = googleSession().account();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const writers = coWritersOf(doc);
  const waiting = piecesWaiting(doc);

  const run = async (key: string, job: () => Promise<{ doc: ProjectDocument; url?: string } | ProjectDocument>) => {
    setBusy(key);
    setError('');
    try {
      const got = await job();
      const next = 'projectId' in got ? got : got.doc;
      onChange(next);
      if (!('projectId' in got) && got.url) await navigator.clipboard.writeText(got.url).then(() => setCopied(key), () => undefined);
    } catch (e) {
      setError((e as { code?: string })?.code ? problemText(g, e) : explain(e));
    }
    setBusy('');
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    void run(`+${n}`, async () => {
      const got = await addCoWriter(doc, n, me, mailbox());
      const d = google && email.trim() ? cloudDrive() : null;
      if (!d) return got;
      // El coguionista ya tiene su enlace; si Drive falla se avisa, sin perderlo
      try {
        return { ...got, doc: await shareCoFolder(got.doc, email, d) };
      } catch (e) {
        onChange(got.doc);
        throw e;
      }
    }).then(() => { setName(''); setEmail(''); });
  };
  const copy = (key: string, url: string) => void navigator.clipboard.writeText(url).then(() => setCopied(key), () => undefined);

  return (
    <ModalFrame title={c.title} subtitle={c.intro} onClose={onClose}>
      <div className="flex flex-col gap-4 text-sm">
        {writers.length === 0 && <p className="text-[var(--gs-muted)]">{c.none}</p>}
        <ul className="flex flex-col gap-2">
          {writers.map((w) => {
            const n = w.room.name;
            return (
              <li key={n} className="flex flex-col gap-2 rounded-xl border border-[var(--gs-border)] px-3 py-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold truncate">{n}</span>
                  <span className="text-xs text-[var(--gs-muted)] shrink-0">{w.sent ? c.lastSync(new Date(w.lastSync).toLocaleString(lang)) : c.never}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btnSecondary} onClick={() => copy(n, w.room.url)}>
                    {copied === n ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied === n ? c.copied : c.copy}
                  </button>
                  <button type="button" disabled={!!busy} className={btnSecondary} onClick={() => void run(n, () => renewCoWriter(doc, n, me))}>
                    <RefreshCw className="w-3.5 h-3.5" /> {c.renew}
                  </button>
                  <button type="button" disabled={!!busy} className={btnSecondary} onClick={() => { if (window.confirm(keepsDriveAccess(doc) ? `${c.cutAsk(n)}\n\n${g.cutDrive}` : c.cutAsk(n))) void run(n, () => cutCoWriter(doc, n)); }}>
                    <UserMinus className="w-3.5 h-3.5" /> {c.cut}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <form onSubmit={add} className="flex flex-wrap gap-2">
          <input value={name} maxLength={80} placeholder={c.name} aria-label={c.name} onChange={(e) => setName(e.target.value)} className={`${inputCls} flex-1`} />
          {google && <input type="email" value={email} maxLength={120} placeholder={g.email} aria-label={g.email} onChange={(e) => setEmail(e.target.value)} className={`${inputCls} flex-1`} />}
          <button type="submit" disabled={!!busy || !name.trim() || (!!email.trim() && !validEmail(email))} className={btnPrimary}><UserPlus className="w-3.5 h-3.5" /> {c.add}</button>
        </form>
        {error && <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">{error}</p>}

        <section className="pt-3 border-t border-[var(--gs-border)] flex flex-col gap-2">
          <h3 className="text-xs font-medium">{c.pieces}</h3>
          {waiting.length === 0 && <p className="text-[var(--gs-muted)]">{c.noPieces}</p>}
          {waiting.map((p) => (
            <article key={p.id} className="rounded-xl border border-[var(--gs-border)] px-3 py-2.5 flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium truncate">{p.label}</span>
                <span className="text-xs text-[var(--gs-muted)] shrink-0">{p.by}</span>
              </div>
              {p.clash && <span className="text-xs font-medium text-amber-700 dark:text-amber-300">{c.clash}</span>}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div><span className="text-[var(--gs-muted)]">{c.before}</span><pre className="whitespace-pre-wrap break-words font-sans">{show(p.before)}</pre></div>
                <div><span className="text-[var(--gs-muted)]">{c.after}</span><pre className="whitespace-pre-wrap break-words font-sans">{show(p.after)}</pre></div>
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" className={btnSecondary} onClick={() => onChange(decidePiece(doc, p.id, false))}><X className="w-3.5 h-3.5" /> {c.reject}</button>
                <button type="button" className={btnPrimary} onClick={() => onChange(decidePiece(doc, p.id, true))}><Check className="w-3.5 h-3.5" /> {c.accept}</button>
              </div>
            </article>
          ))}
        </section>
      </div>
    </ModalFrame>
  );
}
