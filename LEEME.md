# GuionStudio para Android

Versión Android (APK) de GuionStudio, hecha con Capacitor a partir de la misma
app web React/Vite del programa de escritorio. Esta carpeta es independiente:
**no modifica nada** dentro de `../guionstudio`.

## Qué hay aquí

| Ruta | Qué es |
|---|---|
| `app-debug.apk` | El APK de depuración listo para instalar |
| `GuionStudio-<versión>-debug.apk` | Copia del mismo APK con la versión en el nombre |
| `sincronizar-y-compilar.sh` | Copia el código del escritorio, aplica los ajustes de Android y recompila |
| `parches/android.patch` | Ajustes solo para Android (descargas, Medias, `/api/local`) |
| `web/` | Copia de la app web + proyecto Capacitor (`web/android/` es el proyecto Android) |

Herramientas usadas (instaladas en tu carpeta personal, sin sudo):
JDK 21 en `~/.local/jdk-21…` y Android SDK en `~/Android/Sdk`.

## Instalar en el móvil

**Opción A — copiando el archivo**
1. Copia `app-debug.apk` al móvil (cable USB, Drive, Telegram, etc.).
2. Ábrelo desde la app Archivos del móvil.
3. Android pedirá permitir «instalar apps desconocidas» para esa app; acéptalo e instala.

**Opción B — con adb (cable USB)**
1. En el móvil: Ajustes → Información del teléfono → toca 7 veces «Número de compilación».
   Luego Ajustes → Sistema → Opciones de desarrollador → activa «Depuración USB».
2. Conecta el cable y acepta el aviso en el móvil.
3. En el ordenador:
   ```bash
   ~/Android/Sdk/platform-tools/adb install -r ~/Projects/iAStudio/guionstudio-android/app-debug.apk
   ```

Al reinstalar una versión nueva encima (`-r`, o abriendo el APK nuevo) se conservan
tus proyectos.

## Recompilar tras cambiar el programa de escritorio

```bash
~/Projects/iAStudio/guionstudio-android/sincronizar-y-compilar.sh
```

El script copia `src/`, `public/`, `index.html`, `tsconfig.json` y `vite.config.ts`
del escritorio (que ya incluye la Carpeta madre de Android y la Sincronización LAN),
aplica `parches/android.patch`, une las dependencias y la versión
de `package.json`, compila la web y genera de nuevo `app-debug.apk`.
Si el parche deja de encajar (porque cambiaste esas mismas líneas en el escritorio),
el script se detiene y avisa: hay que rehacer el parche en `parches/`.

## Sincronización LAN con el PC

Se sincroniza por wifi, sin internet, con GuionStudio de escritorio 2.38.0 o posterior:
las Carpetas madre y la **base** (proyectos recientes con su contenido, borradores de
recuperación y diccionario personal). Las preferencias (tema, zoom, papel) no se tocan.

**Identidad:** cada dispositivo tiene «nombre del dispositivo · nombre del autor»
(por ejemplo «Pixel 8 · Carlos Pérez»). Solo se sincroniza si el **autor coincide**
en los dos (sin importar mayúsculas ni tildes). Se ve y se cambia en el propio diálogo.

1. En el móvil, activa el **punto de acceso wifi** y conecta el PC a esa wifi.
2. En el PC: Carpeta madre → **Sincronización LAN**. Escribe tu nombre de autor; verás
   un código de 6 cifras. El PC solo acepta conexiones con esa ventana abierta (puerto 47831).
3. En el móvil: Carpeta madre → **Sincronización LAN**, con el mismo autor. Busca el PC
   (o escribe la IP que muestra el PC). La primera vez pide el código. Si el autor no
   coincide, ofrece usar el del PC.
4. Elige **Este proyecto** o **Todos los proyectos**, si incluir la base, y la dirección:
   **Móvil → PC** o **PC → móvil**.
5. **Comparar** muestra lo nuevo, lo que se sobrescribirá (avisando si el destino tiene
   una versión más reciente) y, solo si marcas la casilla, lo que se borrará. Nada se
   copia hasta pulsar «Sincronizar ahora».
   Si el mismo proyecto ha cambiado en los dos, se juntan los cambios escena por escena; si
   coinciden en la misma, se enseñan las dos y eliges tú. Antes se guarda una copia.
6. Si la base llega al PC, el PC ofrece «Recargar ahora»; si llega al móvil, igual en el móvil.

Lo que se borra en el PC va a su papelera; en el móvil se borra definitivamente.
La app guarda como máximo 8 proyectos recientes: si al juntar hay más, el resumen dice cuáles quedan fuera.

## Qué cambia en Android

Funciona igual: editor, estructura, escaleta, historia, importar y exportar.

- **Carpeta madre**: es real, con la misma estructura que en escritorio, dentro del
  almacenamiento de la app (`Android/data/com.carlos.guionstudio/files/GuionStudio/`).
  Se borra si desinstalas la app: sincroniza antes con el PC.
- **Medias** muestra las fotos y vídeos de la carpeta Referencias del móvil.
- «Abrir en Archivos» y «Cambiar ubicación» solo existen en escritorio.
- **Exportar** un archivo suelto lo guarda en `Documentos/GuionStudio`; si Android no
  deja escribir ahí, se abre el menú Compartir. La exportación completa va a la Carpeta madre.
- Las fuentes del editor se cargan de Google Fonts: sin internet se usan las del sistema.
- La interfaz es la misma que en escritorio; en móvil se ve mejor en horizontal o en tablet.
- Es un APK *de depuración*: sirve para uso personal, no para subirlo a Google Play.
