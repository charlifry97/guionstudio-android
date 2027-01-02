// Interruptor Online/Offline: en Offline se para la sincronización automática con Drive,
// sin cerrar la sesión de Google. Se guarda en este dispositivo.
const KEY = 'guionstudio:online';
export const isOnlineMode = (): boolean => localStorage.getItem(KEY) !== '0';
export const setOnlineMode = (on: boolean): void => localStorage.setItem(KEY, on ? '1' : '0');
