package br.local.euanoto.gastos;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.OutputStream;

public class MainActivity extends Activity {
    private static final int REQ_CHOOSE = 11, REQ_SAVE = 12;
    private WebView web;
    private static java.lang.ref.WeakReference<MainActivity> live;

    /** Avisa a tela, na hora, que chegou uma notificação nova (sem esperar a próxima checagem). */
    static void ping() {
        final MainActivity a = live == null ? null : live.get();
        if (a == null) return;
        a.runOnUiThread(new Runnable() {
            public void run() {
                if (a.web != null) a.web.evaluateJavascript("window.gastosRefresh&&gastosRefresh()", null);
            }
        });
    }
    private ValueCallback<Uri[]> chooser;
    private byte[] pendingBytes;
    private String pendingRequest;
    private WebView printer; // mantém a referência enquanto o diálogo de impressão abre

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);

        web = new WebView(this);
        live = new java.lang.ref.WeakReference<MainActivity>(this);
        setContentView(web);
        // Começa no tema salvo (padrão: escuro), antes da tela carregar, para não piscar branco.
        applyTheme(getSharedPreferences("gastos_ui", MODE_PRIVATE).getBoolean("dark", true), false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.addJavascriptInterface(new Bridge.Notif(this), "AndroidNotif");
        web.addJavascriptInterface(new Bridge.Backup(this), "AndroidBackup");
        web.addJavascriptInterface(new Bridge.Plus(this), "AndroidPlus");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, android.webkit.WebResourceRequest r) {
                // Só a própria tela do app; qualquer link externo é bloqueado.
                return !"file".equals(r.getUrl().getScheme());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                try {
                    startActivityForResult(p.createIntent(), REQ_CHOOSE);
                } catch (Exception e) {
                    chooser = null;
                    return false;
                }
                return true;
            }
        });
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Cores da barra de status e de navegação e do fundo da WebView, conforme o tema. */
    public void applyTheme(boolean dark, boolean save) {
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor(dark ? "#0a0b10" : "#f97316"));
        w.setNavigationBarColor(Color.parseColor(dark ? "#050609" : "#f4f7fb"));
        int flags = w.getDecorView().getSystemUiVisibility();
        if (dark) flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        else flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        w.getDecorView().setSystemUiVisibility(flags);
        if (web != null) web.setBackgroundColor(Color.parseColor(dark ? "#050609" : "#f8fafc"));
        if (save) getSharedPreferences("gastos_ui", MODE_PRIVATE).edit().putBoolean("dark", dark).apply();
    }

    @Override
    protected void onResume() {
        super.onResume();
        try {
            String en = android.provider.Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
            if (en != null && en.contains(getPackageName()) && android.os.Build.VERSION.SDK_INT >= 24)
                android.service.notification.NotificationListenerService.requestRebind(new android.content.ComponentName(this, NotifService.class));
        } catch (Throwable ignored) {
        }
        NotifService sv = NotifService.instance;
        if (sv != null) sv.scan();
        if (web != null) web.evaluateJavascript("window.gastosRefresh&&gastosRefresh()", null);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
                "(function(){var d=document.querySelectorAll('dialog[open]');if(d.length){d[d.length-1].close();return 1}return 0})()",
                new ValueCallback<String>() {
                    public void onReceiveValue(String v) {
                        if (!"1".equals(v)) MainActivity.super.onBackPressed();
                    }
                });
    }

    /** Envia o resultado de uma chamada nativa de volta para a tela. */
    public void reply(final String request, JSONObject result) {
        final String js = "window.nativeResult&&nativeResult(" + JSONObject.quote(request) + "," + result.toString() + ")";
        runOnUiThread(new Runnable() {
            public void run() {
                web.evaluateJavascript(js, null);
            }
        });
    }

    private void fail(String request, String msg) {
        if (request == null) return;
        try {
            reply(request, new JSONObject().put("ok", false).put("message", msg));
        } catch (Exception ignored) {
        }
    }

    /** Abre o seletor "Salvar como" do Android e grava o arquivo. */
    public void saveFile(final String name, final String mime, final byte[] bytes, final String request) {
        runOnUiThread(new Runnable() {
            public void run() {
                pendingBytes = bytes;
                pendingRequest = request;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(mime);
                i.putExtra(Intent.EXTRA_TITLE, name);
                try {
                    startActivityForResult(i, REQ_SAVE);
                } catch (Exception e) {
                    pendingBytes = null;
                    fail(request, "Não foi possível abrir o seletor de arquivos.");
                }
            }
        });
    }

    /** Relatório em PDF: abre a impressão do Android, onde se escolhe "Salvar como PDF". */
    public void printHtml(final String html, final String request) {
        runOnUiThread(new Runnable() {
            public void run() {
                printer = new WebView(MainActivity.this);
                printer.getSettings().setJavaScriptEnabled(false);
                printer.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView v, String url) {
                        PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                        PrintAttributes at = new PrintAttributes.Builder()
                                .setMediaSize(PrintAttributes.MediaSize.ISO_A4.asLandscape()).build();
                        pm.print("Eu Anoto Gastos", v.createPrintDocumentAdapter("Eu-Anoto-relatorio"), at);
                        try {
                            reply(request, new JSONObject().put("ok", true));
                        } catch (Exception ignored) {
                        }
                    }
                });
                printer.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
            }
        });
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_CHOOSE && chooser != null) {
            chooser.onReceiveValue(res == RESULT_OK && data != null
                    ? WebChromeClient.FileChooserParams.parseResult(res, data) : null);
            chooser = null;
        } else if (req == REQ_SAVE) {
            byte[] bytes = pendingBytes;
            String request = pendingRequest;
            pendingBytes = null;
            pendingRequest = null;
            if (res != RESULT_OK || data == null || data.getData() == null || bytes == null) {
                fail(request, "Cancelado.");
                return;
            }
            try {
                OutputStream o = getContentResolver().openOutputStream(data.getData(), "wt");
                o.write(bytes);
                o.close();
                Toast.makeText(this, "Arquivo salvo.", Toast.LENGTH_SHORT).show();
                if (request != null) reply(request, new JSONObject().put("ok", true));
            } catch (Exception e) {
                fail(request, "Não foi possível gravar o arquivo.");
            }
        }
    }
}
