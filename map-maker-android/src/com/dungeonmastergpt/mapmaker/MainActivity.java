package com.dungeonmastergpt.mapmaker;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final String HOST = "mapmaker.dungeonmastergpt.invalid";
    private static final String ENTRY = "https://" + HOST + "/app/index.html";
    private static final int OPEN = 41, SAVE = 42;
    private static final int MAX_EXPORT = 32 * 1024 * 1024;
    private static final byte[] PNG = {(byte) 137, 80, 78, 71, 13, 10, 26, 10};
    private WebView web;
    private ValueCallback<Uri[]> openResult;
    private byte[] pendingSave;
    private boolean saving;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        // Explicit file-picker grants are needed for the selected local JSON.
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSafeBrowsingEnabled(true);
        web.addJavascriptInterface(new ExportBridge(), "MapMakerAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !isEntry(request.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serve(request.getUrl());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (!ENTRY.equals(web.getUrl())) { callback.onReceiveValue(null); return true; }
                if (openResult != null) { callback.onReceiveValue(null); return true; }
                openResult = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivityForResult(intent, OPEN); }
                catch (Exception error) { openResult = null; callback.onReceiveValue(null); notice("Could not open the Android file picker."); }
                return true;
            }
        });
        web.loadUrl(ENTRY);
    }

    private static boolean assetOrigin(Uri url) {
        return url != null && "https".equals(url.getScheme()) && HOST.equals(url.getHost())
            && url.getUserInfo() == null && url.getPort() == -1;
    }
    private static boolean isEntry(Uri url) {
        return assetOrigin(url) && "/app/index.html".equals(url.getPath())
            && url.getQuery() == null && url.getFragment() == null;
    }
    private WebResourceResponse serve(Uri url) {
        if (!assetOrigin(url)) return denied();
        java.util.List<String> segments = url.getPathSegments();
        if (segments.size() < 2 || !"app".equals(segments.get(0))) return denied();
        for (String part : segments) {
            if (!part.matches("[a-zA-Z0-9._-]+") || ".".equals(part) || "..".equals(part)) return denied();
        }
        String name = android.text.TextUtils.join("/", segments.subList(1, segments.size()));
        String lower = name.toLowerCase(Locale.ROOT);
        String mime;
        if (lower.equals("index.html")) mime = "text/html";
        else if (lower.endsWith(".css")) mime = "text/css";
        else if (lower.endsWith(".js") || lower.endsWith(".mjs")) mime = "text/javascript";
        else if (lower.endsWith(".png")) mime = "image/png";
        else if (lower.endsWith(".svg")) mime = "image/svg+xml";
        else if (lower.endsWith(".webp")) mime = "image/webp";
        else if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) mime = "application/json";
        else return denied();
        try {
            InputStream in = getAssets().open("map-maker/" + name);
            Map<String,String> headers = new HashMap<>();
            headers.put("X-Content-Type-Options", "nosniff");
            headers.put("Content-Security-Policy", "default-src 'self'; script-src 'self'; "
                + "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; "
                + "frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'");
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "UTF-8", 200, "OK", headers, in);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }
    private static WebResourceResponse denied() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked",
            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private final class ExportBridge {
        @JavascriptInterface public void saveFile(String filename, String mime, String encoded) {
            if (filename == null || mime == null || encoded == null || encoded.length() > MAX_EXPORT * 4L / 3 + 4) {
                runOnUiThread(() -> notice("This export is too large for the Android file picker."));
                return;
            }
            final boolean png = "image/png".equals(mime), json = "application/json".equals(mime);
            if (!png && !json) return;
            String extension = png ? ".png" : ".json";
            String stem = filename.replaceFirst("(?i)\\.(png|json)$", "")
                .replaceAll("[^a-zA-Z0-9 _.-]", "_").trim().replaceFirst("^\\.+", "");
            if (stem.length() > 75) stem = stem.substring(0, 75);
            String target = (stem.isEmpty() ? "map" : stem) + extension;
            final byte[] bytes;
            try { bytes = Base64.decode(encoded, Base64.DEFAULT); }
            catch (IllegalArgumentException error) { runOnUiThread(() -> notice("Invalid export data.")); return; }
            if (bytes.length == 0 || bytes.length > MAX_EXPORT || (png && !pngHeader(bytes))) {
                runOnUiThread(() -> notice("The export was invalid or too large.")); return;
            }
            runOnUiThread(() -> {
                if (!ENTRY.equals(web.getUrl()) || isFinishing()) return;
                if (saving || pendingSave != null) { notice("Finish the current export first."); return; }
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime).putExtra(Intent.EXTRA_TITLE, target)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                pendingSave = bytes;
                try { startActivityForResult(intent, SAVE); }
                catch (Exception error) { pendingSave = null; notice("Could not open the Android save dialog."); }
            });
        }
    }
    private static boolean pngHeader(byte[] data) {
        if (data.length < PNG.length) return false;
        for (int i = 0; i < PNG.length; i++) if (data[i] != PNG[i]) return false;
        return true;
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == OPEN) {
            ValueCallback<Uri[]> callback = openResult;
            openResult = null;
            Uri uri = (result == RESULT_OK && data != null) ? data.getData() : null;
            if (uri == null && result == RESULT_OK && data != null) {
                ClipData clip = data.getClipData();
                if (clip != null && clip.getItemCount() == 1) uri = clip.getItemAt(0).getUri();
            }
            if (callback != null) callback.onReceiveValue(uri != null && "content".equals(uri.getScheme()) ? new Uri[]{uri} : null);
        } else if (request == SAVE) {
            byte[] bytes = pendingSave;
            pendingSave = null;
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            if (uri == null || !"content".equals(uri.getScheme())) return;
            if (bytes == null) { notice("The app restarted during export. Export the map again."); return; }
            saving = true;
            new Thread(() -> {
                String message = "File saved.";
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException("Destination was not writable");
                    out.write(bytes);
                } catch (Exception error) { message = "Could not save to the selected destination."; }
                final String status = message;
                runOnUiThread(() -> { saving = false; notice(status); });
            }, "map-export").start();
        }
    }
    private void notice(String text) { if (!isFinishing()) Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }
    @Override protected void onDestroy() {
        if (openResult != null) { openResult.onReceiveValue(null); openResult = null; }
        web.removeJavascriptInterface("MapMakerAndroid");
        web.stopLoading();
        web.destroy();
        super.onDestroy();
    }
}
