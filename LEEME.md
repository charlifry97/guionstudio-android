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
| `parches/` | Los ajustes de Android (`android.patch` + `androidBridge.ts`) |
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
del escritorio, aplica `parches/android.patch`, une las dependencias y la versión
de `package.json`, compila la web y genera de nuevo `app-debug.apk`.
Si el parche deja de encajar (porque cambiaste esas mismas líneas en el escritorio),
el script se detiene y avisa: hay que rehacer el parche en `parches/`.

## Qué cambia en Android

Funciona igual: editor, estructura, escaleta, historia, importar y exportar.

- **Exportar** guarda los archivos en `Documentos/GuionStudio` del móvil. Si Android
  no deja escribir ahí, se abre el menú Compartir para guardarlo o enviarlo.
- **Carpeta madre** y **Medias** (fotos y vídeos de Referencias) solo existen en
  escritorio: en Android muestran un aviso. Los proyectos se guardan dentro de la app.
- Las fuentes del editor se cargan de Google Fonts: sin internet se usan las del sistema.
- La interfaz es la misma que en escritorio; en móvil se ve mejor en horizontal o en tablet.
- Es un APK *de depuración*: sirve para uso personal, no para subirlo a Google Play.
