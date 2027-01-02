// Cliente mínimo de Google Drive (API REST v3) con el permiso drive.file: solo ve lo que crea GuionStudio.
// Sin servidor propio: habla directamente con Google usando la ficha de acceso del guionista.
/** Da una ficha de acceso válida; fresh = true la pide nueva aunque la guardada no haya caducado */
export type Token = (fresh?: boolean) => Promise<string>;
export interface DriveFile {
  id: string;
  name: string;
  modifiedTime: string;
  md5Checksum?: string;
  parents?: string[];
}
type Code = 'offline' | 'auth' | 'cancelled' | 'quota' | 'not-found' | 'bad-email' | 'failed';
export class DriveError extends Error {
  constructor(public code: Code) {
    super(code);
  }
}

const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER = 'application/vnd.google-apps.folder';
const FIELDS = 'id,name,modifiedTime,md5Checksum,parents';
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

export function drive(token: Token, net: typeof fetch = (...a) => fetch(...a)) {
  async function call(url: string, init: RequestInit = {}, share = false, retried = false): Promise<Response> {
    let r: Response;
    try {
      r = await net(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${await (retried ? token(true) : token())}` } });
    } catch (e) {
      if (e instanceof DriveError) throw e;
      throw new DriveError('offline');
    }
    if (r.ok) return r;
    // Ficha caducada antes de tiempo o acceso quitado: una ficha nueva y un solo reintento
    if (r.status === 401 && !retried) return call(url, init, share, true);
    if (r.status === 401) throw new DriveError('auth');
    if (r.status === 404) throw new DriveError('not-found');
    if (share && r.status === 400) throw new DriveError('bad-email');
    if (r.status === 403 && (await r.clone().text()).includes('storageQuotaExceeded')) throw new DriveError('quota');
    throw new DriveError('failed');
  }
  const json = async <T>(r: Response) => (await r.json()) as T;
  const search = async (q: string) =>
    (await json<{ files: DriveFile[] }>(await call(`${API}?q=${encodeURIComponent(`${q} and trashed = false`)}&fields=files(${FIELDS})&pageSize=1000`))).files;

  return {
    async folder(name: string, parent?: string): Promise<string> {
      const found = await search(`name = '${esc(name)}' and mimeType = '${FOLDER}'${parent ? ` and '${parent}' in parents` : ''}`);
      if (found[0]) return found[0].id;
      const made = await call(`${API}?fields=id`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mimeType: FOLDER, ...(parent ? { parents: [parent] } : {}) }),
      });
      return (await json<{ id: string }>(made)).id;
    },
    list: (folderId: string) => search(`'${folderId}' in parents`),
    async put(name: string, content: string, folderId: string, fileId?: string): Promise<DriveFile> {
      const b = `gs${Math.random().toString(36).slice(2)}`;
      const meta = fileId ? { name } : { name, parents: [folderId] };
      const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/octet-stream\r\n\r\n${content}\r\n--${b}--`;
      const r = await call(`${UPLOAD}${fileId ? `/${fileId}` : ''}?uploadType=multipart&fields=${FIELDS}`, {
        method: fileId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${b}` },
        body,
      });
      return json<DriveFile>(r);
    },
    get: async (fileId: string) => (await call(`${API}/${fileId}?alt=media`)).text(),
    async revisions(fileId: string) {
      return (await json<{ revisions: { id: string; modifiedTime: string }[] }>(await call(`${API}/${fileId}/revisions?fields=revisions(id,modifiedTime)`))).revisions;
    },
    revision: async (fileId: string, revisionId: string) => (await call(`${API}/${fileId}/revisions/${revisionId}?alt=media`)).text(),
    async share(fileId: string, email: string): Promise<void> {
      await call(`${API}/${fileId}/permissions?sendNotificationEmail=true`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'reader', type: 'user', emailAddress: email }),
      }, true);
    },
  };
}
export type Drive = ReturnType<typeof drive>;
