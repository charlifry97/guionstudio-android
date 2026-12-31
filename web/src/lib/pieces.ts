// Propuestas fuera del guion: lo que un coguionista cambia en Historia, fichas, Tablero, categorías de
// resaltado o datos del proyecto, pieza a pieza y por clave estable, para aceptarlo o rechazarlo suelto.
import { hashOf } from './hash';
import type { GuionProjectFile, SceneData, UnplacedCard } from '../types/guion';

export type PieceKind = 'story' | 'character' | 'card' | 'highlight' | 'metadata';
export interface PieceChange {
  id: string;
  kind: PieceKind;
  key: string;
  op: 'add' | 'edit' | 'remove';
  before: unknown;
  after: unknown;
  label: string;
  state?: 'yes' | 'no';
  /** El autor también cambió esta pieza */
  clash?: boolean;
}

type Map = Record<string, unknown>;
const isRecord = (v: unknown): v is Map => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const record = (v: unknown): Map => (isRecord(v) ? v : {});
/** JSON con las claves ordenadas: dos valores iguales dan el mismo texto */
const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x) => (isRecord(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x)) ?? 'undefined';
const without = (m: Map, key: string) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== key));
const putIn = (m: Map, key: string, v: unknown) => (v === undefined ? without(m, key) : { ...m, [key]: v });

interface Slot {
  read: (p: GuionProjectFile) => Map;
  write: (p: GuionProjectFile, key: string, v: unknown) => GuionProjectFile;
  label: (key: string, v: unknown) => string;
}
// Las tarjetas colocadas siguen al texto del guion (y van en sus propuestas); aquí, sus datos y las sin colocar
const SLOTS: Record<PieceKind, Slot> = {
  story: {
    read: (p) => record(p.story_sections),
    write: (p, k, v) => ({ ...p, story_sections: { ...p.story_sections, [k]: typeof v === 'string' ? v : '' } }),
    label: (k) => k,
  },
  character: {
    read: (p) => record(p.characters),
    write: (p, k, v) => ({ ...p, characters: putIn(record(p.characters), k, v) }),
    label: (k) => `Ficha de ${k}`,
  },
  card: {
    read: (p) => ({
      ...Object.fromEntries(Object.entries(p.cards?.data ?? {}).map(([id, d]) => [`d:${id}`, d])),
      ...Object.fromEntries((p.cards?.unplaced ?? []).map((u) => [`u:${u.id}`, u])),
    }),
    write: (p, k, v) => {
      const cards = p.cards ?? { placed: [], unplaced: [], data: {} };
      const id = k.slice(2);
      if (k.startsWith('d:')) return { ...p, cards: { ...cards, data: putIn(cards.data, id, v) as Record<string, SceneData> } };
      const rest = cards.unplaced.filter((u) => u.id !== id);
      return { ...p, cards: { ...cards, unplaced: v === undefined ? rest : [...rest, v as UnplacedCard] } };
    },
    label: (k, v) => `Tarjeta: ${k.startsWith('u:') ? String(record(v).heading ?? k) : String(record(v).summary ?? k.slice(2))}`,
  },
  highlight: {
    read: (p) => record(p.highlights?.categories),
    write: (p, k, v) => ({ ...p, highlights: { ...p.highlights, categories: putIn(p.highlights.categories, k, v) as Record<string, string> } }),
    label: (k) => `Resaltado «${k}»`,
  },
  metadata: {
    read: (p) => record(p.metadata),
    write: (p, k, v) => ({ ...p, metadata: putIn(p.metadata as unknown as Map, k, v) as unknown as GuionProjectFile['metadata'] }),
    label: (k) => `Dato del proyecto: ${k}`,
  },
};

export function piecesBetween(base: GuionProjectFile, theirs: GuionProjectFile): PieceChange[] {
  const out: PieceChange[] = [];
  for (const [kind, slot] of Object.entries(SLOTS) as [PieceKind, Slot][]) {
    const [old, now] = [slot.read(base), slot.read(theirs)];
    for (const key of new Set([...Object.keys(old), ...Object.keys(now)])) {
      const [before, after] = [old[key], now[key]];
      if (canon(before) === canon(after)) continue;
      const op = before === undefined ? 'add' : after === undefined ? 'remove' : 'edit';
      out.push({ id: hashOf(canon([kind, key, before, after])), kind, key, op, before, after, label: slot.label(key, after ?? before) });
    }
  }
  return out;
}

export const applyPiece = (project: GuionProjectFile, c: PieceChange): GuionProjectFile => SLOTS[c.kind].write(project, c.key, c.after);

export const pieceChanged = (base: GuionProjectFile, now: GuionProjectFile, c: Pick<PieceChange, 'kind' | 'key'>): boolean =>
  canon(SLOTS[c.kind].read(base)[c.key]) !== canon(SLOTS[c.kind].read(now)[c.key]);
