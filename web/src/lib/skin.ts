// Estilo de la interfaz (5.0): Clásico, Cartel (el de la web nueva) o Vidrio (cristal líquido teñido con los
// colores del cartel). Son excluyentes: al elegir uno se quita el otro. Se combinan con claro u oscuro.
// La hoja del guion no cambia nunca.
import type { UILanguage } from '../types/guion';

export type Skin = 'classic' | 'vidrio' | 'cartel';
export const SKINS: Skin[] = ['classic', 'vidrio', 'cartel'];
const KEY = 'guionstudio.skin.v1';
const OLD_GLASS = 'guionstudio.glass.v1';

export function loadSkin(): Skin {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'cartel' || v === 'vidrio') return v;
    // La prueba en que el Vidrio era un interruptor aparte
    return localStorage.getItem(OLD_GLASS) === 'on' ? 'vidrio' : 'classic';
  } catch {
    return 'classic';
  }
}
export function applySkin(skin: Skin): void {
  const root = document.documentElement;
  root.classList.toggle('gs-skin-cartel', skin === 'cartel');
  root.classList.toggle('gs-glass', skin === 'vidrio');
}
export function saveSkin(skin: Skin): void {
  try {
    localStorage.setItem(KEY, skin);
    localStorage.removeItem(OLD_GLASS);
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
