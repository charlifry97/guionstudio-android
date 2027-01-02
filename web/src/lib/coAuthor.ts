// Lado del autor: sus coguionistas (una sala cada uno), lo que les deja y lo que recoge de ellos.
// Lo del guion entra en la revisión de siempre; lo de fuera, como piezas que acepta o rechaza sueltas.
import { closeRoom, openRoom, type CoRoom } from './coRoom';
import { mailbox } from './mailbox';
import { serializeProject } from './storage';
import { createDocFromProject } from './documents';
import { readReviews, type Change, type Review } from './review';
import { putExtra } from './characters';
import { hashOf } from './hash';
import { applyPiece, type PieceChange } from './pieces';
import type { AuthorSnapshot, Proposals } from './coWriter';
import type { GuionProjectFile, ProjectDocument } from '../types/guion';

export interface CoWriter {
  room: CoRoom;
  version: number;
  lastSync: number;
  /** Huella de lo último subido: sin cambios no se sube otra versión */
  sent?: string;
}
export type WaitingPiece = PieceChange & { by: string };
type Net = typeof fetch;

export const coWritersOf = (doc: ProjectDocument): CoWriter[] => (Array.isArray(doc.extra.cowriters) ? (doc.extra.cowriters as CoWriter[]) : []);
const putCoWriters = (doc: ProjectDocument, list: CoWriter[]): ProjectDocument => {
  const { cowriters: _c, ...extra } = doc.extra;
  return { ...doc, extra: list.length ? { ...extra, cowriters: list } : extra, modified: true };
};
const piecesOf = (doc: ProjectDocument): Record<string, WaitingPiece> => (doc.extra.coPieces as Record<string, WaitingPiece> | undefined) ?? {};
/** Una revisión por coguionista, por su nombre: sobrevive a renovar su enlace */
const reviewOf = (name: string) => hashOf(`cowrite:${name}`);

/** Lo que el coguionista recibe: el proyecto sin lo que es solo del autor, y lo que ya decidió de sus propuestas */
export function snapshotFor(doc: ProjectDocument, w: CoWriter, author: string): AuthorSnapshot {
  const { cowriters: _c, coPieces: _q, reviews: _r, reviewing: _g, coDrive: _d, ...project } = serializeProject(doc);
  const decided: Record<string, 'yes' | 'no'> = {};
  for (const [id, c] of Object.entries(readReviews(doc)[reviewOf(w.room.name)]?.changes ?? {})) if (c.state) decided[id] = c.state === 'yes' ? 'yes' : 'no';
  for (const p of Object.values(piecesOf(doc))) if (p.by === w.room.name && p.state) decided[p.id] = p.state;
  return { application: 'GuionStudio', cowrite: 1, version: w.version, author, project: project as GuionProjectFile, decided };
}

export async function addCoWriter(doc: ProjectDocument, name: string, author: string, box = mailbox(), net?: Net, version = 1): Promise<{ doc: ProjectDocument; url: string }> {
  const draft: CoWriter = { room: { box, id: '', key: '', writer: '', owner: '', name, url: '', at: 0 }, version, lastSync: Date.now() };
  const room = await openRoom(name, JSON.stringify(snapshotFor(doc, draft, author)), box, net);
  const others = coWritersOf(doc).filter((w) => w.room.name !== name);
  return { doc: putCoWriters(doc, [...others, { ...draft, room }]), url: room.url };
}

/** Recoge lo que mandaron los dispositivos de un coguionista; cuenta solo lo nuevo */
export function takeProposals(doc: ProjectDocument, w: CoWriter, list: Proposals[]): { doc: ProjectDocument; script: number; pieces: number } {
  const id = reviewOf(w.room.name);
  const reviews = readReviews(doc);
  const changes: Record<string, Change> = { ...(reviews[id]?.changes ?? {}) };
  const waiting = { ...piecesOf(doc) };
  let [script, pieces] = [0, 0];
  for (const p of list) {
    for (const { id: cid, clash: _x, ...c } of p.script) if (!changes[cid]) (changes[cid] = c), script++;
    for (const q of p.pieces) if (!waiting[q.id]) (waiting[q.id] = { ...q, by: w.room.name }), pieces++;
  }
  let next = doc;
  if (script) next = putExtra(next, 'reviews', { ...reviews, [id]: { by: w.room.name, at: Date.now(), changes } satisfies Review } as unknown as Record<string, unknown>);
  if (pieces) next = putExtra(next, 'coPieces', waiting);
  // La hora de sincronizar no es un cambio que haya que guardar
  const cowriters = coWritersOf(next).map((x) => (x.room.name === w.room.name ? { ...x, lastSync: Date.now() } : x));
  next = { ...next, extra: { ...next.extra, cowriters } };
  return { doc: next, script, pieces };
}

export const piecesWaiting = (doc: ProjectDocument): WaitingPiece[] => Object.values(piecesOf(doc)).filter((p) => !p.state);

export function decidePiece(doc: ProjectDocument, id: string, yes: boolean): ProjectDocument {
  const all = piecesOf(doc);
  const p = all[id];
  if (!p) return doc;
  let next = doc;
  if (yes) {
    const done = createDocFromProject(applyPiece(serializeProject(doc), p));
    next = { ...doc, storySections: done.storySections, metadata: done.metadata, highlights: done.highlights, cards: done.cards, extra: { ...doc.extra, characters: done.extra.characters } };
  }
  return putExtra(next, 'coPieces', { ...all, [id]: { ...p, state: yes ? 'yes' : 'no' } });
}

export async function cutCoWriter(doc: ProjectDocument, name: string, net?: Net): Promise<ProjectDocument> {
  const w = coWritersOf(doc).find((x) => x.room.name === name);
  if (!w) return doc;
  // Si ya no estaba (caducó), no hay nada que cortar en el buzón
  await closeRoom(w.room, net).catch((e: Error) => { if (e.message !== 'gone') throw e; });
  return putCoWriters(doc, coWritersOf(doc).filter((x) => x !== w));
}

export async function renewCoWriter(doc: ProjectDocument, name: string, author: string, net?: Net): Promise<{ doc: ProjectDocument; url: string }> {
  const w = coWritersOf(doc).find((x) => x.room.name === name);
  const box = w?.room.box ?? mailbox();
  // La versión sigue: la copia del coguionista no debe tomar la renovada por una vieja
  return addCoWriter(await cutCoWriter(doc, name, net), name, author, box, net, (w?.version ?? 0) + 1);
}
