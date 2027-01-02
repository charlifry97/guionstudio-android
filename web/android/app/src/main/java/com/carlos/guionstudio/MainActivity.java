package com.carlos.guionstudio;

import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin propio para la Sincronización LAN con el PC
        registerPlugin(GsLanPlugin.class);
        // Entrar con Google sin navegador (AuthorizationClient)
        registerPlugin(GsGooglePlugin.class);
        super.onCreate(savedInstanceState);

        // El texto de la página no sigue el «tamaño de fuente» del sistema: con la letra
        // del móvil agrandada, las barras y botones crecían hasta ocupar media pantalla.
        // GuionStudio ya tiene su propio zoom de la hoja (botón de la lupa)
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().getSettings().setTextZoom(100);
        }

        // «Atrás» (botón o gesto): primero cierra lo que esté abierto en la app
        // (menú, ventana o panel lateral, ver window.gsBack en src/lib/mobileDrawers.ts).
        // Si no hay nada que cerrar, la app pasa al fondo en vez de cerrarse.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = bridge != null ? bridge.getWebView() : null;
                if (web == null) {
                    moveTaskToBack(true);
                    return;
                }
                web.evaluateJavascript("(window.gsBack && window.gsBack()) ? 'si' : 'no'", value -> {
                    if (value == null || !value.contains("si")) moveTaskToBack(true);
                });
            }
        });

        // Las pestañas de los bordes (a media altura) abren los paneles arrastrando:
        // en esa franja el gesto «Atrás» del sistema no debe adelantarse
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && bridge != null && bridge.getWebView() != null) {
            View web = bridge.getWebView();
            web.addOnLayoutChangeListener((v, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) -> {
                float density = getResources().getDisplayMetrics().density;
                int width = right - left;
                int height = bottom - top;
                int band = Math.min(height, (int) (200 * density)); // máximo que permite Android por borde
                int edge = (int) (32 * density);
                int from = Math.max(0, height / 2 - band / 2);
                List<Rect> rects = new ArrayList<>();
                rects.add(new Rect(0, from, edge, from + band));
                rects.add(new Rect(width - edge, from, width, from + band));
                v.setSystemGestureExclusionRects(rects);
            });
        }
    }

    /**
     * Android avisa de que anda corto de memoria (o la app pasó al fondo): la página
     * suelta lo prescindible, como diccionarios inactivos y cachés (window.gsTrim en
     * src/lib/spellEngine.ts).
     */
    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        WebView web = bridge != null ? bridge.getWebView() : null;
        if (web == null) return;
        web.evaluateJavascript("window.gsTrim && window.gsTrim()", null);
    }
}
