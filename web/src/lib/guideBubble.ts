// La pompa de jabón en la que hablan, con la gota que se le queda pegada: una sola figura, dibujada de una vez.
import { clamp, type Rect } from './guideMoves';
import type { Rgb } from './guideBody';

/** Cuánto sale el lienzo de la pompa por cada lado, y el radio de sus esquinas */
export const MARGIN = 72;
export const ROUND = 36;
/** Dónde se abomba (x, y), hacia dónde (nx, ny), media base y lo que sale */
export interface Bulge { x: number; y: number; nx: number; ny: number; foot: number; out: number }

const FILM = [[0, 224, 255], [255, 70, 190], [255, 214, 60], [120, 100, 255]].map((c) => c.map((v) => v / 255));
const SAMPLES = 20;
/** Los puntos del borde desde los que se mira lo de alrededor */
export const rimPoints = (w: number, h: number) =>
  Array.from({ length: SAMPLES }, (_, i) => {
    const d = (i / SAMPLES) * 2 * (w + h);
    const [x, y, nx, ny] = d < w ? [d, 0, 0, -1] : d < w + h ? [w, d - w, 1, 0] : d < 2 * w + h ? [2 * w + h - d, h, 0, 1] : [0, 2 * (w + h) - d, -1, 0];
    return { x, y, nx, ny };
  });

function outline(w: number, h: number, g: Bulge | null) {
  const p = new Path2D();
  const R = Math.min(ROUND, w / 2, h / 2);
  const bump = (nx: number, ny: number) => {
    if (!g || g.out < 0.5 || g.nx !== nx || g.ny !== ny) return;
    const k = g.foot, a = g.out;
    const q = (u: number, s: number): [number, number] => [g.x - u * ny + s * nx, g.y + u * nx + s * ny];
    p.lineTo(...q(-k, 0));
    p.bezierCurveTo(...q(-k * 0.52, 0), ...q(-k * 0.62, a), ...q(0, a));
    p.bezierCurveTo(...q(k * 0.62, a), ...q(k * 0.52, 0), ...q(k, 0));
  };
  p.moveTo(R, 0);
  bump(0, -1);
  p.arcTo(w, 0, w, R, R);
  bump(1, 0);
  p.arcTo(w, h, w - R, h, R);
  bump(0, 1);
  p.arcTo(0, h, 0, h - R, R);
  bump(-1, 0);
  p.arcTo(0, 0, R, 0, R);
  p.closePath();
  return p;
}

let film: HTMLCanvasElement | null = null;
let rim: HTMLCanvasElement | null = null;
/** `W` × `H`, la tarjeta entera; `w` × `h`, lo que mide ahora la pompa; `around`, los colores de alrededor en cada rimPoints */
export function paintBubble(c: HTMLCanvasElement, W: number, H: number, w: number, h: number, g: Bulge | null, around: Rgb[], now: number, sharp = 1.5) {
  film ??= document.createElement('canvas');
  rim ??= document.createElement('canvas');
  const fw = Math.ceil(W) + 2 * MARGIN;
  const fh = Math.ceil(H) + 2 * MARGIN;
  const K = Math.min(window.devicePixelRatio || 1, sharp);
  const cw = Math.round(fw * K);
  const ch = Math.round(fh * K);
  for (const e of [c, rim])
    if (e.width !== cw || e.height !== ch) {
      e.width = cw;
      e.height = ch;
    }
  c.style.width = `${fw}px`;
  c.style.height = `${fh}px`;
  const l = c.getContext('2d');
  const b = rim.getContext('2d');
  const q = film.getContext('2d');
  if (!l || !b || !q) return;
  // El reflejo y la irisación del jabón, en una tela pequeña: al ampliarla queda difusa
  const STEP = 14;
  const tw = Math.ceil(fw / STEP);
  const th = Math.ceil(fh / STEP);
  if (film.width !== tw || film.height !== th) {
    film.width = tw;
    film.height = th;
  }
  const m = q.createImageData(tw, th);
  const points = rimPoints(w, h);
  for (let j = 0, o = 0; j < th; j++)
    for (let i = 0; i < tw; i++, o += 4) {
      const x = (i + 0.5) * STEP - MARGIN;
      const y = (j + 0.5) * STEP - MARGIN;
      let s = 0, R = 0, G = 0, B = 0;
      for (let k = 0; k < points.length; k++) {
        const p = points[k];
        const e = 1 / ((x - p.x) ** 2 + (y - p.y) ** 2 + 300) ** 1.5;
        s += e;
        R += e * around[k][0];
        G += e * around[k][1];
        B += e * around[k][2];
      }
      const f = ((((Math.atan2(y / h - 0.5, x / w - 0.5) / 2 / Math.PI + now / 9000) % 1) + 1) % 1) * 4;
      const A = FILM[f | 0];
      const C = FILM[((f | 0) + 1) % 4];
      const u = f % 1;
      m.data[o] = 255 * ((0.42 * R) / s + 0.58 * (A[0] + (C[0] - A[0]) * u)) + 52;
      m.data[o + 1] = 255 * ((0.42 * G) / s + 0.58 * (A[1] + (C[1] - A[1]) * u)) + 52;
      m.data[o + 2] = 255 * ((0.42 * B) / s + 0.58 * (A[2] + (C[2] - A[2]) * u)) + 52;
      m.data[o + 3] = 255;
    }
  q.putImageData(m, 0, 0);
  const shape = outline(w, h, g);
  const outside = new Path2D();
  outside.rect(-MARGIN, -MARGIN, fw, fh);
  outside.addPath(shape);
  // El canto: un trazo difuso por dentro y otro fino, teñidos con la tela
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.globalCompositeOperation = 'source-over';
  b.clearRect(0, 0, cw, ch);
  b.setTransform(K, 0, 0, K, MARGIN * K, MARGIN * K);
  b.save();
  b.clip(shape);
  b.shadowColor = '#000';
  b.shadowBlur = 20 * K;
  b.fill(outside, 'evenodd');
  b.shadowBlur = 8 * K;
  b.globalAlpha = 0.6;
  b.fill(outside, 'evenodd');
  b.restore();
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.globalCompositeOperation = 'source-in';
  b.imageSmoothingQuality = 'high';
  b.drawImage(film, 0, 0, tw * STEP * K, th * STEP * K);
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.clearRect(0, 0, cw, ch);
  l.setTransform(K, 0, 0, K, MARGIN * K, MARGIN * K);
  // Detrás puede haber texto del programa: el cristal es oscuro para que lo que dicen se lea siempre
  l.save();
  l.shadowColor = 'rgba(0, 0, 0, 0.45)';
  l.shadowBlur = 30 * K;
  l.shadowOffsetY = 14 * K;
  l.fillStyle = 'rgba(8, 20, 40, 0.86)';
  l.fill(shape);
  l.restore();
  l.save();
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.globalAlpha = 0.92;
  l.drawImage(rim, 0, 0);
  l.restore();
  // Los brillos húmedos
  l.save();
  l.clip(shape);
  const shine = (x: number, y: number, rx: number, ry: number, f: number) => {
    l.save();
    l.translate(x, y);
    l.scale(rx, ry);
    const d = l.createRadialGradient(0, 0, 0, 0, 0, 1);
    d.addColorStop(0, `rgba(255, 255, 255, ${f})`);
    d.addColorStop(1, 'rgba(255, 255, 255, 0)');
    l.fillStyle = d;
    l.fillRect(-1, -1, 2, 2);
    l.restore();
  };
  shine(41, 8, 21, 4, 0.9);
  shine(10, 33, 4, 11, 0.55);
  shine(w - 36, h - 9, 18, 3.6, 0.5);
  if (g && g.out > 6) {
    const s = g.out - 6;
    shine(g.x + s * g.nx - 3 * Math.abs(g.ny), g.y + s * g.ny - 3 * Math.abs(g.nx), g.nx ? 3 : 9, g.nx ? 9 : 3, 0.8 * Math.min(1, s / 8));
  }
  l.restore();
}

type Edge = [distance: number, nx: number, ny: number];
/** A cuánto está un punto del borde de la pompa (negativo, dentro) y hacia dónde se sale */
export function toBubble(x: number, y: number, t: Rect): Edge {
  const mx = t.left + t.width / 2, my = t.top + t.height / 2;
  const R = Math.min(ROUND, t.width / 2, t.height / 2);
  const sx = Math.sign(x - mx) || 1, sy = Math.sign(y - my) || 1;
  const qx = Math.abs(x - mx) - t.width / 2 + R, qy = Math.abs(y - my) - t.height / 2 + R;
  const l = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return l ? [l - R, (Math.max(qx, 0) / l) * sx, (Math.max(qy, 0) / l) * sy] : qx > qy ? [qx - R, sx, 0] : [qy - R, 0, sy];
}
/** Lo mismo, del contorno de un personaje dado en puntos */
export function toShape(x: number, y: number, S: { x: number; y: number }[]): Edge {
  let d = 1e9, nx = 0, ny = 0, inside = false;
  for (let i = 0, j = S.length - 1; i < S.length; j = i++) {
    const A = S[j], B = S[i], ux = B.x - A.x, uy = B.y - A.y;
    const p = clamp(((x - A.x) * ux + (y - A.y) * uy) / (ux * ux + uy * uy || 1), 0, 1);
    const ex = x - A.x - ux * p, ey = y - A.y - uy * p, l = Math.hypot(ex, ey);
    if (l < d) {
      d = l;
      nx = ex / (l || 1);
      ny = ey / (l || 1);
    }
    if (A.y > y !== B.y > y && x < A.x + ((y - A.y) * ux) / uy) inside = !inside;
  }
  return inside ? [-d, -nx, -ny] : [d, nx, ny];
}
