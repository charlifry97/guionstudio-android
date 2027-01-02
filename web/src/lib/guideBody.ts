// El cuerpo de Rec, Stop y Play: gominolas. Las imágenes de src/assets/guide las calcula web/vidrio.mjs (rama de la web):
// el cuerpo, con un 15 % de transparencia, y su relieve. Aquí se añade en vivo la luz que da cada elemento de la pantalla.
import type { GuideWho } from './guide';
import circleBody from '../assets/guide/circle-cuerpo.png';
import circleRelief from '../assets/guide/circle-relieve.png';
import squareBody from '../assets/guide/square-cuerpo.png';
import squareRelief from '../assets/guide/square-relieve.png';
import triangleBody from '../assets/guide/triangle-cuerpo.png';
import triangleRelief from '../assets/guide/triangle-relieve.png';

/** Color, silueta (en una caja de 100), altura de ojos y boca, separación de los ojos, tamaño de la cara, párpado y su borde */
export const BODY: Record<GuideWho, { color: string; path: string; eyeY: number; mouthY: number; gap: number; size: number; lid: string; deep: string }> = {
  circle: { color: '#cb0f10', path: 'M50 3A47 47 0 0 1 50 97A47 47 0 0 1 50 3Z', eyeY: 40, mouthY: 68, gap: 15, size: 1, lid: '#a30c0d', deep: '#5c0006' },
  square: { color: '#015cab', path: 'M28 3H72Q97 3 97 28V72Q97 97 72 97H28Q3 97 3 72V28Q3 3 28 3Z', eyeY: 38, mouthY: 70, gap: 15, size: 1, lid: '#014681', deep: '#00234f' },
  triangle: { color: '#f5d409', path: 'M39 13Q50 -7 61 13L96 77Q106 97 84 97H16Q-6 97 4 77Z', eyeY: 64, mouthY: 81, gap: 12, size: 0.88, lid: '#d8ba00', deep: '#8a5200' },
};
export const BODY_PX = 208;
/** Los ocho lados de los que llega la luz */
export const SIDES = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const);

interface Gummy { body: Uint8ClampedArray; on: number[]; inner: Float32Array; rim: Float32Array; base: number[] }
const IMAGES: Record<GuideWho, [string, string]> = { circle: [circleBody, circleRelief], square: [squareBody, squareRelief], triangle: [triangleBody, triangleRelief] };
const gummies: Partial<Record<GuideWho, Gummy>> = {};
let loading: Promise<void> | null = null;

const pixels = async (url: string) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = BODY_PX;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, BODY_PX, BODY_PX);
  return g.getImageData(0, 0, BODY_PX, BODY_PX).data;
};

/** Prepara las tres gominolas: una vez, la primera que se abre la guía */
export const loadBodies = (): Promise<void> =>
  (loading ??= Promise.all(
    (Object.keys(IMAGES) as GuideWho[]).map(async (who) => {
      const [body, relief] = await Promise.all(IMAGES[who].map(pixels));
      const on: number[] = [];
      for (let i = 0; i < BODY_PX * BODY_PX; i++) if (body[i * 4 + 3]) on.push(i);
      // Por punto y lado: cuánta luz llega por dentro (se apaga con lo que recorre) y cuánta rebota en la superficie
      const inner = new Float32Array(on.length * 8);
      const rim = new Float32Array(on.length * 8);
      on.forEach((i, n) =>
        SIDES.forEach(([dx, dy], k) => {
          let d = 0;
          for (let x = i % BODY_PX, y = (i / BODY_PX) | 0; d < 90; d += 6) {
            x += dx * 6;
            y += dy * 6;
            if (x < 0 || y < 0 || x >= BODY_PX || y >= BODY_PX || relief[((y | 0) * BODY_PX + (x | 0)) * 4 + 2] < 2) break;
          }
          const nx = relief[i * 4] / 127.5 - 1;
          const ny = relief[i * 4 + 1] / 127.5 - 1;
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          const facing = Math.max(0, nx * dx + ny * dy);
          inner[n * 8 + k] = 0.17 * Math.exp(-d / 42) * (0.35 + 0.65 * facing);
          rim[n * 8 + k] = 0.26 * facing * facing * (1 - nz) ** 2;
        }),
      );
      gummies[who] = { body, on, inner, rim, base: BODY[who].color.match(/\w\w/g)!.map((h) => 0.3 + 0.7 * Math.sqrt(parseInt(h, 16) / 255)) };
    }),
  ).then(
    () => undefined,
    () => {
      // Sin las imágenes, el cuerpo sale liso (paintBody); se vuelve a intentar la próxima vez
      loading = null;
    },
  ));

/** Pinta el cuerpo con ocho luces de color (rojo, verde y azul de 0 a 1, seguidos) */
export function paintBody(canvas: HTMLCanvasElement, who: GuideWho, lights: Float32Array) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const gummy = gummies[who];
  if (!gummy) {
    const k = BODY_PX / 104;
    g.setTransform(k, 0, 0, k, 2 * k, 2 * k);
    g.fillStyle = BODY[who].color;
    g.fill(new Path2D(BODY[who].path));
    g.setTransform(1, 0, 0, 1, 0, 0);
    return;
  }
  const { body, on, inner, rim, base } = gummy;
  const out = g.createImageData(BODY_PX, BODY_PX);
  const o = out.data;
  for (let n = 0; n < on.length; n++) {
    const i = on[n] * 4;
    const a = body[i + 3] / 255;
    let r = 0, v = 0, z = 0, R = 0, V = 0, Z = 0, s = 0;
    for (let k = 0, e = n * 8; k < 8; k++, e++) {
      const d = inner[e], b = rim[e], x = lights[k * 3], y = lights[k * 3 + 1], w = lights[k * 3 + 2];
      r += d * x; v += d * y; z += d * w;
      R += b * x; V += b * y; Z += b * w;
      s += b;
    }
    o[i] = 255 - (255 - body[i] * 0.94) * Math.max(0, 1 - r * base[0] - R);
    o[i + 1] = 255 - (255 - body[i + 1] * 0.94) * Math.max(0, 1 - v * base[1] - V);
    o[i + 2] = 255 - (255 - body[i + 2] * 0.94) * Math.max(0, 1 - z * base[2] - Z);
    o[i + 3] = 255 * (a + (1 - a) * Math.min(1, s) * (a > 0.8 ? 1 : 0));
  }
  g.putImageData(out, 0, 0);
}

export type Rgb = readonly [number, number, number];
const known = new Map<string, readonly [number, number, number, number]>();
let pen: CanvasRenderingContext2D | null = null;
/** Cualquier color de CSS (también oklch o color-mix), a rojo, verde, azul y opacidad de 0 a 1 */
function parse(css: string) {
  const had = known.get(css);
  if (had) return had;
  pen ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = '#0000';
  pen.fillStyle = css;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
  const c = [r / 255, g / 255, b / 255, a / 255] as const;
  known.set(css, c);
  return c;
}
/** El color que se ve en un punto de la pantalla, sin contar la guía */
export function colourAt(x: number, y: number, skip: Element): Rgb {
  const px = Math.max(1, Math.min(window.innerWidth - 2, x));
  const py = Math.max(1, Math.min(window.innerHeight - 2, y));
  for (const e of document.elementsFromPoint(px, py)) {
    if (skip.contains(e)) continue;
    if (e.matches('iframe, img, canvas, video')) return [0.94, 0.93, 0.9];
    const c = parse(getComputedStyle(e).backgroundColor);
    if (c[3] >= 0.5) return [c[0], c[1], c[2]];
  }
  return [1, 1, 1];
}
