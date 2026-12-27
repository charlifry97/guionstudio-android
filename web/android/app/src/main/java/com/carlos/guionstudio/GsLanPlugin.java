package com.carlos.guionstudio;

import android.Manifest;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.media.MediaMetadataRetriever;
import android.media.ThumbnailUtils;
import android.util.Size;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/**
 * Red local para la Sincronización LAN de GuionStudio: busca el PC en las redes
 * del móvil (incluido su punto de acceso wifi), habla con su servidor y pasa los
 * archivos de la Carpeta madre en streaming, sin cargarlos enteros en memoria.
 */
@CapacitorPlugin(name = "GsLan")
public class GsLanPlugin extends Plugin {

    private final ExecutorService work = Executors.newCachedThreadPool();

    private void background(PluginCall call, Task task) {
        work.execute(() -> {
            try {
                task.run();
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : e.toString());
            }
        });
    }

    private interface Task {
        void run() throws Exception;
    }

    // ── Buscar PCs ──

    @PluginMethod
    public void scan(PluginCall call) {
        final int port = call.getInt("port", 47831);
        background(call, () -> {
            Set<String> candidates = new LinkedHashSet<>();
            Set<String> own = new LinkedHashSet<>();
            JSArray networks = new JSArray();
            for (NetworkInterface nif : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                String name = nif.getName().toLowerCase();
                if (!nif.isUp() || nif.isLoopback() || name.startsWith("rmnet") || name.startsWith("ccmni")
                        || name.startsWith("tun") || name.startsWith("dummy") || name.contains("v4-")) continue;
                for (InterfaceAddress ia : nif.getInterfaceAddresses()) {
                    InetAddress addr = ia.getAddress();
                    if (!(addr instanceof Inet4Address) || !addr.isSiteLocalAddress()) continue;
                    byte[] b = addr.getAddress();
                    own.add(addr.getHostAddress());
                    int prefix = Math.max(24, Math.min(30, ia.getNetworkPrefixLength()));
                    int ip = ((b[0] & 255) << 24) | ((b[1] & 255) << 16) | ((b[2] & 255) << 8) | (b[3] & 255);
                    int mask = prefix == 0 ? 0 : -1 << (32 - prefix);
                    int net = ip & mask;
                    int size = 1 << (32 - prefix);
                    networks.put(toIp(net) + "/" + prefix + " (" + nif.getName() + ")");
                    for (int i = 1; i < size - 1; i++) candidates.add(toIp(net + i));
                }
            }
            candidates.removeAll(own);

            ExecutorService pool = Executors.newFixedThreadPool(64);
            List<Future<JSObject>> found = new ArrayList<>();
            for (String host : candidates) {
                found.add(pool.submit(() -> hello(host, port)));
            }
            pool.shutdown();
            pool.awaitTermination(20, TimeUnit.SECONDS);
            JSArray hosts = new JSArray();
            for (Future<JSObject> f : found) {
                try {
                    JSObject h = f.isDone() ? f.get() : null;
                    if (h != null) hosts.put(h);
                } catch (Exception ignored) {
                    // sin respuesta
                }
            }
            JSObject result = new JSObject();
            result.put("hosts", hosts);
            result.put("networks", networks);
            call.resolve(result);
        });
    }

    private static String toIp(int v) {
        return ((v >>> 24) & 255) + "." + ((v >>> 16) & 255) + "." + ((v >>> 8) & 255) + "." + (v & 255);
    }

    private static JSObject hello(String host, int port) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL("http://" + host + ":" + port + "/gs-sync/hola").openConnection();
            c.setConnectTimeout(700);
            c.setReadTimeout(1500);
            if (c.getResponseCode() != 200) return null;
            JSONObject data = new JSONObject(readAll(c.getInputStream()));
            if (!"GuionStudio".equals(data.optString("app"))) return null;
            JSObject h = new JSObject();
            h.put("ip", host);
            h.put("name", data.optString("name", host));
            h.put("id", data.optString("id", host));
            if (data.has("author")) h.put("author", data.optString("author", ""));
            return h;
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    // ── Peticiones al PC ──

    private static HttpURLConnection open(String method, String url, JSObject headers, int readTimeout) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setRequestMethod(method);
        c.setConnectTimeout(5000);
        c.setReadTimeout(readTimeout);
        if (headers != null) {
            Iterator<String> keys = headers.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                c.setRequestProperty(k, headers.getString(k));
            }
        }
        return c;
    }

    private static JSObject reply(HttpURLConnection c) throws IOException {
        int status = c.getResponseCode();
        InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
        JSObject r = new JSObject();
        r.put("status", status);
        r.put("body", in == null ? "" : readAll(in));
        return r;
    }

    @PluginMethod
    public void request(PluginCall call) {
        background(call, () -> {
            HttpURLConnection c = open(call.getString("method", "GET"), call.getString("url"), call.getObject("headers"), 120000);
            try {
                String body = call.getString("body");
                if (body != null) {
                    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                    c.setDoOutput(true);
                    c.setFixedLengthStreamingMode(bytes.length);
                    try (OutputStream out = c.getOutputStream()) {
                        out.write(bytes);
                    }
                }
                call.resolve(reply(c));
            } finally {
                c.disconnect();
            }
        });
    }

    @PluginMethod
    public void download(PluginCall call) {
        background(call, () -> {
            File target = new File(call.getString("path"));
            HttpURLConnection c = open("GET", call.getString("url"), call.getObject("headers"), 60000);
            try {
                int status = c.getResponseCode();
                if (status != 200) {
                    call.resolve(reply(c));
                    return;
                }
                File parent = target.getParentFile();
                if (parent != null && !parent.isDirectory() && !parent.mkdirs()) throw new IOException("No se pudo crear " + parent);
                File temporary = new File(parent, "." + target.getName() + ".gs-lan");
                long size = c.getContentLengthLong();
                String id = call.getString("id", target.getName());
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(temporary)) {
                    copyReporting(in, out, id, size);
                }
                // Se conserva la fecha de modificación del original (la total decide por ella)
                String mtime = c.getHeaderField("X-GS-Mtime");
                if (mtime != null) {
                    try {
                        temporary.setLastModified(Long.parseLong(mtime.trim()));
                    } catch (NumberFormatException ignored) {
                    }
                }
                if (target.exists() && !target.delete()) throw new IOException("No se pudo sustituir " + target.getName());
                if (!temporary.renameTo(target)) throw new IOException("No se pudo guardar " + target.getName());
                JSObject r = new JSObject();
                r.put("status", 200);
                r.put("body", "");
                call.resolve(r);
            } finally {
                c.disconnect();
            }
        });
    }

    @PluginMethod
    public void upload(PluginCall call) {
        background(call, () -> {
            File source = new File(call.getString("path"));
            HttpURLConnection c = open("PUT", call.getString("url"), call.getObject("headers"), 120000);
            try {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/octet-stream");
                c.setRequestProperty("X-GS-Mtime", String.valueOf(source.lastModified()));
                c.setFixedLengthStreamingMode(source.length());
                String id = call.getString("id", source.getName());
                try (InputStream in = new FileInputStream(source); OutputStream out = c.getOutputStream()) {
                    copyReporting(in, out, id, source.length());
                }
                call.resolve(reply(c));
            } finally {
                c.disconnect();
            }
        });
    }

    // ── Contenido de la Carpeta madre del móvil ──

    @PluginMethod
    public void manifest(PluginCall call) {
        background(call, () -> {
            File root = new File(call.getString("path")).getCanonicalFile();
            JSArray files = new JSArray();
            JSArray dirs = new JSArray();
            walk(root, root, files, dirs);
            JSObject r = new JSObject();
            r.put("files", files);
            r.put("dirs", dirs);
            call.resolve(r);
        });
    }

    private static void walk(File root, File folder, JSArray files, JSArray dirs) throws Exception {
        File[] children = folder.listFiles();
        if (children == null) return;
        Arrays.sort(children);
        String base = root.getPath() + "/";
        for (File child : children) {
            if (child.getName().startsWith(".")) continue;
            File real = child.getCanonicalFile();
            if (!real.getPath().equals(child.getAbsolutePath())) continue; // enlace simbólico
            String rel = real.getPath().substring(base.length());
            if (child.isDirectory()) {
                dirs.put(rel);
                walk(root, child, files, dirs);
            } else if (child.isFile()) {
                JSObject f = new JSObject();
                f.put("path", rel);
                f.put("size", child.length());
                f.put("sha1", sha1(child));
                f.put("mtime", child.lastModified());
                files.put(f);
            }
        }
    }

    private static String sha1(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-1");
        byte[] buffer = new byte[1 << 16];
        try (InputStream in = new FileInputStream(file)) {
            int n;
            while ((n = in.read(buffer)) > 0) digest.update(buffer, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format("%02x", b));
        return hex.toString();
    }

    @PluginMethod
    public void deviceName(PluginCall call) {
        String name = null;
        try {
            name = Settings.Global.getString(getContext().getContentResolver(), "device_name");
        } catch (Exception ignored) {
            // sin nombre configurado
        }
        if (name == null || name.isEmpty()) name = Build.MANUFACTURER + " " + Build.MODEL;
        JSObject r = new JSObject();
        r.put("name", name);
        call.resolve(r);
    }

    // ── Dónde vive la Carpeta madre ──
    // Como en el PC: Documentos/GuionStudio/<proyecto>/Carpeta madre, visible desde el
    // gestor de archivos y a salvo si se desinstala la app. Hace falta el permiso de
    // acceso a archivos; sin él la app sigue usando su carpeta privada.

    private boolean storageGranted() {
        if (Build.VERSION.SDK_INT >= 30) return Environment.isExternalStorageManager();
        return getContext().checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
    }

    private File documentsRoot() {
        return new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS), "GuionStudio");
    }

    private File privateRoot() {
        return new File(getContext().getExternalFilesDir(null), "GuionStudio");
    }

    @PluginMethod
    public void storageStatus(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", storageGranted());
        r.put("documents", documentsRoot().getAbsolutePath());
        r.put("private", privateRoot().getAbsolutePath());
        r.put("sdk", Build.VERSION.SDK_INT);
        call.resolve(r);
    }

    /** Abre los ajustes de «Acceso a todos los archivos» de esta app (Android 11+) */
    @PluginMethod
    public void requestStorage(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                Intent intent = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                        Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    getContext().startActivity(intent);
                } catch (Exception e) {
                    Intent all = new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION);
                    all.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(all);
                }
            } else if (getActivity() != null) {
                getActivity().requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 4711);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudieron abrir los ajustes de permisos: " + e.getMessage());
        }
    }

    /** Lleva a Documentos/GuionStudio lo que ya hubiera en la carpeta privada (sin pisar nada) */
    @PluginMethod
    public void migrateStorage(PluginCall call) {
        background(call, () -> {
            File from = privateRoot();
            File to = documentsRoot();
            int[] moved = {0};
            if (from.isDirectory()) copyTree(from, to, moved);
            JSObject r = new JSObject();
            r.put("moved", moved[0]);
            call.resolve(r);
        });
    }

    private static void copyTree(File from, File to, int[] moved) throws IOException {
        if (!to.isDirectory() && !to.mkdirs()) throw new IOException("No se pudo crear " + to);
        File[] children = from.listFiles();
        if (children == null) return;
        for (File child : children) {
            File target = new File(to, child.getName());
            if (child.isDirectory()) {
                copyTree(child, target, moved);
            } else if (!target.exists()) {
                try (InputStream in = new FileInputStream(child); OutputStream out = new FileOutputStream(target)) {
                    copy(in, out);
                }
                target.setLastModified(child.lastModified());
                moved[0]++;
            }
        }
    }

    // ── Utilidades ──

    /**
     * Copia avisando a la interfaz de los bytes que ya han pasado por la red, para que
     * la animación siga la transferencia real. Como mucho un aviso cada 60 ms.
     */
    private void copyReporting(InputStream in, OutputStream out, String id, long total) throws IOException {
        byte[] buffer = new byte[1 << 16];
        long done = 0;
        long last = 0;
        int n;
        progress(id, 0, total);
        while ((n = in.read(buffer)) > 0) {
            out.write(buffer, 0, n);
            done += n;
            long now = System.currentTimeMillis();
            if (now - last >= 60) {
                last = now;
                progress(id, done, total);
            }
        }
        out.flush();
        progress(id, done, total < 0 ? done : total);
    }

    private void progress(String id, long bytes, long total) {
        JSObject p = new JSObject();
        p.put("id", id);
        p.put("bytes", bytes);
        p.put("total", total);
        notifyListeners("progress", p);
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[1 << 16];
        int n;
        while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
    }

    private static String readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        copy(in, out);
        in.close();
        return out.toString("UTF-8");
    }

    // ── Miniaturas de Medias ──
    // La cuadrícula de Medias pide una imagen pequeña (lado mayor = size) en vez de la foto
    // original, que decodificada puede ocupar decenas de MB. Se guarda en la caché de la app
    // con clave ruta + fecha + tamaño; como mucho dos se generan a la vez.

    private final ExecutorService thumbs = Executors.newFixedThreadPool(2);
    private static final int THUMB_MAX_FILES = 800;

    @PluginMethod
    public void thumbnail(PluginCall call) {
        final String path = call.getString("path");
        final int size = Math.max(64, Math.min(512, call.getInt("size", 256)));
        thumbs.execute(() -> {
            try {
                File source = new File(path == null ? "" : path);
                if (!source.isFile()) {
                    call.reject("El archivo ya no existe");
                    return;
                }
                String key = sha1Text(source.getAbsolutePath() + "|" + source.lastModified() + "|" + source.length() + "|" + size);
                File dir = new File(getContext().getCacheDir(), "thumbs");
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Sin caché de miniaturas");
                File out = new File(dir, key + ".jpg");
                if (!out.isFile()) {
                    Bitmap bitmap = isVideo(source.getName()) ? videoThumbnail(source, size) : imageThumbnail(source, size);
                    if (bitmap == null) {
                        call.reject("Sin miniatura");
                        return;
                    }
                    File temporary = new File(dir, "." + key + ".tmp");
                    try (OutputStream o = new FileOutputStream(temporary)) {
                        bitmap.compress(Bitmap.CompressFormat.JPEG, 82, o);
                    } finally {
                        bitmap.recycle();
                    }
                    if (!temporary.renameTo(out)) throw new IOException("No se pudo guardar la miniatura");
                    pruneThumbnails(dir);
                }
                JSObject r = new JSObject();
                r.put("path", out.getAbsolutePath());
                call.resolve(r);
            } catch (Throwable e) { // OutOfMemoryError incluido: mejor sin miniatura que cerrar la app
                call.reject(e.getMessage() != null ? e.getMessage() : e.toString());
            }
        });
    }

    private static boolean isVideo(String name) {
        String n = name.toLowerCase();
        return n.endsWith(".mp4") || n.endsWith(".m4v") || n.endsWith(".webm") || n.endsWith(".mov")
                || n.endsWith(".mkv") || n.endsWith(".ogv") || n.endsWith(".avi");
    }

    /** Decodifica la foto ya reducida (inSampleSize) y la gira según su EXIF */
    private static Bitmap imageThumbnail(File source, int size) throws IOException {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(source.getAbsolutePath(), bounds);
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;
        int sample = 1;
        while (bounds.outWidth / (sample * 2) >= size && bounds.outHeight / (sample * 2) >= size) sample *= 2;
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inSampleSize = sample;
        Bitmap decoded = BitmapFactory.decodeFile(source.getAbsolutePath(), options);
        if (decoded == null) return null;
        float scale = Math.min(1f, (float) size / Math.max(decoded.getWidth(), decoded.getHeight()));
        Matrix matrix = new Matrix();
        matrix.postScale(scale, scale);
        int rotation = 0;
        try {
            int o = new ExifInterface(source.getAbsolutePath()).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            rotation = o == ExifInterface.ORIENTATION_ROTATE_90 ? 90 : o == ExifInterface.ORIENTATION_ROTATE_180 ? 180 : o == ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0;
        } catch (Exception ignored) {
            // sin EXIF (PNG, GIF…)
        }
        if (rotation != 0) matrix.postRotate(rotation);
        Bitmap result = Bitmap.createBitmap(decoded, 0, 0, decoded.getWidth(), decoded.getHeight(), matrix, true);
        if (result != decoded) decoded.recycle();
        return result;
    }

    private static Bitmap videoThumbnail(File source, int size) throws IOException {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return ThumbnailUtils.createVideoThumbnail(source, new Size(size, size), null);
        }
        MediaMetadataRetriever retriever = new MediaMetadataRetriever();
        try {
            retriever.setDataSource(source.getAbsolutePath());
            Bitmap frame = retriever.getFrameAtTime(500000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
            if (frame == null) return null;
            float scale = Math.min(1f, (float) size / Math.max(frame.getWidth(), frame.getHeight()));
            Bitmap small = Bitmap.createScaledBitmap(frame, Math.max(1, Math.round(frame.getWidth() * scale)),
                    Math.max(1, Math.round(frame.getHeight() * scale)), true);
            if (small != frame) frame.recycle();
            return small;
        } finally {
            try {
                retriever.release();
            } catch (Exception ignored) {
                // nada que liberar
            }
        }
    }

    private static void pruneThumbnails(File dir) {
        File[] files = dir.listFiles((d, n) -> n.endsWith(".jpg"));
        if (files == null || files.length <= THUMB_MAX_FILES) return;
        Arrays.sort(files, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
        for (int i = 0; i < files.length - THUMB_MAX_FILES; i++) files[i].delete();
    }

    private static String sha1Text(String text) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-1");
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest(text.getBytes(StandardCharsets.UTF_8))) hex.append(String.format("%02x", b));
        return hex.toString();
    }

    /**
     * «Actualizar programa»: descarga el APK de la última versión (avisos «updateProgress»)
     * y abre el instalador de Android, donde basta con pulsar «Instalar».
     */
    @PluginMethod
    public void installUpdate(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Falta la dirección de la descarga");
            return;
        }
        background(call, () -> {
            File dir = new File(getContext().getCacheDir(), "actualizacion");
            if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("No se pudo preparar la descarga");
            File apk = new File(dir, "GuionStudio.apk");
            HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setInstanceFollowRedirects(true);
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(60000);
            conn.setRequestProperty("User-Agent", "GuionStudio-actualizador");
            int code = conn.getResponseCode();
            if (code / 100 != 2) throw new IOException("La descarga falló (" + code + ")");
            long total = conn.getContentLengthLong(), done = 0, lastSent = 0;
            try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    done += n;
                    if (done - lastSent > 256 * 1024 || done == total) {
                        lastSent = done;
                        JSObject p = new JSObject();
                        p.put("bytes", done);
                        p.put("total", total);
                        notifyListeners("updateProgress", p);
                    }
                }
            } finally {
                conn.disconnect();
            }
            if (total > 0 && apk.length() != total) throw new IOException("La descarga llegó incompleta; vuelve a intentarlo");
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            Intent install = new Intent(Intent.ACTION_VIEW);
            install.setDataAndType(uri, "application/vnd.android.package-archive");
            install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(install);
            call.resolve();
        });
    }
}
