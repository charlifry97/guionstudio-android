// La sesión de Google de la app: una sola, con el adaptador del sistema en el que corre (si lo hay).
import { drive, type Drive } from './drive';
import { googleAuth, type GoogleAuth, type GoogleNative } from './googleAuth';

let native: GoogleNative | null = null;
let session: GoogleAuth | null = null;
/** Cada sistema registra su adaptador al arrancar */
export const setGoogleNative = (n: GoogleNative | null): void => {
  native = n;
  session = null;
};
export const googleSession = (): GoogleAuth => (session ??= googleAuth(native));
/** Drive con la cuenta de la sesión; null si no hay cuenta */
export const cloudDrive = (): Drive | null => (googleSession().account() ? drive((fresh) => googleSession().token(fresh)) : null);
