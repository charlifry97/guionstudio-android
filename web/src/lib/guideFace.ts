// La cara de Rec, Stop y Play: párpados, pupilas y boca, cada uno con su muelle. Nunca se enfadan: solo gestos simpáticos.
import type { GuideWho } from './guide';
import { BODY } from './guideBody';

/* Cada gesto: párpado izquierdo, derecho, el de abajo, inclinación, tamaño del ojo, de la pupila, ancho de la boca, abertura, sonrisa y torcida */
const MOODS = {
  neutral: [0.1, 0.1, 0.05, 0, 1, 1, 8, 0, 0.65, 0],
  happy: [0.05, 0.05, 0.36, 0, 1.03, 1.08, 11, 0.35, 1, 0],
  surprise: [0, 0, 0, 0, 1.18, 0.85, 5.5, 0.9, 0.2, 0],
  curious: [0.3, 0.02, 0.1, 0, 1.04, 1.05, 7, 0, 0.45, 0.8],
  proud: [0.3, 0.3, 0.24, 0, 1, 1.05, 10, 0, 1, 0.2],
  tender: [0.1, 0.1, 0.14, -0.22, 1.06, 1.3, 7, 0, 0.8, 0],
  sleepy: [0.62, 0.62, 0.08, -0.12, 1, 1.05, 6, 0.05, 0.5, 0],
  asleep: [0.97, 0.97, 0, 0, 1, 1, 5.5, 0.1, 0.6, 0],
  startled: [0, 0, 0, 0, 1.2, 0.9, 8, 0.75, 0.6, 0],
  lively: [0.06, 0.06, 0.28, 0, 1.06, 1.05, 10, 0.2, 1, 0],
  yawn: [0.84, 0.84, 0.3, -0.1, 1, 1, 8, 1.7, 0.3, 0],
  wink: [0.97, 0.03, 0.3, 0, 1, 1.05, 11, 0.2, 1, 0.4],
} satisfies Record<string, number[]>;
export type Mood = keyof typeof MOODS;
export const MOOD_NAMES = Object.keys(MOODS) as Mood[];

/** Qué cara pone al decir una frase; si no dice nada especial, la suya de siempre */
const OWN: Record<GuideWho, Mood[]> = { circle: ['happy', 'wink', 'neutral'], square: ['proud', 'neutral', 'curious'], triangle: ['happy', 'surprise', 'neutral'] };
export const moodFor = (who: GuideWho, text: string, n: number): Mood =>
  /\?/.test(text) ? 'curious' : /!/.test(text) ? 'happy' : /pierd|perd|lost|salvo|safe|segur|sécurité/i.test(text) ? 'tender' : OWN[who][n % 3];

const pairSpring = (): [number, number, number, number] => [0, 0, 0, 0];
export function newFace() {
  return {
    mood: 'neutral' as Mood,
    /** Un gesto pasajero y hasta cuándo (ms) */
    brief: null as { mood: Mood; until: number } | null,
    v: [...MOODS.neutral],
    vel: MOODS.neutral.map(() => 0),
    /** Hacia dónde mira (-1 a 1) y dónde está la pupila */
    look: [0, 0],
    pupil: [0, 0],
    jump: [0, 0],
    nextJump: 0,
    shut: 0,
    nextBlink: 0,
    /** Abertura de la boca que pide la voz */
    voice: 0,
    breath: Math.random() * 6,
    sleep: 0,
    eyesLag: pairSpring(),
    mouthLag: pairSpring(),
    at: null as { x: number; y: number } | null,
  };
}
export type Face = ReturnType<typeof newFace>;

const spring = (x: number, v: number, to: number, K: number, D: number, dt: number): [number, number] => {
  const w = v + ((to - x) * K - v * D) * dt;
  return [x + w * dt, w];
};
/** Un paso de la cara: `at`, dónde está el cuerpo en la pantalla; al moverse, ojos y boca se quedan un poco atrás */
export function stepFace(f: Face, dt: number, now: number, at: { x: number; y: number }, asleep: boolean) {
  if (f.brief && now > f.brief.until) f.brief = null;
  MOODS[f.brief?.mood ?? f.mood].forEach((to, i) => {
    [f.v[i], f.vel[i]] = i < 6 ? spring(f.v[i], f.vel[i], to, 300, 30, dt) : spring(f.v[i], f.vel[i], to, 190, 17, dt);
  });
  // Parpadea a su ritmo, y a veces dos veces seguidas
  if (!f.nextBlink) f.nextBlink = now + 900 + Math.random() * 2600;
  const b = now - f.nextBlink;
  f.shut = b < 0 ? 0 : b < 70 ? b / 70 : b < 110 ? 1 : Math.max(0, 1 - (b - 110) / 120);
  if (b > 230) f.nextBlink = now + (Math.random() < 0.16 ? 90 : 1700 + Math.random() * 3600);
  // La mirada da saltitos pequeños alrededor de lo que mira
  if (now > f.nextJump) {
    f.nextJump = now + 500 + Math.random() * 1700;
    f.jump = [(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.4];
  }
  const quick = 1 - Math.exp(-dt * 20);
  for (const i of [0, 1]) f.pupil[i] += (f.look[i] * 4.4 + f.jump[i] - f.pupil[i]) * quick;
  f.voice *= Math.exp(-dt * 9);
  f.sleep += ((asleep ? 1.2 : 0) - f.sleep) * Math.min(1, dt * 2);
  f.breath += (dt * Math.PI * 2) / (asleep ? 5 : 3.6);
  const was = f.at ?? at;
  const cap = (n: number) => Math.max(-4.5, Math.min(4.5, n));
  const ax = dt ? cap((-(at.x - was.x) / dt) * 0.011) : 0;
  const ay = dt ? cap((-(at.y - was.y) / dt) * 0.011) : 0;
  f.at = { ...at };
  for (const [o, K, D] of [[f.eyesLag, 220, 17], [f.mouthLag, 120, 11]] as const) {
    [o[0], o[2]] = spring(o[0], o[2], ax, K, D, dt);
    [o[1], o[3]] = spring(o[1], o[3], ay, K, D, dt);
  }
}

export interface FaceParts { eyes: SVGElement[]; pupils: SVGElement[]; upper: SVGElement[]; lower: SVGElement[]; mouth: SVGElement }
const n = (x: number) => x.toFixed(2);
export function paintFace(f: Face, who: GuideWho, p: FaceParts) {
  const [left, right, low, tilt, eye, pupil, width, open, smile, skew] = f.v;
  const b = BODY[who];
  const rise = -0.8 * Math.sin(f.breath - 0.5) * (1 + f.sleep);
  p.eyes.forEach((g, i) => {
    const side = i ? 1 : -1;
    const lid = i ? right : left;
    const near = Math.max(0, Math.min(1, lid + f.shut * (1 - lid)));
    const under = Math.max(0, low, (near - 0.75) * 4);
    const y = -12.5 + 16.5 * near;
    const z = 12.5 - 15 * under;
    const t = tilt * 7 * -side;
    g.setAttribute('transform', `translate(${n(50 + side * b.gap + f.eyesLag[0] * b.size)} ${n(b.eyeY + rise + f.eyesLag[1] * b.size)}) scale(${n(Math.max(0.1, eye * b.size))})`);
    p.pupils[i].setAttribute('transform', `translate(${n(f.pupil[0])} ${n(f.pupil[1])}) scale(${n(Math.max(0.1, pupil))})`);
    p.upper[i].setAttribute('d', `M-15 -16H15V${n(y + t)}Q0 ${n(y + 6 * Math.min(1, near * 2))} -15 ${n(y - t)}Z`);
    p.lower[i].setAttribute('d', `M-15 16H15V${n(z + 1)}Q0 ${n(z - 7 * under)} -15 ${n(z + 1)}Z`);
  });
  const w = Math.max(2.5, width - f.voice * 1.5);
  const a = Math.max(0, open + f.voice) * (b.size < 1 ? 0.7 : 1);
  const e = smile * 3;
  const k = skew * 2.4;
  const bottom = n(e * 1.5 + a * 11);
  p.mouth.setAttribute('d', `M${n(-w)} ${n(-e + k)}Q0 ${n(e * 1.5 - a * 5.5)} ${n(w)} ${n(-e - k)}Q${n(w * 0.55)} ${bottom} 0 ${bottom}Q${n(-w * 0.55)} ${bottom} ${n(-w)} ${n(-e + k)}Z`);
  p.mouth.setAttribute('transform', `translate(${n(50 + f.mouthLag[0])} ${n(b.mouthY + rise * 0.7 + f.mouthLag[1])})`);
}
