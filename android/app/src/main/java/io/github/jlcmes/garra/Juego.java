package io.github.jlcmes.garra;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.Locale;
import java.util.Map;

/** Enseña el juego web, que va guardado dentro de la app, a pantalla completa y sin conexión. */
public class Juego extends Activity {
    // Dominio reservado por Android para contenido local: nunca sale a internet
    private static final String ORIGEN = "https://appassets.androidplatform.net/";
    private static final Map<String, String> TIPOS = Map.of(
            "html", "text/html", "js", "text/javascript", "json", "application/json", "webmanifest", "application/manifest+json",
            "png", "image/png", "woff2", "font/woff2");

    private WebView web;
    private TextToSpeech voz;
    private volatile boolean hayVoz;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        voz = new TextToSpeech(getApplicationContext(), r -> {
            if (r != TextToSpeech.SUCCESS || voz == null) return;
            hayVoz = voz.setLanguage(new Locale("es", "ES")) >= TextToSpeech.LANG_AVAILABLE;
            voz.setPitch(1.2f);
            voz.setSpeechRate(.95f);
        });
        crearWeb();
    }

    private void crearWeb() {
        FrameLayout marco = new FrameLayout(this);
        marco.setBackgroundColor(getColor(R.color.sol));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.sol));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setOnLongClickListener(v -> true);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Puente(), "Garra");
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                android.util.Log.i("Garra", m.messageLevel() + " " + m.message() + " " + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return abrir(r.getUrl().toString());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true; // el juego no lleva a ningún otro sitio
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // Si Android cierra el visor por falta de memoria, se vuelve a abrir el juego
                ((FrameLayout) v.getParent()).removeView(v);
                v.destroy();
                crearWeb();
                return true;
            }
        });
        marco.addView(web);
        marco.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT >= 28 && i.getDisplayCutout() != null) {
                v.setPadding(i.getDisplayCutout().getSafeInsetLeft(), i.getDisplayCutout().getSafeInsetTop(),
                        i.getDisplayCutout().getSafeInsetRight(), i.getDisplayCutout().getSafeInsetBottom());
            } else {
                v.setPadding(0, 0, 0, 0);
            }
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : i.consumeSystemWindowInsets();
        });
        setContentView(marco);
        pantallaCompleta();
        web.loadUrl(ORIGEN + "index.html");
    }

    private WebResourceResponse abrir(String url) {
        String ruta = url.startsWith(ORIGEN) ? url.substring(ORIGEN.length()).replaceAll("[?#].*", "") : "";
        String tipo = TIPOS.get(ruta.substring(ruta.lastIndexOf('.') + 1));
        try {
            if (tipo != null) return new WebResourceResponse(tipo, "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), getAssets().open(ruta));
        } catch (IOException e) {
            android.util.Log.w("Garra", "No está: " + ruta);
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    /** Lo que el juego le pide al móvil: hablar. */
    private class Puente {
        @JavascriptInterface
        public void decir(String texto) {
            if (hayVoz) voz.speak(texto, TextToSpeech.QUEUE_FLUSH, null, "garra");
        }

        @JavascriptInterface
        public void callar() {
            if (hayVoz) voz.stop();
        }
    }

    private void pantallaCompleta() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean conFoco) {
        super.onWindowFocusChanged(conFoco);
        if (conFoco) pantallaCompleta();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.garraAtras&&garraAtras())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
        if (hayVoz) voz.stop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (voz != null) voz.shutdown();
        web.destroy();
        super.onDestroy();
    }
}
