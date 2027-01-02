// La carpeta «Coescritura · <proyecto>» en el Drive del autor: una por proyecto, compartida para leer con cada
// coguionista que tenga correo. Solo es la copia visible: la coescritura sigue por la sala del buzón.
import { DriveError, type Drive } from './drive';
import { validEmail } from './driveSend';
import { hashOf } from './hash';
import { serializeProject } from './storage';
import type { ProjectDocument } from '../types/guion';

export interface CoFolder {
  folder: string;
  file: string;
  /** Correos con los que ya se compartió */
  shared: string[];
  /** Huella de lo último subido */
  sent: string;
}
export const coFolderOf = (doc: ProjectDocument): CoFolder | undefined => doc.extra.coDrive as CoFolder | undefined;
/** Cortar a un coguionista no le quita la carpeta de Drive compartida: hay que avisarlo */
export const keepsDriveAccess = (doc: ProjectDocument): boolean => Boolean(coFolderOf(doc)?.shared.length);
const withFolder = (doc: ProjectDocument, f: CoFolder): ProjectDocument => ({ ...doc, extra: { ...doc.extra, coDrive: f }, modified: true });
/** El proyecto sin lo que es solo del autor */
function coText(doc: ProjectDocument): string {
  const { cowriters: _c, coPieces: _q, reviews: _r, reviewing: _g, coDrive: _d, ...project } = serializeProject(doc);
  return JSON.stringify(project, null, 2);
}
const fileName = (doc: ProjectDocument) => `${doc.projectTitle || 'Guion'}.guion`;

export async function shareCoFolder(doc: ProjectDocument, email: string, d: Drive): Promise<ProjectDocument> {
  const mail = email.trim().toLowerCase();
  if (!validEmail(mail)) throw new DriveError('bad-email');
  let f = coFolderOf(doc);
  if (!f) {
    const folder = await d.folder(`Coescritura · ${doc.projectTitle || 'Guion'}`);
    const text = coText(doc);
    f = { folder, file: (await d.put(fileName(doc), text, folder)).id, shared: [], sent: hashOf(text) };
  }
  if (f.shared.includes(mail)) return withFolder(doc, f);
  await d.share(f.folder, mail);
  return withFolder(doc, { ...f, shared: [...f.shared, mail] });
}

/** Sube la versión nueva al mismo archivo; null si no ha cambiado nada */
export async function updateCoFolder(doc: ProjectDocument, d: Drive): Promise<ProjectDocument | null> {
  const f = coFolderOf(doc);
  if (!f) return null;
  const text = coText(doc);
  if (hashOf(text) === f.sent) return null;
  await d.put(fileName(doc), text, f.folder, f.file);
  return withFolder(doc, { ...f, sent: hashOf(text) });
}
