// Guía de uso: un foco sobre cada parte del programa y uno de los tres personajes que la explica.
import { useEffect, useLayoutEffect, useState } from 'react';
import { useI18n } from '../contexts/I18nContext';
import { GUIDE_DICT, GUIDE_STEPS } from '../lib/guide';
import { GuideCharacter } from './GuideCharacter';
import { btnPrimary, btnSecondary } from './Modals';

type Box = { top: number; left: number; width: number; height: number } | null;
const PAD = 8;

export function Guide({ onClose }: { onClose: () => void }) {
  const { lang } = useI18n();
  const d = GUIDE_DICT[lang];
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box>(null);
  const [typed, setTyped] = useState(0);
  const step = GUIDE_STEPS[i];
  const text = d.steps[i];
  const last = i === GUIDE_STEPS.length - 1;

  // Dónde está lo que se señala (si no se ve, el paso va en el centro)
  useLayoutEffect(() => {
    const measure = () => {
      const el = step.target ? document.querySelector<HTMLElement>(step.target) : null;
      const r = el?.getBoundingClientRect();
      setBox(r && r.width > 0 && r.height > 0 ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [step]);

  // El personaje «habla» mientras aparece el texto
  useEffect(() => {
    setTyped(0);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setTyped(text.length);
    const id = window.setInterval(() => setTyped((n) => (n >= text.length ? (window.clearInterval(id), n) : n + 2)), 18);
    return () => window.clearInterval(id);
  }, [text]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // Intro ya lo recoge el botón con el foco
      if (e.key === 'ArrowRight') (last ? onClose() : setI((n) => n + 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [last, onClose]);

  // La burbuja va debajo de lo señalado, o encima si no cabe; sin foco, en el centro
  const below = box ? box.top + box.height + 220 < window.innerHeight : true;
  const bubble: React.CSSProperties = box
    ? { position: 'fixed', left: Math.min(Math.max(12, box.left), window.innerWidth - 372), ...(below ? { top: box.top + box.height + 12 } : { bottom: window.innerHeight - box.top + 12 }) }
    : { position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' };

  return (
    <div className="gs-guide fixed inset-0 z-[200]" role="dialog" aria-modal="true" aria-label={d.menu}>
      {/* Foco: todo oscuro menos lo que se explica */}
      {box ? (
        <div className="gs-guide-spot fixed rounded-xl pointer-events-none" style={{ ...box, boxShadow: '0 0 0 9999px rgba(12, 14, 20, 0.62)' }} />
      ) : (
        <div className="fixed inset-0 bg-[rgba(12,14,20,0.62)]" />
      )}
      <div style={bubble} className="gs-guide-bubble w-[min(360px,calc(100vw-24px))] rounded-2xl bg-[var(--gs-popover-bg)] text-[var(--gs-text)] border border-[var(--gs-border)] shadow-2xl p-4 flex flex-col gap-3">
        <div className="flex items-end gap-3">
          {last || i === 0 ? (
            <div className="flex -space-x-3">
              {(['circle', 'square', 'triangle'] as const).map((w) => <GuideCharacter key={w} who={w} talking={typed < text.length} size={52} label={d.names[w]} />)}
            </div>
          ) : (
            <GuideCharacter who={step.who} talking={typed < text.length} label={d.names[step.who]} />
          )}
          <span className="text-xs font-semibold text-[var(--gs-muted)]">{i === 0 || last ? `${d.names.circle}, ${d.names.square}, ${d.names.triangle}` : d.names[step.who]}</span>
        </div>
        <p className="text-sm leading-relaxed min-h-[3.5rem]" aria-live="polite">
          {text.slice(0, typed)}
        </p>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 mr-auto" aria-hidden="true">
            {GUIDE_STEPS.map((_, n) => <span key={n} className={`w-1.5 h-1.5 rounded-full ${n === i ? 'bg-[var(--gs-text)]' : 'bg-[var(--gs-border)]'}`} />)}
          </div>
          {!last && <button type="button" className="text-xs underline underline-offset-2 text-[var(--gs-muted)] cursor-pointer" onClick={onClose}>{d.skip}</button>}
          {i > 0 && <button type="button" className={btnSecondary} onClick={() => setI(i - 1)}>{d.back}</button>}
          <button type="button" autoFocus className={btnPrimary} onClick={() => (last ? onClose() : setI(i + 1))}>{last ? d.done : d.next}</button>
        </div>
      </div>
    </div>
  );
}
