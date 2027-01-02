// El escenario de la guía: mueve al personaje que habla, infla su pompa y lleva las gotas que los unen. React pone las piezas; esto las anima.
import type { GuideWho } from './guide';
import { BODY, SIDES, colourAt, loadBodies, paintBody, type Rgb } from './guideBody';
import { ROUND, paintBubble, rimPoints, toBubble, toShape, type Bulge } from './guideBubble';
import { moodFor, newFace, paintFace, stepFace, type Face, type FaceParts, type Mood } from './guideFace';
import { clamp, frameAt, place, routeTo, travel, type Frame, type Rect, type Trip } from './guideMoves';
import { CREATURE, chirp, speech } from './guideSounds';

const DROPS = [26, 15, 20, 12, 17, 10, 14, 19, 11, 16];
const LINKS = 18;
const SVG = 'http://www.w3.org/2000/svg';
const stiff = (x: number) => 1 + (x - 1) * 0.8;

interface Actor {
  who: GuideWho;
  size: number;
  el: HTMLElement;
  edge: HTMLElement;
  mass: HTMLElement;
  body: HTMLCanvasElement;
  parts: FaceParts;
  face: Face;
  /** Dónde está; null si aún no ha salido */
  at: Frame | null;
  trip: Trip | null;
  since: number;
  silhouette: { x: number; y: number }[];
  lights: { now: Float32Array; to: Float32Array; seen: Float32Array | null; look: number; paint: number };
}
interface Link { x: number; y: number; vx: number; vy: number }
export interface Page { who: GuideWho; text: string; box: Rect | null; sound: boolean; onSpoken: () => void }
export interface Stage { show: (page: Page) => void; finish: () => void; hush: () => void; stop: () => void }

/** `root`: la guía entera; dentro busca las piezas por data-piece */
export function createStage(root: HTMLElement): Stage {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const piece = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-piece="${name}"]`)!;
  const card = piece('card');
  const film = piece<HTMLCanvasElement>('film');
  const words = piece('words');
  const foot = piece('foot');
  const drops = DROPS.map((n, i) => {
    const el = document.createElement('i');
    el.className = 'gs-guide-drop';
    el.style.width = el.style.height = `${n}px`;
    piece('drops').append(el);
    return { el, n, i, p: 0, k: 0 };
  });
  const actors = Object.fromEntries(
    [...root.querySelectorAll<HTMLElement>('[data-actor]')].map((el) => {
      const who = el.dataset.actor as GuideWho;
      const all = (s: string) => [...el.querySelectorAll<SVGElement>(s)];
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('d', BODY[who].path);
      const long = path.getTotalLength?.() ?? 0;
      const actor: Actor = {
        who, el, size: el.offsetWidth, edge: el.querySelector('.gs-guide-edge')!, mass: el.querySelector('.gs-guide-mass')!, body: el.querySelector('canvas')!,
        parts: { eyes: all('.gs-eye'), pupils: all('.gs-pupil'), upper: all('.gs-lid-up'), lower: all('.gs-lid-low'), mouth: el.querySelector<SVGElement>('.gs-mouth')! },
        face: newFace(), at: null, trip: null, since: 0,
        silhouette: Array.from({ length: 40 }, (_, i) => { const p = path.getPointAtLength(long * (i / 40)); return { x: p.x - 50, y: p.y - 50 }; }),
        lights: { now: new Float32Array(24), to: new Float32Array(24), seen: null, look: -1e3, paint: -1e3 },
      };
      return [who, actor];
    }),
  ) as Record<GuideWho, Actor>;

  let page: Page | null = null;
  let actor: Actor | null = null;
  let whole = false;
  let asleep = false;
  let fixedLook = false;
  let timers: number[] = [];
  let gestures: Animation[] = [];
  let mute: (() => void)[] = [];
  let turn = 0;
  let rect: Rect = { left: 0, top: 0, width: 0, height: 0 };
  let marks: { x: number; y: number }[] = [];
  let floor = 0;
  const ball = { w: 2 * ROUND, h: 2 * ROUND, vw: 0, vh: 0 };
  let stuck = 0;
  let pulse = 0;
  let root0: { side: string; x: number; y: number } | null = null;
  let links: Link[] | null = null;
  let film0: { form: number[]; at: number } = { form: [], at: -1e3 };
  /** Lo que tarda cada fotograma (ms), suavizado: en equipos lentos la pompa se dibuja menos veces y más ligera */
  let slow = 16;
  let around: { now: number[][]; to: Rgb[]; look: number } = { now: [], to: [], look: -1e3 };

  // ── La luz ── Debajo de la guía no se mueve nada: cada zona se mira una vez por paso
  let seen = new Map<number, Rgb>();
  const light = (x: number, y: number): Rgb => {
    const key = Math.round(x / 10) * 10000 + Math.round(y / 10);
    let c = seen.get(key);
    if (!c) {
      c = colourAt(x, y, root);
      const b = page?.box;
      // Lo que está fuera del foco da menos luz: lo tapa el velo
      if (!b || x < b.left || x > b.left + b.width || y < b.top || y > b.top + b.height) c = [c[0] * 0.38 + 0.03, c[1] * 0.38 + 0.034, c[2] * 0.38 + 0.048];
      seen.set(key, c);
    }
    return c;
  };
  const shineOn = (a: Actor, dt: number, now: number) => {
    const L = a.lights;
    if (!a.at) return;
    if (now - L.look > 90) {
      L.look = now;
      const turned = a.who === 'circle' ? 0 : (a.at.r * Math.PI) / 180;
      const R = a.size / 2;
      const cx = a.at.x, cy = a.at.y - R;
      SIDES.forEach(([dx, dy], k) => {
        const X = dx * Math.cos(turned) - dy * Math.sin(turned), Y = dx * Math.sin(turned) + dy * Math.cos(turned);
        const near = light(cx + X * R * 1.35, cy + Y * R * 1.35), far = light(cx + X * R * 2.3, cy + Y * R * 2.3);
        for (let i = 0; i < 3; i++) L.to[k * 3 + i] = near[i] * 0.65 + far[i] * 0.35;
      });
    }
    const v = L.seen && dt ? 1 - Math.exp(-dt * 7) : 1;
    let off = 0;
    for (let i = 0; i < 24; i++) {
      L.now[i] += (L.to[i] - L.now[i]) * v;
      off = Math.max(off, Math.abs(L.now[i] - (L.seen?.[i] ?? 9)));
    }
    if (off > 0.012 && now - L.paint > 45) {
      paintBody(a.body, a.who, L.now);
      L.paint = now;
      L.seen = L.now.slice();
    }
  };

  // ── El cuerpo ──
  const pose = (a: Actor) => {
    const f = a.at!;
    a.el.style.transform = `translate(${(f.x - a.size / 2).toFixed(1)}px, ${(f.y - a.size).toFixed(1)}px) scale(${stiff(f.sx).toFixed(3)}, ${stiff(f.sy).toFixed(3)})`;
    a.edge.style.transform = `rotate(${f.r.toFixed(1)}deg)`;
    const air = Math.sin(a.face.breath), deep = 1 + a.face.sleep;
    // Rec rueda, pero la luz no gira con ella
    a.body.style.transform = `scale(${(1 - 0.005 * air * deep).toFixed(4)}, ${(1 + 0.011 * air * deep).toFixed(4)}) rotate(${a.who === 'circle' ? (-f.r).toFixed(1) : 0}deg)`;
  };
  const feel = (a: Actor, mood: Mood, ms?: number) => {
    if (ms) a.face.brief = { mood, until: performance.now() + ms };
    else {
      a.face.mood = mood;
      a.face.brief = null;
    }
  };
  const lookAt = (a: Actor, x: number, y: number) => { a.face.look = [x, y]; };
  const gesture = (a: Actor, steps: string[], ms: number, easing = 'ease-in-out') => {
    gestures.push(a.mass.animate(steps.map((transform) => ({ transform })), { duration: ms, easing }));
  };
  const wait = (ms: number) => new Promise<void>((ok) => { timers.push(window.setTimeout(ok, ms)); });
  const shake = (n: number) => { pulse = Math.min(9, pulse + n * 1.6); };
  const puff = (a: Actor, t: number, steps: Keyframe[], ms: number) => {
    const f = document.createElement('i');
    f.className = `gs-guide-puff gs-guide-puff-${a.who}`;
    f.style.width = f.style.height = `${t}px`;
    a.el.append(f);
    const done = () => f.remove();
    f.animate(steps, { duration: ms, easing: 'cubic-bezier(.22, 1, .36, 1)' }).finished.then(done, done);
  };
  const clear = () => {
    timers.forEach((t) => window.clearTimeout(t));
    timers = [];
    gestures.forEach((g) => g.cancel());
    gestures = [];
    mute.forEach((m) => m());
    mute = [];
    asleep = fixedLook = false;
  };
  const leave = (a: Actor) => {
    const f = a.at;
    a.at = a.trip = null;
    a.face.at = null;
    if (!f || still) {
      a.el.style.visibility = 'hidden';
      return;
    }
    const here = `translate(${f.x - a.size / 2}px, ${f.y - a.size}px)`;
    const out = a.el.animate([{ transform: `${here} scale(1)`, visibility: 'visible' }, { transform: `${here} scale(0)`, visibility: 'visible' }], { duration: 180, easing: 'ease-in' });
    a.el.style.visibility = 'hidden';
    gestures = gestures.filter((g) => g !== out);
  };

  // ── La pompa ── Crece con lo que se va diciendo; el texto no se mueve: aparece según la pompa lo alcanza
  const measure = () => {
    marks = [...words.querySelectorAll<HTMLElement>('span')].map((e) => ({ x: e.offsetLeft + e.offsetWidth, y: e.offsetTop + e.offsetHeight }));
    floor = card.offsetHeight - foot.offsetTop + 6;
  };
  const showWords = (n: number) => words.querySelectorAll('span').forEach((e, i) => e.classList.toggle('on', i < n));
  let spoken = 0;
  const inflate = (dt: number, now: number): [number, number] => {
    const W = rect.width, H = rect.height;
    if (still) return [W, H];
    let w = W, h = H;
    if (!whole) {
      // Va una palabra por delante de la voz; los botones caben siempre
      h = 0;
      for (const m of marks.slice(0, spoken + 1)) h = Math.max(h, m.y);
      h = Math.min(H, h + floor);
    }
    const s = now / 1000;
    const mw = w + Math.sin(s * 2.3) * 1.4, mh = h + Math.sin(s * 2.9 + 1) * 1.4;
    for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.012)), d = dt / n; i < n; i++) {
      ball.vw += ((mw - ball.w) * 95 - ball.vw * 11.5) * d;
      ball.w += ball.vw * d;
      ball.vh += ((mh - ball.h) * 95 - ball.vh * 11.5) * d;
      ball.h += ball.vh * d;
    }
    w = Math.max(2 * ROUND, ball.w);
    h = Math.max(2 * ROUND, ball.h);
    foot.style.transform = `translateY(${(Math.min(H, h) - H).toFixed(1)}px)`;
    return [w, h];
  };

  // ── La unión ── Una gota se queda pegada a la pompa y es parte de ella; las demás flotan en el hueco, sin pisar a nadie
  const flow = (a: Actor, dt: number, now: number) => {
    const [w, h] = inflate(dt, now);
    const t: Rect = { left: rect.left, top: rect.top, width: w, height: h };
    const points = rimPoints(w, h);
    if (now - around.look > 140 || around.to.length !== points.length) {
      around.look = now;
      around.to = points.map((p) => light(rect.left + p.x + p.nx * 26, rect.top + p.y + p.ny * 26));
      if (around.now.length !== points.length || still) around.now = around.to.map((c) => [...c]);
    }
    around.now.forEach((c, i) => c.forEach((v, k) => { c[k] += (around.to[i][k] - v) * 0.12; }));
    // Dibujar la pompa es lo que más cuesta: solo si cambia de forma, y de vez en cuando para que el jabón siga vivo
    const paint = (g: Bulge | null) => {
      const form = [w, h, g?.x ?? 0, g?.y ?? 0, g?.out ?? 0];
      const moved = Math.max(...form.map((v, i) => Math.abs(v - (film0.form[i] ?? 1e3))));
      if (!still && now - film0.at < (slow > 24 ? 90 : 30) && moved < 12) return;
      if (!still && moved < 0.6 && now - film0.at < 120) return;
      film0 = { form, at: now };
      paintBubble(film, rect.width, rect.height, w, h, g, around.now as unknown as Rgb[], now, slow > 24 ? 1 : 1.5);
    };
    const m = a.mass.getBoundingClientRect();
    const cx = m.left + m.width / 2, cy = m.top + m.height / 2, px = cx, py = cy + a.size * 0.06;
    const right = t.left + w, bottom = t.top + h;
    const corner = Math.min(ROUND + 40, h / 2, w / 2);
    if (px > t.left && px < right && py > t.top && py < bottom) {
      drops.forEach((o) => { o.k = 0; o.el.style.opacity = '0'; });
      stuck = 0;
      links = null;
      paint(null);
      return;
    }
    // De qué punto del borde sale: el más cercano al personaje, sin pisar las esquinas
    let ax = clamp(px, t.left + corner, right - corner), ay = clamp(py, t.top + corner, bottom - corner), nx = 0, ny = 0;
    if (Math.max(t.left - px, px - right, 0) > Math.max(t.top - py, py - bottom, 0)) {
      nx = px < t.left ? -1 : 1;
      ax = nx < 0 ? t.left : right;
    } else {
      ny = py < t.top ? -1 : 1;
      ay = ny < 0 ? t.top : bottom;
    }
    const k = still ? 1 : 1 - Math.exp(-dt * 11);
    pulse *= Math.exp(-dt * 2.6);
    const side = `${nx},${ny}`;
    if (!root0 || root0.side !== side) {
      root0 = { side, x: ax, y: ay };
      stuck = 0;
    }
    root0.x += (ax - root0.x) * k;
    root0.y += (ay - root0.y) * k;
    const x0 = nx ? ax : root0.x, y0 = ny ? ay : root0.y;
    const dx0 = px - x0, dy0 = py - y0, long = Math.hypot(dx0, dy0) || 1;
    const hang = Math.min(46, long * 0.14), s = now / 1000;
    const rest = (p: number) => {
      const out = Math.min(70, long * 0.3) * p * (1 - p) ** 2 * 4;
      const wave = Math.sin(s * 5.2 - p * 7) * (1.2 + pulse * 1.5) * Math.sin(Math.PI * p);
      return { x: x0 + dx0 * p + nx * out - (wave * dy0) / long, y: y0 + dy0 * p + ny * out + hang * 4 * p * (1 - p) + (wave * dx0) / long };
    };
    if (!links || still) links = Array.from({ length: LINKS }, (_, i) => ({ ...rest(i / (LINKS - 1)), vx: 0, vy: 0 }));
    const L = links;
    for (let step = 0, n = Math.max(1, Math.ceil(dt / 0.009)), d = dt / n; step < n; step++)
      for (let i = 1; i < LINKS - 1; i++) {
        const q = L[i], to = rest(i / (LINKS - 1));
        q.vx += ((to.x - q.x) * 190 - q.vx * 15) * d;
        q.vy += ((to.y - q.y) * 190 - q.vy * 15) * d;
        q.x += q.vx * d;
        q.y += q.vy * d;
      }
    Object.assign(L[0], { x: x0, y: y0 });
    Object.assign(L[LINKS - 1], { x: px, y: py });
    const turned = ((a.at?.r ?? 0) * Math.PI) / 180, unit = a.size / 104;
    const S = a.silhouette.map((p) => ({ x: cx + (p.x * Math.cos(turned) - p.y * Math.sin(turned)) * unit, y: cy + (p.x * Math.sin(turned) + p.y * Math.cos(turned)) * unit }));
    stuck += (1 - stuck) * (still ? 1 : 1 - Math.exp(-dt * 7));
    const straight = (nx ? Math.min(y0 - t.top, bottom - y0) : Math.min(x0 - t.left, right - x0)) - ROUND;
    const out = clamp(stuck * clamp(straight / 24, 0, 1) * (18 + Math.sin(s * 2.6) * 1.3 + pulse * 0.9), 0, Math.max(0, toShape(x0, y0, S)[0] - 2));
    paint({ x: x0 - t.left, y: y0 - t.top, nx, ny, foot: clamp(straight, 0, 36), out });
    const room = long - a.size * 0.44 - 22, count = Math.max(1, Math.min(DROPS.length, Math.round(room / 31)));
    const ease = still ? 1 : 1 - Math.exp(-dt * 9);
    for (const o of drops) {
      const here = o.i < count && room > 10;
      o.p += ((here ? (22 + ((o.i + 0.5) / count) * room) / long : 0) - o.p) * ease;
      o.k += ((here ? 1 : 0) - o.k) * ease;
      const q = clamp(o.p, 0, 1) * (LINKS - 1), i = Math.min(LINKS - 2, Math.floor(q)), f = q - i, A = L[i], B = L[i + 1];
      // Se alargan hacia donde las lleva el tirón, como líquido, y tiemblan con cada golpe
      const vx = A.vx + (B.vx - A.vx) * f, vy = A.vy + (B.vy - A.vy) * f, speed = Math.hypot(vx, vy);
      const pull = Math.min(0.42, speed / 900 + pulse * 0.022), beat = Math.sin(s * 3.4 + o.i * 1.7) * 0.05;
      const angle = pull > 0.05 && speed > 40 ? Math.atan2(vy, vx) : Math.atan2(B.y - A.y, B.x - A.x);
      let gx = A.x + (B.x - A.x) * f, gy = A.y + (B.y - A.y) * f;
      const R = (o.n / 2) * (1 + pull + Math.abs(beat)) + 1.5;
      for (let v = 0; v < 3; v++)
        for (const far of [() => toBubble(gx, gy, t), () => toShape(gx, gy, S)]) {
          const [e, ux, uy] = far(), lack = R * o.k - e;
          if (lack > 0 && e > -R) {
            gx += ux * lack;
            gy += uy * lack;
          }
        }
      const free = Math.min(toBubble(gx, gy, t)[0], toShape(gx, gy, S)[0], Math.hypot(gx - x0 - (nx * out) / 2, gy - y0 - (ny * out) / 2) - 18);
      const z = Math.max(0, Math.min(o.k, free / R));
      o.el.style.opacity = z > 0.2 ? String(Math.min(1, z * 1.4)) : '0';
      o.el.style.transform = `translate(${(gx - o.n / 2).toFixed(1)}px, ${(gy - o.n / 2).toFixed(1)}px) rotate(${angle.toFixed(2)}rad) scale(${(z * (1 + pull + beat)).toFixed(3)}, ${(z * (1 - pull * 0.6 - beat)).toFixed(3)}) rotate(${(-angle).toFixed(2)}rad)`;
    }
  };

  // ── Lo que hace ──
  const point = async (a: Actor) => {
    // «Aquí»: Rec bota cada vez menos, Stop da golpes y Play aletea en el sitio
    if (a.who === 'circle') for (const n of [30, 16, 7]) { gesture(a, ['none', `translateY(-${n}px)`, 'none'], 420); await wait(420); shake(n / 12); }
    else if (a.who === 'square') for (const r of [-11, 11]) { gesture(a, ['none', `translateY(-13px) rotate(${r}deg)`, 'none'], 340); await wait(340); shake(3); await wait(160); }
    else { gesture(a, Array.from({ length: 13 }, (_, i) => `translateY(${(-20 * Math.sin((Math.PI * i) / 12)).toFixed(1)}px) scale(${i % 12 === 0 ? '1, 1' : i % 2 ? '1.08, .92' : '.94, 1.06'})`), 820, 'linear'); await wait(820); shake(1); }
  };
  const towards = (a: Actor) => {
    const b = page?.box;
    if (!b || !a.at) return lookAt(a, 0, 0);
    const dx = b.left + b.width / 2 - a.at.x, dy = b.top + b.height / 2 - (a.at.y - a.size / 2), d = Math.hypot(dx, dy) || 1;
    lookAt(a, dx / d, dy / d);
  };
  const live = async (a: Actor) => {
    if (page?.box) {
      fixedLook = true;
      towards(a);
      await point(a);
      fixedLook = false;
    }
    feel(a, 'neutral');
    feel(a, 'wink', 900);
    // Si nadie le sigue, se aburre, bosteza y se duerme
    await wait(9000);
    fixedLook = true;
    feel(a, 'curious');
    lookAt(a, 0.7, -0.9);
    gesture(a, ['none', 'rotate(-6deg)', 'rotate(5deg)', 'rotate(-4deg)', 'none'], 3600);
    await wait(1800);
    lookAt(a, -0.8, -0.7);
    await wait(1800);
    fixedLook = false;
    feel(a, 'neutral');
    await wait(9000);
    feel(a, 'sleepy');
    gesture(a, ['none', 'scale(.93, 1.1)', 'scale(.93, 1.1)', 'scale(1.08, .88)', 'none'], 2400);
    await wait(350);
    feel(a, 'yawn');
    await wait(1350);
    feel(a, 'sleepy');
    await wait(2500);
    asleep = true;
    feel(a, 'asleep');
    for (;;) {
      puff(a, 11, [{ transform: 'translate(0, 6px) scale(.2)', opacity: 0 }, { transform: 'translate(13px, -24px) scale(.8)', opacity: 0.9, offset: 0.5 }, { transform: 'translate(4px, -52px) scale(1.2)', opacity: 0 }], 2400);
      await wait(2000);
    }
  };
  const wake = () => {
    if (!asleep || !actor) return;
    const a = actor;
    clear();
    feel(a, 'startled', 620);
    gesture(a, ['scale(1.12, .84)', 'translateY(-20px) scale(.94, 1.09)', 'none'], 520);
    void wait(700).then(() => live(a));
  };
  const talk = (a: Actor, p: Page) => {
    const q = speech(p.who, p.text);
    q.sentences.forEach((f, n) => {
      if (p.sound) mute.push(chirp(p.who, f.text, f.at));
      if (!still) timers.push(window.setTimeout(() => feel(a, moodFor(p.who, f.text, n)), f.at * 1000));
    });
    if (still) {
      whole = true;
      return;
    }
    q.words.forEach((at, n) => timers.push(window.setTimeout(() => { spoken = n + 1; showWords(spoken); }, at * 1000)));
    q.blips.forEach((b, n) => timers.push(window.setTimeout(() => {
      a.face.voice = 0.55 + Math.random() * 0.5;
      // Su idioma no tiene letras: son figuras con su forma
      if (n % 2) return;
      const high = Math.log2(b.freq / CREATURE[p.who].base) * 20, x = ((n % 6) - 2.5) * 11;
      puff(a, 7 + b.gain * 9, [{ transform: 'translate(0, 10px) scale(0)', opacity: 1 }, { transform: `translate(${x}px, ${-24 - high}px) scale(1)`, opacity: 1, offset: 0.4 }, { transform: `translate(${x * 1.5}px, ${-50 - high}px) scale(.7)`, opacity: 0 }], 900);
    }, b.at * 1000)));
    void wait(q.length * 1000).then(() => { finish(); p.onSpoken(); void live(a); });
  };
  const finish = () => {
    whole = true;
    card.classList.add('whole');
  };

  const draw = (dt: number, now: number) => {
    const a = actor;
    if (!a) return;
    if (a.trip) {
      const ms = now - a.since;
      a.at = frameAt(a.trip, ms);
      while (a.trip.hits.length && a.trip.hits[0].t <= ms) shake(a.trip.hits.shift()!.force);
      if (ms >= a.trip.total) a.trip = null;
    }
    if (!a.at) return;
    stepFace(a.face, dt, now, { x: a.at.x, y: a.at.y }, asleep);
    pose(a);
    paintFace(a.face, a.who, a.parts);
    shineOn(a, dt, now);
    flow(a, dt, now);
  };
  let last = 0;
  let frame = 0;
  const loop = (t: number) => {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
    last = t;
    slow += (dt * 1000 - slow) * 0.05;
    draw(dt, performance.now());
    frame = requestAnimationFrame(loop);
  };

  const layout = (enter: boolean) => {
    if (!page || !actor) return;
    const a = actor;
    a.size = a.el.offsetWidth;
    rect = { left: 0, top: 0, width: card.offsetWidth, height: card.offsetHeight };
    const spot = place(page.box, rect.width, rect.height, a.size, window.innerWidth, window.innerHeight);
    Object.assign(rect, spot.card);
    card.style.left = `${rect.left}px`;
    card.style.top = `${rect.top}px`;
    measure();
    seen = new Map();
    film0 = { form: [], at: -1e3 };
    around = { now: around.now, to: [], look: -1e3 };
    a.lights.look = -1e3;
    const end = { t: 0, ...spot.foot, r: 0, sx: 1, sy: 1 };
    if (still || (!enter && !a.trip)) {
      a.at = end;
      a.trip = null;
    } else {
      a.trip = travel(a.who, routeTo(spot.foot, a.at, a.size, window.innerWidth), a.size * 0.46);
      a.since = performance.now();
      a.at ??= a.trip.frames[0];
    }
    a.el.style.visibility = 'visible';
    if (still) draw(0, performance.now());
  };
  const resize = () => layout(false);
  const pointer = (e: PointerEvent) => {
    const a = actor;
    if (!a?.at || still) return;
    wake();
    if (fixedLook) return;
    const dx = e.clientX - a.at.x, dy = e.clientY - (a.at.y - a.size / 2), d = Math.hypot(dx, dy) || 1;
    lookAt(a, dx / d, dy / d);
  };
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', pointer, { passive: true });
  window.addEventListener('pointerdown', wake);
  void document.fonts?.ready.then(() => turn && resize());
  let alive = true;
  void loadBodies().then(() => {
    if (!alive) return;
    Object.values(actors).forEach((a) => { a.lights.seen = null; });
    if (still) draw(0, performance.now());
  });
  if (!still) frame = requestAnimationFrame(loop);

  return {
    show(next) {
      clear();
      turn++;
      const a = actors[next.who];
      if (actor && actor !== a) leave(actor);
      actor = a;
      page = next;
      whole = false;
      spoken = 0;
      card.classList.toggle('whole', still);
      showWords(0);
      Object.assign(ball, { w: 2 * ROUND, h: 2 * ROUND, vw: 0, vh: 0 });
      stuck = 0;
      root0 = null;
      links = null;
      feel(a, a.who === 'square' ? 'lively' : 'happy');
      talk(a, next);
      layout(true);
      towards(a);
    },
    finish,
    hush() {
      mute.forEach((m) => m());
      mute = [];
    },
    stop() {
      alive = false;
      clear();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', pointer);
      window.removeEventListener('pointerdown', wake);
      drops.forEach((o) => o.el.remove());
      Object.values(actors).forEach((a) => { a.el.style.visibility = 'hidden'; });
    },
  };
}
