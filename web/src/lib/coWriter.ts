// Lado del coguionista: su copia del proyecto del autor, sus propuestas y cómo recibe cada versión nueva
// del autor sin perder nada suyo (lo que choca no se aplica, pero sigue viajando como propuesta).
import { createDocFromProject } from './documents';
import { serializeProject } from './storage';
import { accept, changesBetween, idsOf, type Change } from './review';
import { applyPiece, pieceChanged, piecesBetween, type PieceChange } from './pieces';
import type { CoLink } from './coRoom';
import type { GuionProjectFile, ProjectDocument } from '../types/guion';

/** Lo que el autor deja en su hueco de la sala */
export interface AuthorSnapshot {
  application: 'GuionStudio';
  cowrite: 1;
  version: number;
  author: string;
  project: GuionProjectFile;
  /** Propuestas de este coguionista ya resueltas */
  decided: Record<string, 'yes' | 'no'>;
}
export type ScriptProposal = Change & { id: string; clash?: boolean };
/** Lo que el coguionista deja en su hueco */
export interface Proposals {
  application: 'GuionStudio';
  cowrite: 1;
  me: string;
  device: string;
  baseVersion: number;
  at: number;
  script: ScriptProposal[];
  pieces: PieceChange[];
}
export interface CoWriting {
  role: 'writer';
  link: CoLink;
  author: string;
  base: GuionProjectFile;
  baseVersion: number;
  /** Lo que chocó con el autor: no está en el texto, pero sigue proponiéndose */
  held: { script: ScriptProposal[]; pieces: PieceChange[] };
  rejected: string[];
}

const KEY = 'cowrite';
export function coWritingOf(doc: ProjectDocument): CoWriting | null {
  const c = doc.extra[KEY] as CoWriting | undefined;
  return c?.role === 'writer' && c.base && c.link ? c : null;
}
const withCo = (doc: ProjectDocument, c: CoWriting): ProjectDocument => ({ ...doc, extra: { ...doc.extra, [KEY]: c } });

/** El proyecto del autor como copia propia: sin lo que es solo del autor */
function own(project: GuionProjectFile): ProjectDocument {
  const { project_id: _p, pending: _d, last_merge: _l, same_as: _s, reviews: _r, reviewing: _g, cowriters: _c, coPieces: _q, [KEY]: _k, ...rest } = project;
  return createDocFromProject(rest as GuionProjectFile);
}

export function joinFromSnapshot(snap: AuthorSnapshot, link: CoLink): ProjectDocument {
  return withCo(own(snap.project), { role: 'writer', link, author: snap.author, base: snap.project, baseVersion: snap.version, held: { script: [], pieces: [] }, rejected: [] });
}

/** Lo propuesto ahora mismo, sin repetidos y sin lo ya resuelto */
function proposed(doc: ProjectDocument, c: CoWriting, done: (id: string) => boolean) {
  const mine = serializeProject(doc);
  const script = new Map<string, ScriptProposal>();
  for (const [id, ch] of idsOf(changesBetween(c.base, mine))) script.set(id, { ...ch, id });
  for (const h of c.held.script) if (!script.has(h.id)) script.set(h.id, h);
  const pieces = new Map<string, PieceChange>();
  for (const p of piecesBetween(c.base, mine)) pieces.set(p.id, p);
  for (const h of c.held.pieces) if (!pieces.has(h.id)) pieces.set(h.id, h);
  return { script: [...script.values()].filter((x) => !done(x.id)), pieces: [...pieces.values()].filter((x) => !done(x.id)) };
}

export function makeProposals(doc: ProjectDocument, me: string, device: string): Proposals {
  const c = coWritingOf(doc);
  const { script, pieces } = c ? proposed(doc, c, (id) => c.rejected.includes(id)) : { script: [], pieces: [] };
  return { application: 'GuionStudio', cowrite: 1, me, device, baseVersion: c?.baseVersion ?? 0, at: Date.now(), script, pieces };
}

export function rebaseOnto(doc: ProjectDocument, snap: AuthorSnapshot): ProjectDocument {
  const c = coWritingOf(doc);
  if (!c || snap.version <= c.baseVersion) return doc;
  const rejected = [...new Set([...c.rejected, ...Object.keys(snap.decided).filter((id) => snap.decided[id] === 'no')])];
  const { script, pieces } = proposed(doc, c, (id) => id in snap.decided || rejected.includes(id));

  // Las piezas que el autor no tocó entran; las demás esperan marcadas
  let project = snap.project;
  const heldPieces: PieceChange[] = [];
  for (const p of pieces) {
    if (pieceChanged(c.base, snap.project, p)) heldPieces.push({ ...p, clash: true });
    else project = applyPiece(project, p);
  }
  // Las del guion, con la misma maquinaria que aceptar una revisión: si el trozo ya no está como estaba, espera
  const review = 'cowrite-mine';
  let next = own(project);
  next = { ...next, extra: { ...next.extra, reviews: { [review]: { by: '', at: Date.now(), changes: Object.fromEntries(script.map((s) => [s.id, s])) } } } };
  const heldScript: ScriptProposal[] = [];
  for (const s of script) {
    const done = accept(next, review, s.id);
    if (done) next = done;
    else heldScript.push({ ...s, clash: true });
  }
  const { reviews: _r, ...extra } = next.extra;
  next = { ...next, extra, undoStack: [], redoStack: [], modified: true };
  return withCo(next, { ...c, base: snap.project, baseVersion: snap.version, held: { script: heldScript, pieces: heldPieces }, rejected });
}

/** El autor cerró la coescritura (o el enlace caducó): queda como copia normal, pero se guarda lo necesario para seguir */
export function markClosed(doc: ProjectDocument): ProjectDocument {
  const c = coWritingOf(doc);
  if (!c) return doc;
  const { [KEY]: _k, ...extra } = doc.extra;
  return { ...doc, extra: { ...extra, cowrite_closed: c }, modified: true };
}
/** La coescritura cerrada de este proyecto, si la hubo */
export const closedOf = (doc: ProjectDocument): CoWriting | null => {
  const c = doc.extra.cowrite_closed as CoWriting | undefined;
  return c?.role === 'writer' && c.base ? c : null;
};
/** Con un enlace renovado del autor, la coescritura sigue donde estaba. `null` si este proyecto nunca la tuvo */
export function reopen(doc: ProjectDocument, link: CoLink): ProjectDocument | null {
  const c = coWritingOf(doc) ?? closedOf(doc);
  if (!c) return null;
  const { cowrite_closed: _c, ...extra } = doc.extra;
  return withCo({ ...doc, extra, modified: true }, { ...c, link });
}
