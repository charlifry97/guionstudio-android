// Sincronizar un proyecto con coescritura y decir cómo está. Nunca lanza: los fallos son un estado.
import { deviceId, getAuthor, getProposals, putAuthor, putProposals } from './coRoom';
import { coWritingOf, makeProposals, markClosed, rebaseOnto, type AuthorSnapshot, type Proposals } from './coWriter';
import { coWritersOf, piecesWaiting, snapshotFor, takeProposals, type CoWriter } from './coAuthor';
import { readReviews } from './review';
import { hashOf } from './hash';
import type { ProjectDocument } from '../types/guion';

export type CoStatus =
  | { kind: 'none' }
  | { kind: 'ok'; at: number }
  | { kind: 'waiting'; count: number; who: string[] }
  | { kind: 'offline' }
  | { kind: 'too-big' }
  | { kind: 'closed' }
  | { kind: 'gone' };
type Net = typeof fetch;

const stamp = (doc: ProjectDocument): ProjectDocument => ({ ...doc, extra: { ...doc.extra, coSyncAt: Date.now() } });
const trouble = (e: unknown): CoStatus => {
  const m = (e as Error).message;
  return m === 'too-big' ? { kind: 'too-big' } : m === 'gone' ? { kind: 'gone' } : { kind: 'offline' };
};

export function coStatusOf(doc: ProjectDocument): CoStatus {
  if (doc.extra.cowrite_closed) return { kind: 'closed' };
  const writers = coWritersOf(doc);
  if (!coWritingOf(doc) && !writers.length) return { kind: 'none' };
  const names = new Set(writers.map((w) => w.room.name));
  const who = new Set<string>();
  let count = 0;
  for (const r of Object.values(readReviews(doc)))
    if (names.has(r.by))
      for (const c of Object.values(r.changes))
        if (!c.state) (count++, who.add(r.by));
  for (const p of piecesWaiting(doc)) (count++, who.add(p.by));
  return count ? { kind: 'waiting', count, who: [...who] } : { kind: 'ok', at: Number(doc.extra.coSyncAt) || 0 };
}

async function asWriter(doc: ProjectDocument, me: string, net?: Net): Promise<{ doc: ProjectDocument; status: CoStatus }> {
  const c = coWritingOf(doc)!;
  try {
    const next = rebaseOnto(doc, JSON.parse(await getAuthor(c.link, net)) as AuthorSnapshot);
    const device = deviceId();
    await putProposals(c.link, device, JSON.stringify(makeProposals(next, me, device)), net);
    const done = stamp(next);
    return { doc: done, status: coStatusOf(done) };
  } catch (e) {
    // La sala ya no existe: el autor cortó (o caducó sin renovar); se queda con su copia
    if ((e as Error).message === 'gone') return { doc: markClosed(doc), status: { kind: 'closed' } };
    return { doc, status: trouble(e) };
  }
}

async function asAuthor(doc: ProjectDocument, me: string, net?: Net): Promise<{ doc: ProjectDocument; status: CoStatus }> {
  let next = doc;
  let bad: CoStatus | null = null;
  for (const w of coWritersOf(doc)) {
    try {
      // Solo una versión nueva si algo cambió desde la última subida (texto o decisiones)
      const { version: _v, ...now } = snapshotFor(next, w, me);
      const sum = hashOf(JSON.stringify(now));
      let cur: CoWriter = w;
      if (sum !== w.sent) {
        cur = { ...w, version: w.version + 1, sent: sum };
        await putAuthor(cur.room, JSON.stringify(snapshotFor(next, cur, me)), net);
        next = { ...next, extra: { ...next.extra, cowriters: coWritersOf(next).map((x) => (x.room.name === w.room.name ? cur : x)) } };
      }
      const list = (await getProposals(cur.room, net)).map((t) => JSON.parse(t) as Proposals);
      next = takeProposals(next, cur, list).doc;
    } catch (e) {
      bad ??= trouble(e);
    }
  }
  if (bad) return { doc: next, status: bad };
  const done = stamp(next);
  return { doc: done, status: coStatusOf(done) };
}

export async function syncProject(doc: ProjectDocument, me: string, net?: Net): Promise<{ doc: ProjectDocument; status: CoStatus }> {
  if (coWritingOf(doc)) return asWriter(doc, me, net);
  if (coWritersOf(doc).length) return asAuthor(doc, me, net);
  return { doc, status: { kind: 'none' } };
}
