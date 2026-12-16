package re.shakies.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import org.json.JSONArray;

/** Shakies : l'app web dans une WebView, avec un pont natif (partage, presse-papiers, lecture des liens de recette). */
public class MainActivity extends Activity {
    // Version en ligne (mise à jour sans réinstaller l'APK) ; la copie embarquée sert de secours hors-ligne
    private static final String REMOTE = "https://exciid.github.io/shakies/index.html";
    private static final String LOCAL = "file:///android_asset/www/index.html";
    // Seules ces pages, en page principale, peuvent utiliser le pont natif
    private static final String REMOTE_DIR = "https://exciid.github.io/shakies/";
    private static final String LOCAL_DIR = "file:///android_asset/www/";
    // Sites que fetchUrl a le droit de lire (import d'une recette depuis une vidéo)
    private static final String[] FETCH_HOSTS = {"tiktok.com", "youtube.com", "youtu.be", "instagram.com", "facebook.com", "fb.watch"};

    private boolean usingLocal = false;
    private WebView web;
    private volatile String mainUrl = "";
    private volatile String token = "";
    private static final int FILE_REQ = 41;
    private ValueCallback<Uri[]> fileCb;

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == FILE_REQ && fileCb != null) {
            fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            fileCb = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applySystemBars();

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage : favoris, recettes perso, courses
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);            // nécessaire pour file:///android_asset
        s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        // Le pont est injecté dans toutes les frames (iframes vidéo comprises) : il n'expose qu'une méthode,
        // qui exige un jeton donné à la seule page principale (voir giveToken).
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebChromeClient(new WebChromeClient() {
            // <input type="file"> (photo d'un plat, restaurer une sauvegarde) : sans ceci, rien ne s'ouvre dans l'APK
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try { startActivityForResult(params.createIntent(), FILE_REQ); }
                catch (ActivityNotFoundException e) { fileCb = null; cb.onReceiveValue(null); return false; }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                String u = req.getUrl().toString();
                if (u.startsWith(LOCAL_DIR) || u.startsWith(REMOTE_DIR)) return false;
                openExternal(req.getUrl());      // liens externes : navigateur / appli dédiée
                return true;
            }
            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, android.webkit.WebResourceError err) {
                // pas de réseau et rien en cache : on bascule sur la version embarquée
                if (req.isForMainFrame() && !usingLocal) { usingLocal = true; view.loadUrl(LOCAL); }
            }
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                mainUrl = url == null ? "" : url;
                token = newToken();             // nouveau jeton à chaque page
            }
            @Override
            public void onPageCommitVisible(WebView view, String url) { giveToken(); }
            @Override
            public void onPageFinished(WebView view, String url) { giveToken(); deliverShared(); }
        });
        setContentView(web);
        pendingShared = sharedText(getIntent());
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(REMOTE);
    }

    /* ---- Jeton du pont : evaluateJavascript ne s'exécute que dans la page principale, jamais dans les iframes ---- */
    private static String newToken() {
        byte[] b = new byte[24];
        new SecureRandom().nextBytes(b);
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    private boolean trustedPage() {
        String u = mainUrl;
        return u.startsWith(REMOTE_DIR) || u.startsWith(LOCAL_DIR);
    }

    private void giveToken() {
        if (!trustedPage()) return;
        web.evaluateJavascript("window.__nativeInit && window.__nativeInit('" + token + "')", null);
    }

    /* ---- Barres système aux couleurs de l'app, en clair comme en sombre ---- */
    private void applySystemBars() {
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        int bg = night ? 0xFF0F0E0C : 0xFFF2F0EA;
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        getWindow().getDecorView().setSystemUiVisibility(night ? 0
                : (View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR));
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        applySystemBars();
    }

    /* ---- Partager une vidéo (TikTok, Instagram, YouTube…) vers Shakies : on ouvre l'import ---- */
    private String pendingShared = null;
    private boolean pageReady = false;

    private static String sharedText(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return null;
        String t = i.getStringExtra(Intent.EXTRA_TEXT);
        return (t == null || t.trim().isEmpty()) ? null : t;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String t = sharedText(intent);
        if (t != null) { pendingShared = t; if (pageReady) deliverShared(); }
    }

    private void deliverShared() {
        pageReady = true;
        if (pendingShared == null || !trustedPage()) return;
        final String js = "window.onSharedText && window.onSharedText(" + org.json.JSONObject.quote(pendingShared) + ")";
        pendingShared = null;
        web.postDelayed(new Runnable() { @Override public void run() { web.evaluateJavascript(js, null); } }, 600);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.appBack ? window.appBack() : false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) finish(); }
        });
    }

    private static boolean webOrMessage(Uri u) {
        String sc = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
        return sc.equals("https") || sc.equals("http") || sc.equals("mailto") || sc.equals("sms");
    }

    private void openExternal(Uri u) {
        if (!webOrMessage(u)) return;          // pas d'intent:, file:, content:…
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, u);
            if ("mailto".equals(u.getScheme()) || "sms".equals(u.getScheme())) i = new Intent(Intent.ACTION_SENDTO, u);
            startActivity(i);
        } catch (ActivityNotFoundException ignored) { }
    }

    private Intent textIntent(String text) {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_SUBJECT, "Courses Shakies");
        i.putExtra(Intent.EXTRA_TEXT, text);
        return i;
    }

    private static boolean fetchAllowed(java.net.URL u) {
        if (!"https".equals(u.getProtocol())) return false;
        String h = u.getHost() == null ? "" : u.getHost().toLowerCase();
        for (String ok : FETCH_HOSTS) if (h.equals(ok) || h.endsWith("." + ok)) return true;
        return false;
    }

    /** Méthodes appelées depuis le JavaScript (js/native.js) via window.Android.call(jeton, méthode, argsJSON). */
    private class Bridge {
        @JavascriptInterface
        public String call(String tok, String method, String argsJson) {
            // jeton de la page principale exigé : une iframe (vidéo tierce) ne l'a pas
            if (tok == null || token.isEmpty() || !token.equals(tok) || !trustedPage() || method == null) return "";
            JSONArray a;
            try { a = new JSONArray(argsJson == null ? "[]" : argsJson); } catch (Exception e) { return ""; }
            switch (method) {
                case "share": share(a.optString(0, "")); return "";
                case "shareTo": shareTo(a.optString(0, ""), a.optString(1, "")); return "";
                case "copy": copy(a.optString(0, "")); return "";
                case "openUrl": openUrl(a.optString(0, "")); return "";
                case "saveText": return saveText(a.optString(0, "courses.txt"), a.optString(1, ""));
                case "readClipboard": return readClipboard();
                case "fetchUrl": fetchUrl(a.optString(0, ""), a.optString(1, "")); return "";
                default: return "";
            }
        }

        private void share(final String text) {
            runOnUiThread(new Runnable() { @Override public void run() {
                startActivity(Intent.createChooser(textIntent(text), "Partager la liste"));
            }});
        }

        private void shareTo(final String pkg, final String text) {
            if (!"com.facebook.orca".equals(pkg) && !"com.whatsapp".equals(pkg)) { share(text); return; }
            runOnUiThread(new Runnable() { @Override public void run() {
                Intent i = textIntent(text);
                i.setPackage(pkg);
                try { startActivity(i); }
                catch (ActivityNotFoundException e) {   // appli pas installée : choix libre
                    startActivity(Intent.createChooser(textIntent(text), "Partager la liste"));
                }
            }});
        }

        /** Lit une page TikTok / YouTube / Instagram / Facebook (description d'une vidéo), puis appelle window[cb](html). */
        private void fetchUrl(final String url, final String cb) {
            // rappel limité aux fonctions créées par nativeFetch (js/views/editor.js) : jamais eval ou une autre fonction
            if (url == null || !url.matches("^https://[^\\s]+$") || cb == null || !cb.matches("^__nf[0-9]{1,20}$")) return;
            new Thread(new Runnable() { @Override public void run() {
                String html = "";
                try {
                    java.net.URL u = new java.net.URL(url);
                    java.net.HttpURLConnection c = null;
                    for (int hop = 0; hop < 5; hop++) {          // suit les redirections (vm.tiktok.com, youtu.be…)
                        if (!fetchAllowed(u)) { u = null; break; }
                        c = (java.net.HttpURLConnection) u.openConnection();
                        c.setInstanceFollowRedirects(false);
                        c.setConnectTimeout(12000); c.setReadTimeout(15000);
                        c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36");
                        c.setRequestProperty("Accept-Language", "fr-FR,fr;q=0.9,en;q=0.8");
                        int code = c.getResponseCode();
                        if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) {
                            u = new java.net.URL(u, c.getHeaderField("Location")); c.disconnect(); c = null; continue;
                        }
                        break;
                    }
                    if (u != null && c != null) {
                        java.io.InputStream in = c.getInputStream();
                        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                        byte[] buf = new byte[16384]; int n, total = 0;
                        while ((n = in.read(buf)) > 0 && total < 4000000) { bo.write(buf, 0, n); total += n; }
                        in.close(); html = new String(bo.toByteArray(), StandardCharsets.UTF_8);
                    }
                } catch (Exception e) { html = ""; }
                final String js = "window." + cb + " && window." + cb + "(" + org.json.JSONObject.quote(html) + ")";
                runOnUiThread(new Runnable() { @Override public void run() { if (trustedPage()) web.evaluateJavascript(js, null); } });
            }}).start();
        }

        private void openUrl(final String url) {
            runOnUiThread(new Runnable() { @Override public void run() { openExternal(Uri.parse(url)); }});
        }

        private void copy(String text) {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("Courses Shakies", text));
        }

        /* Lire le presse-papiers (import : « Coller la description copiée ? »).
           Lu sur le thread UI (Android 10+ : seulement quand l'app a le focus) ; "" si vide ou refusé. */
        private String readClipboard() {
            java.util.concurrent.FutureTask<String> task = new java.util.concurrent.FutureTask<>(new java.util.concurrent.Callable<String>() {
                @Override public String call() {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm == null || !cm.hasPrimaryClip()) return "";
                    ClipData clip = cm.getPrimaryClip();
                    if (clip == null || clip.getItemCount() == 0) return "";
                    CharSequence t = clip.getItemAt(0).coerceToText(MainActivity.this);
                    return t == null ? "" : t.toString();
                }
            });
            runOnUiThread(task);
            try { return task.get(2, java.util.concurrent.TimeUnit.SECONDS); }
            catch (Exception e) { return ""; }
        }

        private String saveText(String name, String text) {
            name = name.replaceAll("[^A-Za-z0-9._-]", "_");
            if (name.isEmpty()) name = "courses.txt";
            byte[] data = text.getBytes(StandardCharsets.UTF_8);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    v.put(MediaStore.Downloads.MIME_TYPE, "text/plain");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) { os.write(data); }
                    return name + " enregistré dans Téléchargements.";
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    File f = new File(dir, name);
                    try (FileOutputStream os = new FileOutputStream(f)) { os.write(data); }
                    return "Enregistré : " + f.getAbsolutePath();
                }
            } catch (Exception e) {
                return "Enregistrement impossible : utilise « Partager » ou « Copier ».";
            }
        }
    }
}
