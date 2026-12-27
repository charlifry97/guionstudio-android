// Puente con la app Android (Capacitor). Solo existe en la copia para Android.
// No importa paquetes de Capacitor: usa los plugins nativos que Capacitor
// expone en window.Capacitor.Plugins, así la app web sigue compilando igual.

type CapPlugins = {
  Filesystem?: {
    writeFile: (o: {
      path: string;
      data: string;
      directory: string;
      recursive?: boolean;
    }) => Promise<{ uri: string }>;
  };
  Share?: {
    share: (o: { title?: string; text?: string; files?: string[]; dialogTitle?: string }) => Promise<unknown>;
  };
};

type Cap = { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: CapPlugins };

const cap = (): Cap | undefined => (window as unknown as { Capacitor?: Cap }).Capacitor;

export const isAndroidApp = (): boolean => {
  const c = cap();
  return Boolean(c?.isNativePlatform?.() && c.getPlatform?.() === 'android');
};

export const ANDROID_FOLDER_NOTICE =
  'La Carpeta madre y las Medias solo están en la versión de escritorio. En Android tus proyectos se guardan dentro de la app; usa Exportar para sacar los archivos (se guardan en Documentos/GuionStudio).';

function toast(message: string) {
  const el = document.createElement('div');
  el.textContent = message;
  el.style.cssText =
    'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:90vw;z-index:99999;' +
    'background:#222;color:#fff;padding:10px 16px;border-radius:10px;font:14px sans-serif;' +
    'box-shadow:0 4px 16px rgba(0,0,0,.3);text-align:center';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/**
 * Sustituye a la descarga del navegador (que no funciona en el WebView de Android):
 * guarda el archivo en Documentos/GuionStudio y, si no se puede, abre el menú Compartir.
 */
export async function androidSaveFile(blob: Blob, fileName: string): Promise<void> {
  const plugins = cap()?.Plugins ?? {};
  const fs = plugins.Filesystem;
  if (!fs) {
    toast('No se pudo guardar: falta el módulo de archivos de Android.');
    return;
  }
  const safeName = fileName.replace(/[\\/:*?"<>|]/g, '_');
  const data = await blobToBase64(blob);
  try {
    await fs.writeFile({ path: `GuionStudio/${safeName}`, data, directory: 'DOCUMENTS', recursive: true });
    toast(`Guardado en Documentos/GuionStudio/${safeName}`);
    return;
  } catch {
    // Sin acceso a Documentos: se comparte desde la caché
  }
  try {
    const { uri } = await fs.writeFile({ path: safeName, data, directory: 'CACHE', recursive: true });
    if (plugins.Share) {
      await plugins.Share.share({ title: safeName, files: [uri], dialogTitle: 'Guardar o enviar archivo' });
    } else {
      toast('Archivo creado, pero no se pudo abrir el menú Compartir.');
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (!/cancel/i.test(msg)) toast(`No se pudo guardar el archivo: ${msg}`);
  }
}
