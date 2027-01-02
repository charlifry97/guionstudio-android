// Estilo de la interfaz (5.0): Clásico o Cartel (el de la web nueva). El Vidrio no es un estilo aparte:
// es una capa de cristal líquido que se pone encima del que esté elegido. Todo se combina con claro u oscuro.
// La hoja del guion no cambia nunca.
import type { UILanguage } from '../types/guion';

export type Skin = 'classic' | 'cartel';
export const SKINS: Skin[] = ['classic', 'cartel'];
const KEY = 'guionstudio.skin.v1';
const GLASS = 'guionstudio.glass.v1';

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sin almacenamiento: vale para esta sesión
  }
};

export const loadSkin = (): Skin => (read(KEY) === 'cartel' ? 'cartel' : 'classic');
/** `vidrio` guardado por la primera prueba de la 5.0 cuenta como cristal encendido */
export const loadGlass = (): boolean => read(GLASS) === 'on' || read(KEY) === 'vidrio';

export function applySkin(skin: Skin, glass: boolean): void {
  const root = document.documentElement;
  root.classList.toggle('gs-skin-cartel', skin === 'cartel');
  root.classList.toggle('gs-glass', glass);
}
export function saveSkin(skin: Skin): void {
  write(KEY, skin);
  applySkin(skin, loadGlass());
}
export function saveGlass(on: boolean): void {
  write(GLASS, on ? 'on' : 'off');
  if (read(KEY) === 'vidrio') write(KEY, 'classic');
  applySkin(loadSkin(), on);
}

export const SKIN_DICT: Record<UILanguage, { title: string; glass: string; glassHint: string } & Record<Skin, string>> = {
  es: { title: 'Estilo', classic: 'Clásico', cartel: 'Cartel', glass: 'Vidrio', glassHint: 'Cristal líquido sobre el estilo elegido' },
  en: { title: 'Style', classic: 'Classic', cartel: 'Poster', glass: 'Glass', glassHint: 'Liquid glass over the chosen style' },
  fr: { title: 'Style', classic: 'Classique', cartel: 'Affiche', glass: 'Verre', glassHint: 'Verre liquide sur le style choisi' },
  pt: { title: 'Estilo', classic: 'Clássico', cartel: 'Cartaz', glass: 'Vidro', glassHint: 'Vidro líquido sobre o estilo escolhido' },
};
