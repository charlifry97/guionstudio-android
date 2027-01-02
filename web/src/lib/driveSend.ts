// «Enviar» por Drive: el paquete va a GuionStudio/Enviados y se comparte, solo para leer, con ese correo.
import { DriveError, type Drive } from './drive';
import { CLOUD_FOLDER } from './driveSync';
import { PACK_EXT } from './review';

export const SENT_FOLDER = 'Enviados';
export const validEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export async function sendByDrive(raw: string, title: string, email: string, d: Drive): Promise<{ fileId: string }> {
  if (!validEmail(email)) throw new DriveError('bad-email');
  const folder = await d.folder(SENT_FOLDER, await d.folder(CLOUD_FOLDER));
  const file = await d.put(`${title || 'Guion'}.${PACK_EXT}`, raw, folder);
  await d.share(file.id, email.trim());
  return { fileId: file.id };
}
