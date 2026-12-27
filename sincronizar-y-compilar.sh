#!/usr/bin/env bash
# Copia el código web de GuionStudio (escritorio) a la versión Android,
# le aplica los ajustes de Android y compila un APK de depuración.
# No escribe nada dentro de la carpeta del programa de escritorio.
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
ESCRITORIO="${ESCRITORIO:-$AQUI/../guionstudio}"
WEB="$AQUI/web"

export JAVA_HOME="${JAVA_HOME:-$(ls -d "$HOME"/.local/jdk-21* 2>/dev/null | sort | tail -1)}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

[ -d "$ESCRITORIO/src" ] || { echo "No encuentro el programa de escritorio en $ESCRITORIO"; exit 1; }
[ -x "$JAVA_HOME/bin/java" ] || { echo "Falta el JDK 21 (JAVA_HOME=$JAVA_HOME)"; exit 1; }
[ -d "$ANDROID_HOME/platforms" ] || { echo "Falta el Android SDK en $ANDROID_HOME"; exit 1; }

echo "==> 1/5 Copiando el código web desde $ESCRITORIO"
rsync -a --delete "$ESCRITORIO/src/" "$WEB/src/"
rsync -a --delete "$ESCRITORIO/public/" "$WEB/public/"
cp "$ESCRITORIO/index.html" "$ESCRITORIO/tsconfig.json" "$ESCRITORIO/vite.config.ts" "$WEB/"

echo "==> 2/5 Aplicando los ajustes de Android"
cp "$AQUI/parches/androidBridge.ts" "$WEB/src/lib/androidBridge.ts"
if ! (cd "$WEB" && patch -p1 --forward --no-backup-if-mismatch -r - < "$AQUI/parches/android.patch"); then
  echo
  echo "El parche de Android no encaja con el código nuevo del escritorio."
  echo "Revisa parches/android.patch (los archivos que cambiaron) y vuelve a ejecutar."
  exit 1
fi

echo "==> 3/5 Uniendo dependencias y versión de package.json"
node - "$ESCRITORIO/package.json" "$WEB/package.json" <<'EOF'
const fs = require('fs');
const [src, dst] = process.argv.slice(2);
const a = JSON.parse(fs.readFileSync(src, 'utf8'));
const b = JSON.parse(fs.readFileSync(dst, 'utf8'));
b.version = a.version;
b.scripts = { ...a.scripts, ...b.scripts };
for (const k of ['dependencies', 'devDependencies']) {
  const caps = Object.fromEntries(Object.entries(b[k] || {}).filter(([n]) => n.startsWith('@capacitor/')));
  b[k] = { ...(a[k] || {}), ...caps };
}
fs.writeFileSync(dst, JSON.stringify(b, null, 2) + '\n');
console.log('Versión', b.version);
EOF
VERSION="$(node -p "require('$WEB/package.json').version")"
CODIGO="$(echo "$VERSION" | awk -F. '{print $1*10000 + $2*100 + $3}')"
sed -i -E "s/versionCode [0-9]+/versionCode $CODIGO/; s/versionName \"[^\"]*\"/versionName \"$VERSION\"/" \
  "$WEB/android/app/build.gradle"

echo "==> 4/5 Compilando la web"
cd "$WEB"
npm install --no-audit --no-fund
npm run build
npx cap sync android

echo "==> 5/5 Compilando el APK"
cd "$WEB/android"
./gradlew assembleDebug
cp app/build/outputs/apk/debug/app-debug.apk "$AQUI/app-debug.apk"
cp app/build/outputs/apk/debug/app-debug.apk "$AQUI/GuionStudio-$VERSION-debug.apk"
echo
echo "Listo: $AQUI/app-debug.apk  (versión $VERSION)"
if command -v adb >/dev/null && adb get-state >/dev/null 2>&1; then
  echo "Hay un móvil conectado. Para instalar:  adb install -r \"$AQUI/app-debug.apk\""
fi
