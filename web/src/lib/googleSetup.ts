// Al arrancar: el cliente y el adaptador de Google del sistema en el que corre la app.
import { isIOSApp, isMobileApp, mobileGoogle } from './androidBridge';
import { foldersBridge } from './folderBridge';
import { GOOGLE_CLIENTS, setGoogleClient } from './googleConfig';
import { desktopGoogle } from './googleDesktop';
import type { GoogleNative } from './googleAuth';
import { setGoogleNative } from './googleSession';

export function setupGoogle(): void {
  // GuionStudio en el navegador (web/usar.html): la página que lo contiene pide el permiso a Google
  const web = (window as { gsGoogle?: GoogleNative }).gsGoogle;
  if (web) return setGoogleNative(web);
  if (isMobileApp()) {
    // Google aparece en el móvil cuando Carlos ha creado su cliente (Android: paquete y firma; iPhone: su identificador)
    const client = isIOSApp() ? GOOGLE_CLIENTS.ios : GOOGLE_CLIENTS.android;
    const native = client.id ? mobileGoogle(GOOGLE_CLIENTS.ios.id) : null;
    if (!native) return;
    setGoogleClient(client);
    setGoogleNative(native);
    return;
  }
  // Linux, Mac y Windows sirven la app con el mismo servidor local, que tiene las rutas /api/google
  if (!foldersBridge()) return;
  setGoogleClient(GOOGLE_CLIENTS.desktop);
  setGoogleNative(desktopGoogle());
}
