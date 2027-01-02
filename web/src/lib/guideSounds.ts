// Los ruiditos de Rec, Stop y Play: no dicen palabras, pero cada uno suena a su manera, como una criatura.
// Los fabrica el propio programa (Web Audio): sin archivos, sin internet. La onda sigue la forma del personaje.
import type { GuideWho } from './guide';

export interface Blip {
  /** Segundos desde que empieza la frase */
  at: number;
  freq: number;
  dur: number;
  /** Volumen de la sílaba (0-1) y hacia dónde se desliza su tono (1 = plano) */
  gain: number;
  bend: number;
  /** Tiembla la voz: solo en las sílabas largas con emoción */
  vibrato: boolean;
}
interface Creature {
  wave: OscillatorType;
  /** Tono de base (Hz), segundos por sílaba y cuánto varía el tono al azar (semitonos) */
  base: number;
  step: number;
  spread: number;
  /** Hacia dónde se desliza cada sílaba (1 = plana) */
  glide: number;
  gain: number;
  /** Su remate cuando una frase acaba con alegría: semitonos y largo de cada nota */
  flourish: [number, number][];
}
export const CREATURE: Record<GuideWho, Creature> = {
  // Rec: gorjeos rápidos y brillantes, que suben; remata con una risita
  circle: { wave: 'sine', base: 660, step: 0.07, spread: 4, glide: 1.2, gain: 0.09, flourish: [[12, 0.5], [15, 0.5], [19, 0.6]] },
  // Stop: «blups» graves y pausados, que bajan; remata con un «hm» satisfecho. La onda cuadrada suena fuerte: va más baja
  square: { wave: 'square', base: 196, step: 0.12, spread: 2, glide: 0.85, gain: 0.025, flourish: [[-3, 0.8], [-5, 1.3]] },
  // Play: trinos que rebotan arriba y abajo; remata con un rebote
  triangle: { wave: 'triangle', base: 440, step: 0.09, spread: 3, glide: 1.1, gain: 0.1, flourish: [[5, 0.5], [12, 0.9]] },
};

// Cada frase pasa por una emoción según cómo acaba. shift: tono (semitonos); tempo: más bajo, más rápido;
// fall: cuánto cae el tono de principio a fin (negativo: sube, como al preguntar)
interface Mood { shift: number; tempo: number; spread: number; bend: number; gain: number; fall: number; vibrato: boolean; flourish: boolean }
const MOODS: Record<'excited' | 'curious' | 'announce' | 'happy' | 'calm' | 'shy', Mood> = {
  excited: { shift: 4, tempo: 0.8, spread: 1.5, bend: 1.12, gain: 1, fall: 1, vibrato: true, flourish: true },
  curious: { shift: 1, tempo: 1, spread: 1, bend: 1.08, gain: 0.85, fall: -4, vibrato: false, flourish: false },
  // Antes de los dos puntos: anuncia lo que viene, el tono sube un poco
  announce: { shift: 2, tempo: 0.95, spread: 1.1, bend: 1.06, gain: 0.95, fall: -2, vibrato: false, flourish: false },
  happy: { shift: 2, tempo: 0.9, spread: 1.2, bend: 1.05, gain: 0.95, fall: 2, vibrato: true, flourish: true },
  calm: { shift: -1, tempo: 1.1, spread: 0.7, bend: 0.97, gain: 0.8, fall: 3, vibrato: false, flourish: false },
  shy: { shift: -3, tempo: 1.3, spread: 0.6, bend: 0.92, gain: 0.6, fall: 4, vibrato: false, flourish: false },
};
const MAX = 2.5;
/** Hablan rápido y se les oye bien: como en la web */
const HASTE = 1.6;
const LOUD: Record<GuideWho, number> = { circle: 1.5, square: 2, triangle: 1.5 };
const letters = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');
const syllables = (word: string) => Math.max(1, Math.round(letters(word).length / 3));

/** Las sílabas inventadas de una frase, con entonación y emoción; como mucho 2,5 s */
export function babble(who: GuideWho, text: string): Blip[] {
  const c = CREATURE[who];
  // La misma frase, el mismo sonido: la semilla sale de las letras
  const hash = [...letters(text)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  let seed = hash;
  const rand = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
  const blips: Blip[] = [];
  let at = 0;
  (text.match(/[^.!?…:]+[.!?…:]*/g) ?? [text]).forEach((sentence, n) => {
    const end = sentence.trim().slice(-1);
    const m = MOODS[end === '!' ? 'excited' : end === '?' ? 'curious' : end === ':' ? 'announce' : end === '…' ? 'shy' : (hash >> n) & 1 ? 'happy' : 'calm'];
    const step = c.step * m.tempo;
    const words = sentence.trim().split(/\s+/).filter((w) => letters(w));
    const total = words.reduce((k, w) => k + syllables(w), 0);
    let k = 0;
    for (const word of words) {
      const count = syllables(word);
      for (let i = 0; i < count; i++, k++) {
        if (at > MAX) return;
        const t = total > 1 ? k / (total - 1) : 1;
        const last = k === total - 1;
        // Al afirmar el tono va cayendo; al preguntar sube en el último tramo
        const contour = m.fall >= 0 ? m.fall * (0.5 - t) : t > 0.7 ? (-m.fall * 2 * (t - 0.7)) / 0.3 : 0;
        // La primera sílaba de cada palabra lleva el acento: más alta y más fuerte
        const accent = i === 0 ? 1.5 : 0;
        const bounce = who === 'triangle' ? (blips.length % 2 ? 4 : -2) : 0;
        const semis = m.shift + contour + accent + bounce + (rand() * 2 - 1) * c.spread * m.spread;
        const dur = step * (last ? 1.8 : i === 0 ? 0.95 : 0.75);
        blips.push({ at, freq: c.base * 2 ** (semis / 12), dur, gain: m.gain * (i === 0 ? 1 : 0.75), bend: (last && m.fall < 0 ? 1.15 : m.bend) * c.glide, vibrato: m.vibrato && last });
        at += dur + step * 0.15;
      }
      at += step * (/[,;:]$/.test(word) ? 1.2 : 0.3);
    }
    if (m.flourish)
      for (const [semis, len] of c.flourish) {
        if (at > MAX) return;
        blips.push({ at, freq: c.base * 2 ** ((m.shift + semis) / 12), dur: c.step * len, gain: m.gain * 0.8, bend: c.glide, vibrato: false });
        at += c.step * len * 1.1;
      }
    at += step * 1.5;
  });
  return blips.map((b) => ({ ...b, at: b.at / HASTE, dur: b.dur / HASTE }));
}

let ctx: AudioContext | null = null;
/** Suena una frase a partir de `delay` segundos. Devuelve cómo callarla */
export function chirp(who: GuideWho, text: string, delay = 0): () => void {
  if (typeof AudioContext === 'undefined') return () => undefined;
  const audio = (ctx ??= new AudioContext());
  const master = audio.createGain();
  master.gain.value = LOUD[who];
  master.connect(audio.destination);
  const asked = performance.now();
  let hushed = false;
  // Sin un gesto de quien usa el programa, el navegador no deja sonar. Si deja más tarde, la frase ya ha pasado: se calla
  void audio.resume().then(
    () => {
      const late = (performance.now() - asked) / 1000;
      if (!hushed && late < 0.3) play(audio, master, who, text, audio.currentTime + 0.05 + Math.max(0, delay - late));
    },
    () => undefined,
  );
  return () => {
    hushed = true;
    master.disconnect();
  };
}
function play(audio: AudioContext, master: GainNode, who: GuideWho, text: string, t0: number) {
  const c = CREATURE[who];
  for (const b of babble(who, text)) {
    const osc = audio.createOscillator();
    const env = audio.createGain();
    const t = t0 + b.at;
    osc.type = c.wave;
    osc.frequency.setValueAtTime(b.freq, t);
    osc.frequency.exponentialRampToValueAtTime(b.freq * b.bend, t + b.dur);
    if (b.vibrato) {
      const lfo = audio.createOscillator();
      const depth = audio.createGain();
      lfo.frequency.value = 7;
      depth.gain.value = b.freq * 0.03;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + b.dur + 0.02);
    }
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(c.gain * b.gain, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + b.dur);
    osc.connect(env).connect(master);
    osc.start(t);
    osc.stop(t + b.dur + 0.02);
  }
}

/** Cuánto dura una frase, para que el personaje mueva la boca lo mismo */
export const babbleLength = (who: GuideWho, text: string): number => {
  const last = babble(who, text).at(-1);
  return last ? last.at + last.dur : 0;
};

export interface Speech {
  /** Cuándo empieza cada palabra, en segundos */
  words: number[];
  sentences: { text: string; at: number }[];
  blips: Blip[];
  length: number;
}
/** Un mensaje entero, frase a frase: cuándo suena cada palabra y cada sílaba */
export function speech(who: GuideWho, text: string): Speech {
  const out: Speech = { words: [], sentences: [], blips: [], length: 0 };
  for (const part of text.match(/[^.!?…:]+[.!?…:]*/g) ?? [text]) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const at = out.length;
    const long = babbleLength(who, part);
    out.sentences.push({ text: part.trim(), at });
    words.forEach((_, n) => out.words.push(at + (long * n) / words.length));
    out.blips.push(...babble(who, part).map((b) => ({ ...b, at: b.at + at })));
    out.length = at + long + 0.1;
  }
  return out;
}
