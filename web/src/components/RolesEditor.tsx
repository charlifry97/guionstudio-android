// El modelo actancial dibujado: seis papeles con sus flechas. Vale para la película y para una escena.
import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { ROLES, addToRole, changesOf, removeFromRole, resetRole, rolesOf } from '../lib/actants';
import { cleanName, type CharacterInfo } from '../lib/characters';
import type { ProjectDocument, Role } from '../types/guion';
import type { Anchor } from './CharacterBox';

/** Lugar de cada papel en el esquema: columna y fila */
const SPOT: Record<Role, string> = {
  sender: 'col-start-1 row-start-2',
  object: 'col-start-3 row-start-2',
  receiver: 'col-start-5 row-start-2',
  helper: 'col-start-1 row-start-4',
  subject: 'col-start-3 row-start-4',
  opponent: 'col-start-5 row-start-4',
};
/** La lista para añadir se abre hacia dentro del esquema */
const PICKER: Record<Role, string> = {
  sender: 'left-0',
  helper: 'left-0',
  object: 'left-1/2 -translate-x-1/2',
  subject: 'left-1/2 -translate-x-1/2',
  receiver: 'right-0',
  opponent: 'right-0',
};

/** Flecha fina que se estira hasta llenar su hueco, a la altura del título de las tarjetas */
function Arrow({ to, className = '' }: { to: 'left' | 'right' | 'up'; className?: string }) {
  if (to === 'up')
    return (
      <span aria-hidden="true" className={`flex flex-col items-center text-[var(--gs-muted)] ${className}`}>
        <svg viewBox="0 0 10 8" className="w-2.5 h-2 shrink-0" fill="currentColor"><path d="M5 0l5 8H0z" /></svg>
        <span className="w-px flex-1 bg-current" />
      </span>
    );
  return (
    <span aria-hidden="true" className={`self-start mt-[13px] h-2.5 flex items-center text-[var(--gs-muted)] ${to === 'left' ? 'flex-row-reverse' : ''} ${className}`}>
      <span className="h-px flex-1 bg-current" />
      <svg viewBox="0 0 8 10" className={`w-2 h-2.5 shrink-0 ${to === 'left' ? 'rotate-180' : ''}`} fill="currentColor"><path d="M8 5L0 10V0z" /></svg>
    </span>
  );
}

export const rectOf = (el: Element): Anchor => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, bottom: r.bottom };
};

/** Cómo se lee quien ocupa un papel; null si su ficha ya no existe */
export const refName = (ref: string, people: CharacterInfo[]): string | null =>
  ref.startsWith('c:') ? (people.find((c) => c.id === ref.slice(2))?.name ?? null) : ref.slice(2);

export function RolesEditor({
  doc,
  people,
  model,
  scene,
  onUpdate,
  onOpenPerson,
}: {
  doc: ProjectDocument;
  people: CharacterInfo[];
  model: string;
  scene?: string;
  onUpdate: (change: (doc: ProjectDocument) => ProjectDocument) => void;
  onOpenPerson: (id: string, anchor: Anchor) => void;
}) {
  const { t } = useI18n();
  const p = t.people;
  const [adding, setAdding] = useState<Role | null>(null);
  const [text, setText] = useState('');
  const roles = rolesOf(doc, model, scene);
  const changed = scene ? changesOf(doc, model, scene) : [];
  const stop = () => {
    setAdding(null);
    setText('');
  };

  const add = (role: Role, who: { character: string } | { text: string }) => {
    onUpdate((d) => addToRole(d, model, role, who, scene));
    stop();
  };

  const card = (role: Role) => {
    const list = roles[role].filter((ref) => refName(ref, people) !== null);
    const here = changed.includes(role);
    const typed = cleanName(text);
    const options = people.filter((c) => !roles[role].includes(`c:${c.id}`) && (!typed || [c.name, ...c.aliases].some((n) => n.includes(typed))));
    const exact = people.find((c) => c.name === typed || c.aliases.includes(typed));
    return (
      <section
        key={role}
        aria-label={p.roles[role]}
        // Sujeto y objeto forman el eje del deseo: se marcan un poco más
        className={`gs-actant ${role === 'subject' || role === 'object' ? 'gs-actant-key border-black/20 dark:border-white/25' : 'border-[var(--gs-border)]'} ${SPOT[role]} relative min-w-0 rounded-xl border bg-[var(--gs-card-bg)] px-2 @lg:px-2.5 pt-2.5 pb-2 flex flex-col gap-2 text-left shadow-[0_1px_2px_rgba(0,0,0,0.05)] ${here ? 'ring-2 ring-[rgb(245,212,9)]' : ''}`}
      >
        <div>
          <h3 className="text-[11px] @2xl:text-xs leading-4 font-bold uppercase tracking-[0.02em] @lg:tracking-[0.06em] break-words">{p.roles[role]}</h3>
          <p className="mt-0.5 text-[11px] @2xl:text-xs leading-snug text-[var(--gs-muted)]">{p.help[role]}</p>
        </div>
        {list.length > 0 && (
          <ul className="flex flex-col gap-1">
            {list.map((ref) => {
              const name = refName(ref, people)!;
              return (
                <li key={ref} className="flex items-center rounded-lg bg-black/[0.045] dark:bg-white/10 text-[11px] @lg:text-xs @2xl:text-sm">
                  {ref.startsWith('c:') ? (
                    <button type="button" className="min-w-0 flex-1 text-left pl-1.5 @lg:pl-2 py-1.5 font-semibold break-words hyphens-auto cursor-pointer hover:underline" onClick={(e) => onOpenPerson(ref.slice(2), rectOf(e.currentTarget))}>
                      {name}
                    </button>
                  ) : (
                    <span className="min-w-0 flex-1 pl-1.5 @lg:pl-2 py-1.5 break-words hyphens-auto">{name}</span>
                  )}
                  <button
                    type="button"
                    aria-label={p.takeOff(name)}
                    title={p.takeOff(name)}
                    onClick={() => onUpdate((d) => removeFromRole(d, model, role, ref, scene))}
                    className="gs-press shrink-0 w-5 @lg:w-7 h-6 @lg:h-7 inline-flex items-center justify-center rounded-md text-[var(--gs-muted)] hover:text-[var(--gs-text)] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <button
          type="button"
          aria-label={`${p.addTo}: ${p.roles[role]}`}
          aria-expanded={adding === role}
          onClick={() => { setText(''); setAdding(role); }}
          className="gs-press mt-auto w-full h-7 rounded-lg border border-dashed border-[var(--gs-border)] inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[var(--gs-muted)] hover:text-[var(--gs-text)] hover:border-black/25 dark:hover:border-white/30 cursor-pointer"
        >
          <Plus className="w-3 h-3 shrink-0" /> {p.addTo}
        </button>
        {here && scene && (
          <p className="flex flex-wrap items-center gap-x-2 text-[11px]">
            <span className="font-semibold">{p.changed}</span>
            <button type="button" className="gs-press underline underline-offset-3 py-1 cursor-pointer" onClick={() => onUpdate((d) => resetRole(d, model, scene, role))}>
              {p.asFilm}
            </button>
          </p>
        )}
        {adding === role && (
          <form
            className={`gs-glass-popover absolute top-6 z-20 w-60 max-w-[80vw] rounded-xl p-2 flex flex-col gap-1 text-left ${PICKER[role]}`}
            onSubmit={(e) => {
              e.preventDefault();
              if (!typed) return stop();
              add(role, exact ? { character: exact.id } : { text });
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) stop();
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Escape') return;
              e.stopPropagation();
              stop();
            }}
          >
            <input
              autoFocus
              value={text}
              maxLength={80}
              placeholder={p.pick}
              aria-label={p.pick}
              onChange={(e) => setText(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-black/5 dark:bg-white/8 border border-[var(--gs-border)] text-sm placeholder:text-[var(--gs-muted)] focus:outline-none focus:ring-2 focus:ring-neutral-500/40"
            />
            {/* Sin quitar el foco al campo: si no, la lista se cerraría antes del clic */}
            <div className="max-h-48 overflow-y-auto overflow-x-hidden flex flex-col" onMouseDown={(e) => e.preventDefault()}>
              {typed && !exact && (
                <button type="submit" className="gs-menu-item text-left rounded-lg px-2.5 py-2 text-xs hover:bg-black/8 dark:hover:bg-white/10 cursor-pointer">
                  {p.addIdea(text.trim())}
                </button>
              )}
              {options.map((c) => (
                <button key={c.id} type="button" onClick={() => add(role, { character: c.id })} className="gs-menu-item text-left rounded-lg px-2.5 py-2 text-xs font-semibold hover:bg-black/8 dark:hover:bg-white/10 cursor-pointer">
                  {c.name}
                </button>
              ))}
            </div>
          </form>
        )}
      </section>
    );
  };

  const axis = 'text-[11px] @2xl:text-xs uppercase tracking-[0.06em] text-[var(--gs-muted)]';
  return (
    <div className="@container pb-24">
      <div className="max-w-3xl mx-auto grid grid-cols-[minmax(0,1fr)_0.9rem_minmax(0,1fr)_0.9rem_minmax(0,1fr)] @lg:grid-cols-[minmax(0,1fr)_2.25rem_minmax(0,1fr)_2.25rem_minmax(0,1fr)]">
        <p className={`${axis} col-span-5 row-start-1 justify-self-center w-2/3 text-center border-b border-[var(--gs-border)] pb-1.5 mb-3`}>
          <span>{p.axes[0]}</span>
        </p>
        {ROLES.map(card)}
        <Arrow to="right" className="col-start-2 row-start-2" />
        <Arrow to="right" className="col-start-4 row-start-2" />
        <Arrow to="up" className="col-start-3 row-start-3 h-12 my-1.5 justify-self-center" />
        <p className={`${axis} col-start-4 col-span-2 row-start-3 self-center pl-2`}>{p.axes[1]}</p>
        <Arrow to="right" className="col-start-2 row-start-4" />
        <Arrow to="left" className="col-start-4 row-start-4" />
        <p className={`${axis} col-span-5 row-start-5 justify-self-center w-2/3 text-center border-t border-[var(--gs-border)] pt-1.5 mt-3`}>{p.axes[2]}</p>
      </div>
    </div>
  );
}
