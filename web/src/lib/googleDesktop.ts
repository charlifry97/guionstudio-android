// Adaptador de Google del escritorio (lanzador GTK): el servidor local abre el navegador y guarda la ficha en el llavero.
import { DriveError } from './drive';
import type { GoogleNative } from './googleAuth';

type Post = (what: string, body?: Record<string, string>) => Promise<Record<string, string | null>>;
const post: Post = async (what, body = {}) => {
  let r: Response;
  try {
    r = await fetch(`/api/google/${what}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new DriveError('offline');
  }
  if (!r.ok) throw new DriveError('failed');
  return (await r.json()) as Record<string, string | null>;
};

export function desktopGoogle(send: Post = post): GoogleNative {
  return {
    redirect: '',
    prepare: async () => String((await send('prepare')).redirect),
    authorize: async (url) => String((await send('authorize', { url })).back),
    saveSecret: async (value) => void (await send('secret-save', { value })),
    loadSecret: async () => (await send('secret-get')).value ?? null,
    clearSecret: async () => void (await send('secret-clear')),
  };
}
