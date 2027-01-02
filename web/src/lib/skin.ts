// Estilo de la interfaz (5.0): Clásico, Cartel (el de la web nueva) o Vidrio (cristal teñido con sus colores).
// Se combina con claro u oscuro. La hoja del guion no cambia nunca.
import type { UILanguage } from '../types/guion';

export type Skin = 'classic' | 'cartel' | 'vidrio';
export const SKINS: Skin[] = ['classic', 'cartel', 'vidrio'];
const KEY = 'guionstudio.skin.v1';

export function loadSkin(): Skin {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'cartel' || v === 'vidrio' ? v : 'classic';
  } catch {
    return 'classic';
  }
}
export function applySkin(skin: Skin): void {
  const root = document.documentElement;
  root.classList.toggle('gs-skin-cartel', skin === 'cartel');
  root.classList.toggle('gs-skin-vidrio', skin === 'vidrio');
}
export function saveSkin(skin: Skin): void {
  try {
    localStorage.setItem(KEY, skin);
  } catch {
    // Sin almacenamiento: vale para esta sesión
  }
  applySkin(skin);
}

export const SKIN_DICT: Record<UILanguage, { title: string } & Record<Skin, string>> = {
  es: { title: 'Estilo', classic: 'Clásico', cartel: 'Cartel', vidrio: 'Vidrio' },
  en: { title: 'Style', classic: 'Classic', cartel: 'Poster', vidrio: 'Glass' },
  fr: { title: 'Style', classic: 'Classique', cartel: 'Affiche', vidrio: 'Verre' },
  pt: { title: 'Estilo', classic: 'Clássico', cartel: 'Cartaz', vidrio: 'Vidro' },
};
