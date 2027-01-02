// Cómo se mueven y dónde se ponen: Rec rueda, Stop camina y Play vuela. Medidas en píxeles de pantalla; (x, y) es donde pisan.
import type { GuideWho } from './guide';

export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export interface Spot { x: number; y: number; /** Llega por el suelo, sin saltar */ ground?: boolean }
export interface Frame { t: number; x: number; y: number; r: number; sx: number; sy: number }
export interface Trip { frames: Frame[]; hits: { t: number; force: number }[]; total: number }

/** El viaje de un sitio a otro; `radius` es medio cuerpo. Llega siempre con la cara derecha y dura como mucho `cap` ms */
export function travel(who: GuideWho, spots: Spot[], radius: number, cap = 1700): Trip {
  let t = 0;
  let { x, y } = spots[0];
  let r = 0;
  const frames: Frame[] = [{ t, x, y, r, sx: 1, sy: 1 }];
  const hits: Trip['hits'] = [];
  const stretch = (ms: number, at: (p: number) => Partial<Frame>) => {
    const count = Math.max(2, Math.round(ms / 30));
    const t0 = t;
    for (let i = 1; i <= count; i++) frames.push({ x, y, r, sx: 1, sy: 1, ...at(i / count), t: t0 + (ms * i) / count });
    t = t0 + ms;
    ({ x, y, r } = frames[frames.length - 1]);
  };
  const squash = (n: number, ms: number) => stretch(ms, (p) => ({ sx: 1 + n * Math.sin(Math.PI * p), sy: 1 - n * 1.15 * Math.sin(Math.PI * p) }));
  const hit = (force: number) => hits.push({ t, force });
  const arc = (s: Spot, top: number, g: number, turn: (p: number) => number) => {
    const x0 = x, y0 = y, r0 = r;
    const h = Math.max(y0 - s.y + top, top);
    const up = Math.sqrt((2 * h) / g);
    const ms = up + Math.sqrt((2 * Math.max(4, h - (y0 - s.y))) / g);
    stretch(ms, (p) => ({ x: x0 + (s.x - x0) * p, y: p === 1 ? s.y : y0 - h + (g * (p * ms - up) ** 2) / 2, r: r0 + turn(p) }));
  };
  if (who === 'triangle') {
    const s = spots[spots.length - 1];
    const x0 = x, y0 = y;
    const far = Math.hypot(s.x - x0, s.y - y0);
    const cy = Math.max(20 + radius * 2, Math.min(y0, s.y) - clamp(far * 0.4, 40, 150));
    const cx = (x0 + s.x) / 2;
    const ms = clamp(far / 0.36, 650, 1700);
    stretch(ms, (u) => {
      const p = u * u * (3 - 2 * u), o = 1 - p;
      const wing = Math.sin((u * ms) / 32) * (1 - u ** 6) * 0.14;
      return { x: o * o * x0 + 2 * o * p * cx + p * p * s.x, y: o * o * y0 + 2 * o * p * cy + p * p * s.y + Math.sin(u * 9) * 7 * Math.sin(Math.PI * u), r: clamp((s.x - x0) / 9, -24, 24) * Math.sin(Math.PI * u), sx: 1 + wing, sy: 1 - wing };
    });
    hit(1);
    squash(0.05, 150);
  } else
    for (const s of spots.slice(1)) {
      const dx = s.x - x;
      if (who === 'circle') {
        const x0 = x, r0 = r, roll = ((dx / radius) * 180) / Math.PI;
        if (s.ground) stretch(Math.max(140, Math.abs(dx) / 0.46), (p) => ({ x: x0 + dx * p, y: s.y, r: r0 + roll * p }));
        else {
          arc(s, 40, 0.0027, (p) => roll * p);
          hit(2);
          squash(0.13, 110);
        }
      } else if (s.ground) {
        const steps = Math.max(1, Math.round(Math.abs(dx) / 46));
        for (let i = 0; i < steps; i++) {
          const from = x, side = i % 2 ? 1 : -1;
          stretch(210, (p) => ({ x: from + (dx / steps) * p * p * (3 - 2 * p), y: s.y - 12 * Math.sin(Math.PI * p), r: side * 15 * Math.sin(Math.PI * p) }));
          hit(1);
          squash(0.08, 70);
        }
      } else {
        squash(0.08, 90);
        arc(s, 20 + Math.abs(dx) * 0.18, 0.0036, (p) => Math.sign(dx) * 8 * Math.sin(Math.PI * p));
        hit(4);
        squash(0.14, 150);
      }
    }
  const total = t || 1;
  const miss = (who === 'circle' ? Math.round(r / 360) * 360 : 0) - r;
  const k = Math.min(1, cap / total);
  return {
    frames: frames.map((f) => ({ ...f, r: f.r + (miss * f.t) / total, t: f.t * k })),
    hits: hits.map((h) => ({ ...h, t: h.t * k })),
    total: total * k,
  };
}
/** Dónde está a los `ms` de salir */
export function frameAt(trip: Trip, ms: number): Frame {
  const { frames } = trip;
  const i = frames.findIndex((f) => f.t >= ms);
  if (i < 0) return frames[frames.length - 1];
  if (i === 0) return frames[0];
  const a = frames[i - 1], b = frames[i];
  const p = (ms - a.t) / (b.t - a.t || 1);
  const mix = (m: number, n: number) => m + (n - m) * p;
  return { t: ms, x: mix(a.x, b.x), y: mix(a.y, b.y), r: mix(a.r, b.r), sx: mix(a.sx, b.sx), sy: mix(a.sy, b.sy) };
}
/** El camino: al llegar de fuera entra por el borde más cercano; si ya estaba, da un salto y acaba por el suelo */
export function routeTo(foot: Spot, from: Spot | null, size: number, vw: number): Spot[] {
  if (!from) {
    const left = foot.x < vw / 2;
    return [{ x: left ? Math.max(-size, foot.x - 420) : Math.min(vw + size, foot.x + 420), y: foot.y }, { ...foot, ground: true }];
  }
  const dx = foot.x - from.x;
  if (Math.hypot(dx, foot.y - from.y) < 4) return [from];
  if (Math.abs(foot.y - from.y) < 4) return [from, { ...foot, ground: true }];
  const run = Math.sign(dx || 1) * Math.min(110, Math.abs(dx) / 2);
  return [from, { x: foot.x - run, y: foot.y }, ...(Math.abs(run) > 8 ? [{ ...foot, ground: true }] : [])];
}

export interface Rect { left: number; top: number; width: number; height: number }
/** Hueco entre el personaje y su idea: ahí caben la gota pegada y una suelta */
const GAP = 52;
/** Dónde van la pompa (w × h) y el personaje: debajo de lo señalado, encima o al lado; sin foco, en el centro */
export function place(box: Rect | null, w: number, h: number, size: number, vw: number, vh: number): { card: { left: number; top: number }; foot: Spot } {
  const M = 12;
  // En pantallas estrechas el personaje va encima de su idea
  const stacked = vw < w + size + GAP + M * 2;
  const W = stacked ? w : w + size + GAP;
  const H = stacked ? h + size + 34 : Math.max(h, size);
  const fitX = (x: number) => clamp(x, M, Math.max(M, vw - W - M));
  const fitY = (y: number) => clamp(y, M, Math.max(M, vh - H - M));
  let x = (vw - W) / 2;
  let y = (vh - H) / 2;
  if (box) {
    const right = box.left + box.width, bottom = box.top + box.height;
    x = box.left + box.width / 2 - W / 2;
    if (bottom + 20 + H + M <= vh) y = bottom + 20;
    else if (box.top - 20 - H >= M) y = box.top - 20 - H;
    else {
      y = box.top + box.height / 2 - H / 2;
      x = right + 24 + W + M <= vw ? right + 24 : box.left - 24 - W >= M ? box.left - 24 - W : x;
      // Ocupa casi toda la pantalla: abajo, para taparlo lo menos posible
      if (x < right && x + W > box.left) y = vh - H - M;
    }
  }
  x = fitX(x);
  y = fitY(y);
  const onLeft = !box || box.left + box.width / 2 <= x + W / 2 + 1;
  if (stacked) return { card: { left: x, top: y + H - h }, foot: { x: onLeft ? x + size * 0.75 : x + W - size * 0.75, y: y + size } };
  return { card: { left: onLeft ? x + size + GAP : x, top: y + H - h }, foot: { x: onLeft ? x + size / 2 : x + W - size / 2, y: y + H - 4 } };
}
