// Movimiento de la 5.0: fundido entre vistas, elemento compartido y ampliación de iconos (como el Dock).
// Todo se apaga con «reducir movimiento» y donde el navegador no sabe hacerlo.
import { flushSync } from 'react-dom';

type WithTransition = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } };
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cambia la vista con un fundido: la de antes se va mientras llega la nueva */
export function crossfade(update: () => void, shared?: Element | null, morph?: 'story' | 'outline'): void {
  const doc = document as WithTransition;
  if (!doc.startViewTransition || reduced()) return update();
  const root = document.documentElement;
  // Texto que se transforma: solo esa zona se funde y se desenfoca; el resto no se mueve
  if (morph) root.dataset.morph = morph;
  // Elemento compartido: lo pulsado crece hasta ser la hoja del guion
  const el = shared instanceof HTMLElement ? shared : null;
  if (el) {
    el.style.viewTransitionName = 'gs-shared';
    root.classList.add('gs-sharing');
  }
  root.classList.add('gs-vt');
  const done = () => {
    root.classList.remove('gs-vt', 'gs-sharing');
    delete root.dataset.morph;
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

/** Lo que nace durante un fundido no repite su entrada: el fundido ya lo trae. Antes, al acabar, se apagaba y volvía a entrar (parpadeo) */
export const markVtBorn = (el: HTMLElement | null): void => {
  if (el && document.documentElement.classList.contains('gs-vt')) el.dataset.vtBorn = '';
};

/** Iconos que crecen al acercar el ratón, con la curva de campana del referente: el más cercano crece más y los vecinos lo acompañan con menos intensidad. Devuelve cómo quitarlo */
export function magnify(
  bar: HTMLElement,
  { sigma = 38, peak = 1.6, selector = ':scope > button, :scope > * > button', origin = 'center', iconOnly = false } = {}
): () => void {
  if (reduced() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return () => undefined;
  // Se buscan en cada movimiento: las vistas aparecen y desaparecen al abrir o cerrar un guion
  const items = () => [...bar.querySelectorAll<HTMLElement>(selector)];
  const move = (e: PointerEvent) => {
    for (const b of items()) {
      const r = b.getBoundingClientRect();
      const d = Math.abs(e.clientX - (r.left + r.width / 2));
      const s = 1 + (peak - 1) * Math.exp(-(d * d) / (2 * sigma * sigma));
      // iconOnly: crece el dibujo, el botón se queda en su sitio y de su tamaño
      const t = (iconOnly && b.querySelector<SVGElement>('svg')) || b;
      t.style.transformOrigin = origin;
      t.style.transform = s > 1.001 ? `scale(${s.toFixed(3)})` : '';
    }
  };
  const leave = () => items().forEach((b) => ((((iconOnly && b.querySelector<SVGElement>('svg')) || b) as HTMLElement | SVGElement).style.transform = ''));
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

/** Lente de cristal del estilo Vidrio: un filtro SVG que abomba el fondo de la tarjeta de Inicio donde está el ratón, con aberración cromática */
export function installLens(): void {
  if (document.getElementById('gs-lens')) return;
  const R = 130;
  // Mapa de desplazamiento: dentro del círculo empuja hacia fuera (rojo = x, verde = y); fuera, gris neutro
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (!g) return;
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const dx = (x - 127.5) / 127.5;
      const dy = (y - 127.5) / 127.5;
      const r = Math.hypot(dx, dy);
      const k = r < 1 ? (1 - r * r) * 0.95 : 0;
      const i = (y * 256 + x) * 4;
      img.data[i] = 128 - 127 * dx * k;
      img.data[i + 1] = 128 - 127 * dy * k;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('style', 'position:absolute;width:0;height:0');
  svg.innerHTML = `<filter id="gs-lens" x="0" y="0" width="100%" height="100%" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
    <feFlood flood-color="rgb(128,128,128)" result="neutral"/>
    <feImage id="gs-lens-map" href="${c.toDataURL()}" x="-999" y="-999" width="${R * 2}" height="${R * 2}" preserveAspectRatio="none" result="lens"/>
    <feComposite in="lens" in2="neutral" operator="over" result="map"/>
    <!-- Aberración cromática: cada canal se desvía un poco distinto, como en un cristal real -->
    <feDisplacementMap in="SourceGraphic" in2="map" scale="132" xChannelSelector="R" yChannelSelector="G" result="dr"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="120" xChannelSelector="R" yChannelSelector="G" result="dg"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="108" xChannelSelector="R" yChannelSelector="G" result="db"/>
    <feColorMatrix in="dr" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
    <feColorMatrix in="dg" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
    <feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
    <feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg"/>
    <feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1"/>
  </filter>`;
  document.body.appendChild(svg);
  const map = svg.querySelector('#gs-lens-map');
  if (!map) return;
  const park = () => map.setAttribute('x', '-999');
  window.addEventListener('pointermove', (e) => {
    if (!document.documentElement.classList.contains('gs-glass')) return;
    const hero = (e.target as Element | null)?.closest?.('.gs-hero');
    if (!hero) return park();
    const b = hero.getBoundingClientRect();
    map.setAttribute('x', String(e.clientX - b.left - R));
    map.setAttribute('y', String(e.clientY - b.top - R));
  });
  document.addEventListener('pointerleave', park);
}
