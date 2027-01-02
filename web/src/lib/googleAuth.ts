// Entrar con Google (OAuth 2.0 con PKCE, sin servidor propio). Cada sistema aporta lo mínimo: abrir el navegador
// y guardar la ficha de renovación en su almacén seguro. La ficha de acceso solo vive en memoria.
import { googleClient } from './googleConfig';
import { DriveError } from './drive';

export interface GoogleNative {
  /** La dirección a la que Google vuelve */
  redirect: string;
  /** Si la dirección solo se sabe al empezar (escritorio: 127.0.0.1 con un puerto libre) */
  prepare?(): Promise<string>;
  /** Abre el navegador del sistema y devuelve la URL de vuelta, con ?code= */
  authorize(url: string): Promise<string>;
  saveSecret(value: string): Promise<void>;
  loadSecret(): Promise<string | null>;
  clearSecret(): Promise<void>;
  /** Android: el sistema da el token sin navegador (AuthorizationClient); sin permiso, null.
   *  interactive = false pide solo lo ya concedido, sin mostrar nada. */
  grant?(interactive: boolean): Promise<{ token: string; expiresIn: number } | null>;
  /** Quita el permiso concedido (Android) */
  revoke?(): Promise<void>;
}
export interface GoogleAccount {
  email: string;
  name: string;
  picture: string;
}

const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';
const TOKEN = 'https://oauth2.googleapis.com/token';
export const GOOGLE_SCOPES = ['https://www.googleapis.com/auth/drive.file', 'openid', 'email', 'profile'];
const ACCOUNT = 'guionstudio.google.account.v1';

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = (n: number) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => chars[x % chars.length]).join('');
};
const challenge = async (verifier: string) => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
function accountFrom(idToken: string): GoogleAccount {
  const part = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (x) => x.charCodeAt(0)))) as Partial<GoogleAccount>;
  return { email: c.email ?? '', name: c.name ?? '', picture: c.picture ?? '' };
}

export function googleAuth(native: GoogleNative | null, net: typeof fetch = (...a) => fetch(...a), now: () => number = Date.now) {
  let access: { token: string; until: number } | null = null;
  // Android no necesita el identificador en la app: Google reconoce el paquete y su firma
  const available = Boolean(native && (native.grant || googleClient().id));

  async function exchange(params: Record<string, string>) {
    const { id, secret } = googleClient();
    let r: Response;
    try {
      r = await net(TOKEN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: id, ...(secret ? { client_secret: secret } : {}), ...params }).toString(),
      });
    } catch {
      throw new DriveError('offline');
    }
    const data = (await r.json()) as { access_token?: string; expires_in?: number; refresh_token?: string; id_token?: string; error?: string };
    if (!r.ok || !data.access_token) throw new DriveError(data.error === 'invalid_grant' ? 'auth' : 'failed');
    // Un minuto de margen para no usar una ficha a punto de caducar
    access = { token: data.access_token, until: now() + ((data.expires_in ?? 3600) - 60) * 1000 };
    return data;
  }
  // Vía de token directo (Android)
  async function granted(interactive: boolean): Promise<string> {
    const g = await native!.grant!(interactive);
    if (!g) throw new DriveError(interactive ? 'cancelled' : 'auth');
    access = { token: g.token, until: now() + (g.expiresIn - 60) * 1000 };
    return g.token;
  }
  const forget = async () => {
    access = null;
    localStorage.removeItem(ACCOUNT);
    await native?.clearSecret();
  };

  return {
    available,
    account(): GoogleAccount | null {
      try {
        return JSON.parse(localStorage.getItem(ACCOUNT) ?? 'null') as GoogleAccount | null;
      } catch {
        return null;
      }
    },
    async signIn(): Promise<GoogleAccount> {
      if (!native || !available) throw new DriveError('failed');
      if (native.grant) {
        const token = await granted(true);
        let r: Response;
        try {
          r = await net(USERINFO, { headers: { Authorization: `Bearer ${token}` } });
        } catch {
          throw new DriveError('offline');
        }
        const c = (await r.json()) as Partial<GoogleAccount>;
        const acc = { email: c.email ?? '', name: c.name ?? '', picture: c.picture ?? '' };
        localStorage.setItem(ACCOUNT, JSON.stringify(acc));
        return acc;
      }
      const redirect = native.prepare ? await native.prepare() : native.redirect;
      const verifier = random(64);
      const state = random(24);
      const url = `${AUTH}?${new URLSearchParams({
        client_id: googleClient().id,
        redirect_uri: redirect,
        response_type: 'code',
        scope: GOOGLE_SCOPES.join(' '),
        code_challenge: await challenge(verifier),
        code_challenge_method: 'S256',
        state,
        access_type: 'offline',
        prompt: 'consent',
      })}`;
      const back = new URL(await native.authorize(url));
      if (back.searchParams.get('state') !== state) throw new Error('state');
      const code = back.searchParams.get('code');
      if (!code) throw new DriveError('failed');
      const data = await exchange({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect });
      if (data.refresh_token) await native.saveSecret(data.refresh_token);
      const acc = accountFrom(data.id_token ?? '');
      localStorage.setItem(ACCOUNT, JSON.stringify(acc));
      return acc;
    },
    async token(fresh = false): Promise<string> {
      if (!fresh && access && now() < access.until) return access.token;
      if (native?.grant) {
        try {
          return await granted(false);
        } catch (e) {
          // Solo si Google ya no da permiso; sin conexión, la sesión sigue
          if (e instanceof DriveError && e.code === 'auth') await forget();
          throw e;
        }
      }
      const refresh = await native?.loadSecret();
      if (!refresh) throw new DriveError('auth');
      try {
        return (await exchange({ grant_type: 'refresh_token', refresh_token: refresh })).access_token!;
      } catch (e) {
        // Acceso quitado desde la cuenta de Google: se cierra la sesión aquí, sin tocar nada local
        if (e instanceof DriveError && e.code === 'auth') await forget();
        throw e;
      }
    },
    async signOut() {
      await native?.revoke?.().catch(() => undefined);
      await forget();
    },
  };
}
export type GoogleAuth = ReturnType<typeof googleAuth>;
