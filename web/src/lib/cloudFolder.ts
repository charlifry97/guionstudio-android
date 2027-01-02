// Puente entre la Carpeta madre (por proyecto, con folderRequest) y la nube de Drive (syncCloud).
// Entran los proyectos abiertos y recientes de este dispositivo y los que ya están en Drive.
import { DriveError, type Drive } from './drive';
import { CLOUD_FOLDER, cloudKey, syncCloud, isScript, type CloudResult, type CloudState, type LocalFile } from './driveSync';
import { folderRequest, fromBase64, toBase64, type FolderReply } from './folderBridge';
import { hashOf } from './hash';
import { parseImportedFile } from './storage';
import type { RecentProjectEntry } from '../types/guion';

type Req = (project: string, action: string, extra?: Record<string, string>) => Promise<FolderReply>;
const STATE = 'guionstudio.drive.state.v1';
const MEDIA = 'guionstudio.drive.media.v1';
export const cloudMedia = (): boolean => localStorage.getItem(MEDIA) === '1';
export const setCloudMedia = (on: boolean): void => localStorage.setItem(MEDIA, on ? '1' : '0');
export const loadCloudState = (): CloudState | null => {
  try {
    return JSON.parse(localStorage.getItem(STATE) ?? 'null') as CloudState | null;
  } catch {
    return null;
  }
};
export const forgetCloudState = (): void => localStorage.removeItem(STATE);
const decode = (data?: string) => new TextDecoder().decode(fromBase64(data ?? ''));

/** Los archivos de esos proyectos que van a la nube, con su ruta «Proyecto/…» */
export async function localFiles(projects: string[], media: boolean, req: Req = folderRequest): Promise<LocalFile[]> {
  const out: LocalFile[] = [];
  for (const project of new Set(projects.filter(Boolean).map(cloudKey))) {
    // peek: un reciente cuya carpeta ya no existe no se vuelve a crear
    const list = await req(project, 'list', { peek: '1' }).catch(() => null);
    for (const e of list?.entries ?? []) {
      if (e.dir || e.path.startsWith('.') || (!isScript(e.path) && !media)) continue;
      const got = await req(project, 'read', { path: e.path }).catch(() => null);
      if (got) out.push({ path: `${project}/${e.path}`, text: isScript(e.path) ? decode(got.data) : got.data ?? '', mtime: got.mtime ?? 0 });
    }
  }
  return out;
}

/**
 * Escribe lo que llega de Drive sin pisar nada: lo leído en esta pasada, solo si sigue con la fecha leída;
 * lo no leído, solo si no existe. Devuelve lo que no se pudo escribir.
 */
export async function writeFiles(files: { path: string; text: string }[], read: Map<string, number> = new Map(), req: Req = folderRequest): Promise<string[]> {
  const failed: string[] = [];
  for (const { path, text } of files) {
    const cut = path.indexOf('/');
    const [project, rel] = [path.slice(0, cut), path.slice(cut + 1)];
    const data = isScript(rel) ? toBase64(text) : text;
    const mtime = read.get(path);
    await req(project, 'overwrite', mtime === undefined ? { path: rel, data, create: '1' } : { path: rel, data, mtime: String(mtime) }).catch(() => failed.push(path));
  }
  return failed;
}

/** Una pasada completa: lee, sincroniza con Drive, escribe lo que baja y guarda el estado */
export async function syncMotherFolder(projects: string[], d: Drive, req: Req = folderRequest): Promise<CloudResult & { failed: string[] }> {
  const media = cloudMedia();
  let before = loadCloudState();
  let folderId = before?.folderId ?? (await d.folder(CLOUD_FOLDER));
  const listed = await d.list(folderId).catch(async (e: unknown) => {
    // La carpeta guardada ya no está (se borró, u otra cuenta): se empieza de nuevo con la que haya o una nueva
    if (!before || !(e instanceof DriveError && e.code === 'not-found')) throw e;
    before = null;
    folderId = await d.folder(CLOUD_FOLDER);
    return d.list(folderId);
  });
  // También los proyectos que ya están en Drive: lo que exista aquí se lee y se compara, nunca se pisa sin leerlo
  const local = await localFiles([...projects, ...listed.map((f) => f.name.split('/')[0])], media, req);
  const result = await syncCloud(local, d, before, { media, folderId, listed });
  const failed = await writeFiles([...result.download, ...result.merged], new Map(local.map((f) => [f.path, f.mtime])), req);
  // Lo que no se pudo escribir vuelve a como estaba: la próxima pasada lo repite sin subir nada viejo encima
  for (const path of failed) {
    const prev = before?.files[path];
    if (prev) result.state.files[path] = prev;
    else delete result.state.files[path];
  }
  localStorage.setItem(STATE, JSON.stringify(result.state));
  const written = ({ path }: { path: string }) => !failed.includes(path);
  return { ...result, download: result.download.filter(written), merged: result.merged.filter(written), failed };
}

/** Proyectos que llegan de Drive y este dispositivo no conocía: entran en Recientes, con su versión más alta */
export function arrivedProjects(download: { path: string; text: string }[], known: string[], now = Date.now()): RecentProjectEntry[] {
  const seen = new Set(known.filter(Boolean).map(cloudKey));
  const last = new Map<string, { path: string; text: string }>();
  for (const f of [...download].sort((a, b) => a.path.localeCompare(b.path, 'es', { numeric: true }))) {
    const project = f.path.split('/')[0];
    if (isScript(f.path) && !seen.has(project)) last.set(project, f);
  }
  return [...last].flatMap(([title, { path, text }]) => {
    const name = path.split('/').pop()!;
    try {
      const { project, isProject } = parseImportedFile(text, name);
      return isProject ? [{ id: `recent-${name}`, name, title: project.title || title, updatedAt: now, project }] : [];
    } catch {
      return []; // un archivo dañado no impide ver los demás
    }
  });
}

/** Una pasada cada vez: si hay una en marcha, se espera a que acabe; now() avisa de los errores */
export function oneAtATime(run: () => Promise<void>) {
  let current: Promise<void> | null = null;
  return {
    busy: () => current !== null,
    async now(): Promise<void> {
      while (current) await current.catch(() => undefined);
      const mine = run();
      current = mine;
      try {
        await mine;
      } finally {
        if (current === mine) current = null;
      }
    },
  };
}

export type CloudStatus = 'ok' | 'syncing' | 'offline' | 'quota' | 'expired';
/** Cómo está la nube, según la última pasada */
export function cloudStatus(busy: boolean, error: unknown): CloudStatus {
  if (busy) return 'syncing';
  if (!error) return 'ok';
  const code = (error as { code?: string }).code;
  return code === 'quota' ? 'quota' : code === 'auth' ? 'expired' : 'offline';
}
/** ¿Hay guiones cambiados aquí que aún no están en Drive? */
export const pendingUpload = (local: LocalFile[], state: CloudState | null): boolean =>
  local.some((f) => isScript(f.path) && hashOf(f.text) !== state?.files[f.path]?.hash);
