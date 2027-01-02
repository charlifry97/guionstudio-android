// Movimiento de la 5.0: fundido entre vistas, elemento compartido y ampliación de iconos (como el Dock).
// Todo se apaga con «reducir movimiento» y donde el navegador no sabe hacerlo.
import { flushSync } from 'react-dom';

type WithTransition = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } };
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cambia la vista con un fundido: la de antes se va mientras llega la nueva */
export function crossfade(update: () => void, shared?: Element | null): void {
  const doc = document as WithTransition;
  if (!doc.startViewTransition || reduced()) return update();
  const root = document.documentElement;
  // Elemento compartido: lo pulsado crece hasta ser la hoja del guion
  const el = shared instanceof HTMLElement ? shared : null;
  if (el) {
    el.style.viewTransitionName = 'gs-shared';
    root.classList.add('gs-sharing');
  }
  root.classList.add('gs-vt');
  const done = () => {
    root.classList.remove('gs-vt', 'gs-sharing');
    if (el) el.style.viewTransitionName = '';
  };
  try {
    const t = doc.startViewTransition(() => {
      flushSync(update);
      // En el estado nuevo, el nombre pasa a la hoja
      if (el) el.style.viewTransitionName = '';
    });
    void t.finished.then(done, done);
  } catch {
    done();
    update();
  }
}

/** Iconos que crecen al acercar el ratón, con la curva de campana del referente: el más cercano crece más y los vecinos lo acompañan con menos intensidad. Devuelve cómo quitarlo */
export function magnify(bar: HTMLElement, { sigma = 38, peak = 1.6 } = {}): () => void {
  if (reduced() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return () => undefined;
  const items = () => [...bar.querySelectorAll<HTMLElement>(':scope > button, :scope > * > button')];
  const move = (e: PointerEvent) => {
    for (const b of items()) {
      const r = b.getBoundingClientRect();
      const d = Math.abs(e.clientX - (r.left + r.width / 2));
      // shortcut: tope ×1,6 en vez del ×1,78 del reel, para que el icono no se salga de la barra de 48 px
      const s = 1 + (peak - 1) * Math.exp(-(d * d) / (2 * sigma * sigma));
      b.style.transform = s > 1.001 ? `scale(${s.toFixed(3)})` : '';
    }
  };
  const leave = () => items().forEach((b) => (b.style.transform = ''));
  bar.addEventListener('pointermove', move);
  bar.addEventListener('pointerleave', leave);
  bar.classList.add('gs-dock');
  return () => {
    bar.removeEventListener('pointermove', move);
    bar.removeEventListener('pointerleave', leave);
    bar.classList.remove('gs-dock');
    leave();
  };
}
