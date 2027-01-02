// La Carpeta madre en el Drive del guionista. Lo cambiado en un lado pasa al otro; lo cambiado en los dos se mezcla
// con la misma mezcla de siempre, que deja decisiones pendientes en vez de pisar nada. Nada se borra.
import { DriveError, type Drive, type DriveFile } from './drive';
import { hashOf } from './hash';
import { mergeProjects } from './merge';
import { readProject } from './projectFile';

export interface LocalFile {
  path: string;
  text: string;
  mtime: number;
}
export interface CloudState {
  folderId: string;
  /** Por ruta: el archivo en Drive, la huella del texto local y la fecha de Drive en el último encuentro */
  files: Record<string, { id: string; hash: string; synced: string }>;
}
export interface CloudResult {
  state: CloudState;
  upload: string[];
  download: { path: string; text: string }[];
  merged: { path: string; text: string }[];
  /** Mezclas con decisiones por tomar (la barra «N por decidir» de siempre) */
  pending: string[];
  /** Borrados en Drive que se han vuelto a subir */
  restored: string[];
}
export const CLOUD_FOLDER = 'GuionStudio';
export const isScript = (path: string) => /\.guion$/i.test(path);
/** El nombre del proyecto en la nube: sin «/» ni «\\», como la carpeta que le da el lanzador */
export const cloudKey = (project: string) => project.replace(/[\\/]/g, ' ').trim();

export async function syncCloud(
  local: LocalFile[],
  d: Drive,
  state: CloudState | null,
  opts: { media?: boolean; folderId?: string; listed?: DriveFile[] } = {}
): Promise<CloudResult> {
  const folderId = opts.folderId ?? state?.folderId ?? (await d.folder(CLOUD_FOLDER));
  const remote = new Map((opts.listed ?? (await d.list(folderId))).map((f) => [f.name, f]));
  const files: CloudState['files'] = { ...(state?.files ?? {}) };
  const out: CloudResult = { state: { folderId, files }, upload: [], download: [], merged: [], pending: [], restored: [] };
  const record = (path: string, id: string, text: string, synced: string) => (files[path] = { id, hash: hashOf(text), synced });

  for (const f of local) {
    if (!isScript(f.path) && !opts.media) continue;
    const seen = files[f.path];
    const r = remote.get(f.path);
    remote.delete(f.path);
    const changedHere = !seen || hashOf(f.text) !== seen.hash;
    if (!r) {
      const made = await d.put(f.path, f.text, folderId);
      record(f.path, made.id, f.text, made.modifiedTime);
      (seen ? out.restored : out.upload).push(f.path);
      continue;
    }
    const changedThere = !seen || r.modifiedTime !== seen.synced;
    if (!changedHere && !changedThere) continue;
    if (changedHere && !changedThere) {
      const put = await d.put(f.path, f.text, folderId, r.id);
      record(f.path, r.id, f.text, put.modifiedTime);
      out.upload.push(f.path);
      continue;
    }
    const theirs = await d.get(r.id);
    if (!changedHere) {
      record(f.path, r.id, theirs, r.modifiedTime);
      out.download.push({ path: f.path, text: theirs });
      continue;
    }
    // Cambiado en los dos: mezcla con la versión de Drive del último encuentro como base
    const text = await mergeBoth(d, f.path, r.id, seen?.synced, f.text, theirs, out);
    const put = await d.put(f.path, text, folderId, r.id);
    record(f.path, r.id, text, put.modifiedTime);
    out.merged.push({ path: f.path, text });
  }
  // Lo que solo está en Drive (de otro dispositivo) baja; nada local se borra
  for (const [path, r] of remote) {
    if (!isScript(path) && !opts.media) continue;
    const text = await d.get(r.id);
    record(path, r.id, text, r.modifiedTime);
    out.download.push({ path, text });
  }
  return out;
}

async function mergeBoth(d: Drive, path: string, id: string, synced: string | undefined, mine: string, theirs: string, out: CloudResult): Promise<string> {
  const [a, b] = [readProject(mine, path), readProject(theirs, path)];
  // shortcut: lo que no es un proyecto (medios) se queda como en este equipo, sin mezclar; cuando haga falta, guardar las dos copias
  if (!a || !b) return mine;
  let base = null;
  if (synced) {
    const rev = (await d.revisions(id)).find((x) => x.modifiedTime === synced);
    if (rev) base = readProject(await d.revision(id, rev.id), path);
  }
  const now = Date.now();
  const m = mergeProjects(base, a, b, { a: { from: 'Este equipo', at: now }, b: { from: 'Drive', at: now } });
  if (m.decisions.length) out.pending.push(path);
  return JSON.stringify(m.project, null, 2);
}

/** La ruta en la nube del guion de un proyecto: la que se llama como él, o la primera suya */
export function cloudPathOf(title: string, state: CloudState | null): string | null {
  const key = cloudKey(title);
  const mine = Object.keys(state?.files ?? {}).filter((p) => p.startsWith(`${key}/`) && isScript(p));
  return mine.find((p) => p.endsWith(`/${key}.guion`)) ?? mine[0] ?? null;
}
/** Versiones guardadas en Drive, de la más nueva a la más antigua */
export async function listVersions(path: string, state: CloudState | null, d: Drive): Promise<{ id: string; when: string }[]> {
  const id = state?.files[path]?.id;
  if (!id) return [];
  return (await d.revisions(id)).map((r) => ({ id: r.id, when: r.modifiedTime })).sort((a, b) => b.when.localeCompare(a.when));
}
export async function openVersion(path: string, revisionId: string, state: CloudState | null, d: Drive): Promise<string> {
  const id = state?.files[path]?.id;
  if (!id) throw new DriveError('not-found');
  return d.revision(id, revisionId);
}
