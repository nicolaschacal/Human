package com.nicolaschacal.humaia;

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.util.Locale;

// Pantalla completa (borde a borde) en todas las versiones de Android: el juego se dibuja detrás de la barra de
// estado y de la de navegación, sin franjas negras. La medida de esas barras se le pasa al CSS como
// --sist-arr / --sist-aba (en px), que estilos.css usa para los márgenes seguros.
// Ojo: al cerrarse el splash, la librería de splash vuelve a aplicar las barras del tema; por eso el tema
// (styles.xml) también las deja transparentes y el juego vuelve a pedir pantalla completa (plugin Pantalla).
public class MainActivity extends BridgeActivity {
    private String insetsJs = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PantallaPlugin.class);
        // Primero el tema del juego (BridgeActivity pone AppTheme.NoActionBar dentro de super.onCreate).
        // Tocar la ventana antes congela el tema del splash y aparece una barra de título: por eso va después.
        super.onCreate(savedInstanceState);
        pantallaCompleta();

        WebView webView = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(webView, (v, windowInsets) -> {
            Insets s = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            float d = getResources().getDisplayMetrics().density;
            insetsJs = String.format(Locale.US,
                "(function(){var r=document.documentElement.style;" +
                "r.setProperty('--sist-arr','%.1fpx');r.setProperty('--sist-aba','%.1fpx');" +
                "r.setProperty('--sist-izq','%.1fpx');r.setProperty('--sist-der','%.1fpx');})()",
                s.top / d, s.bottom / d, s.left / d, s.right / d);
            aplicar(webView);
            return windowInsets;
        });
        // Al cargar (o recargar) la página se vuelven a pasar las medidas
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView w) { aplicar(w); }
        });
        ViewCompat.requestApplyInsets(webView);
    }

    @Override
    public void onResume() {
        super.onResume();
        pantallaCompleta();
    }

    // Barras transparentes con íconos oscuros (el juego es claro) y contenido detrás de ellas.
    public void pantallaCompleta() {
        EdgeToEdge.enable(this,
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT));
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (getBridge() != null && getBridge().getWebView() != null) ViewCompat.requestApplyInsets(getBridge().getWebView());
    }

    private void aplicar(WebView w) {
        if (insetsJs != null) w.post(() -> w.evaluateJavascript(insetsJs, null));
    }
}
