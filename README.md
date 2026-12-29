<div align="center">

# GuionStudio para Android

**Tu guion también cabe en el bolsillo.**

[**Descargar el APK**](https://github.com/charlifry97/guionstudio-android/releases/latest) ·
[Página del proyecto](https://charlifry97.github.io/GuionStudio/) ·
[Versión de escritorio](https://github.com/charlifry97/GuionStudio)

<p>
  <img src="https://raw.githubusercontent.com/charlifry97/GuionStudio/main/docs/capturas/movil-inicio.png" width="22%" alt="Inicio">
  <img src="https://raw.githubusercontent.com/charlifry97/GuionStudio/main/docs/capturas/movil-guion.png" width="22%" alt="Guion">
  <img src="https://raw.githubusercontent.com/charlifry97/GuionStudio/main/docs/capturas/movil-estructura.png" width="22%" alt="Estructura">
  <img src="https://raw.githubusercontent.com/charlifry97/GuionStudio/main/docs/capturas/movil-formato.png" width="22%" alt="Formato">
</p>

</div>

La misma app que [GuionStudio para Linux](https://github.com/charlifry97/GuionStudio), adaptada al móvil: paneles que se abren deslizando desde el borde, menú «Formato», tarjetas que se reordenan con una pulsación larga y gesto Atrás que cierra lo que tengas abierto.

- **Guion** con formato automático, estructura, escaleta, personajes y locaciones.
- **Historia**: logline, storyline, sinopsis y argumento, fichas de personajes y modelo actancial.
- **Tablero**: escenas en tarjetas que reordenan el guion.
- **Colaboración**: envía el guion por enlace, archivo o wifi, y decide qué aceptas de lo que te devuelven.
- **Carpeta madre** en `Documentos/GuionStudio/<proyecto>`, igual que en el PC.
- **Sincronización LAN** con el PC: crea el punto de acceso wifi en el móvil, conecta el PC y sincroniza todo o solo las carpetas que elijas; lo escrito en los dos se junta.
- **Exporta** a Final Draft, Word, PDF, HTML, RTF, Fountain y texto (se guardan en `Documentos/GuionStudio` o se comparten).

## Instalar

1. Descarga `GuionStudio-4.0.0-debug.apk` desde [Releases](https://github.com/charlifry97/guionstudio-android/releases/latest).
2. Ábrelo en el móvil y permite instalar apps de origen desconocido.
3. La primera vez, en la Carpeta madre pulsa **«Usar Documentos/GuionStudio»** y concede el acceso a los archivos.

Se instala encima de versiones anteriores y conserva tus proyectos.

## Compilar

Este repositorio toma el código web del escritorio, le aplica los ajustes de `parches/` y genera el APK con Capacitor. Instrucciones en [LEEME.md](LEEME.md):

```bash
./sincronizar-y-compilar.sh
```

## Licencia

[GPL-3.0](COPYING), como el programa de escritorio.
