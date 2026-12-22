package io.github.isaalisaz.market24;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** يعرض ملفات التطبيق المضمّنة داخل WebView. لا يحمّل أي صفحة من الإنترنت. */
public class Main extends Activity {
  static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  static final String DIR = Environment.DIRECTORY_DOWNLOADS + "/24-market/";
  WebView web;
  PermissionRequest pending;
  ValueCallback<Uri[]> files;
  Uri opened;
  final ExecutorService io = Executors.newSingleThreadExecutor();

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
    web = new WebView(this);
    web.setBackgroundColor(0xff23266d);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.addJavascriptInterface(new Bridge(), "AndroidApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        String host = String.valueOf(u.getHost()), p = String.valueOf(u.getPath());
        if (host.equals("cdn.jsdelivr.net") && p.contains("@zxing")) return asset("zxing.js");
        if (host.equals("fonts.googleapis.com")) return asset("font.css");
        if (host.equals(HOST)) return asset(p.equals("/") ? "index.html" : p.substring(1));
        return none();
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        return !HOST.equals(r.getUrl().getHost());
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onPermissionRequest(PermissionRequest r) {
        boolean cam = false;
        for (String x : r.getResources()) cam |= x.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
        if (!cam || !HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) grant(r);
        else { pending = r; requestPermissions(new String[] {Manifest.permission.CAMERA}, 1); }
      }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (files != null) files.onReceiveValue(null);
        files = cb;
        boolean image = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image");
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*");
        try { startActivityForResult(i, 2); } catch (Exception e) { files = null; return false; }
        return true;
      }
    });
    setContentView(web);
    web.loadUrl(HOME);
  }

  void grant(PermissionRequest r) { r.grant(new String[] {PermissionRequest.RESOURCE_VIDEO_CAPTURE}); }

  WebResourceResponse none() {
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
  }

  WebResourceResponse asset(String n) {
    String t = n.endsWith(".html") ? "text/html" : n.endsWith(".js") ? "text/javascript" : n.endsWith(".css") ? "text/css"
        : n.endsWith(".png") ? "image/png" : n.endsWith(".jpg") ? "image/jpeg" : n.endsWith(".woff2") ? "font/woff2" : "application/json";
    try {
      return new WebResourceResponse(t, t.startsWith("text") ? "utf-8" : null, 200, "OK",
          Collections.singletonMap("Access-Control-Allow-Origin", "*"), getAssets().open("www/" + n));
    } catch (IOException e) { return none(); }
  }

  @Override public void onRequestPermissionsResult(int c, String[] p, int[] g) {
    PermissionRequest r = pending;
    pending = null;
    if (r == null) return;
    if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) grant(r); else r.deny();
  }

  @Override protected void onActivityResult(int c, int res, Intent d) {
    if (c == 2 && files != null) {
      files.onReceiveValue(res == RESULT_OK && d != null && d.getData() != null ? new Uri[] {d.getData()} : null);
      files = null;
    }
    if (c != 3 && c != 4) return;
    Uri u = res == RESULT_OK && d != null ? d.getData() : null;
    if (u == null) { js("Cloud.cancelled()"); return; }
    try { getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception ignored) { }
    if (c == 3) { getPreferences(0).edit().putString("cloud", u.toString()).apply(); js("Cloud.linked()"); return; }
    opened = u;
    io.execute(() -> {
      try (InputStream in = getContentResolver().openInputStream(u)) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        js("Cloud.opened(" + JSONObject.quote(o.toString("UTF-8")) + ")");
      } catch (Exception e) { js("Cloud.opened(null)"); }
    });
  }

  void js(String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }

  /** رابط ملف النسخة، فقط إذا بعده عنده صلاحية الكتابة. */
  Uri cloudUri() {
    String s = getPreferences(0).getString("cloud", null);
    if (s != null) for (UriPermission p : getContentResolver().getPersistedUriPermissions())
      if (p.isWritePermission() && p.getUri().toString().equals(s)) return p.getUri();
    return null;
  }

  void pick(Intent i, int code) {
    runOnUiThread(() -> { try { startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), code); } catch (Exception e) { js("Cloud.cancelled()"); } });
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("window.appBack?appBack():false", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
  }

  /** حفظ الملفات بمجلد Download/24-market. */
  class Bridge {
    Uri write(String name, String data) throws IOException {
      if (!name.matches("[\\w.-]+\\.(json|csv)")) throw new IOException("name");
      ContentResolver r = getContentResolver();
      ContentValues v = new ContentValues();
      v.put(MediaStore.Downloads.DISPLAY_NAME, name);
      v.put(MediaStore.Downloads.MIME_TYPE, name.endsWith("csv") ? "text/csv" : "application/json");
      v.put(MediaStore.Downloads.RELATIVE_PATH, DIR);
      Uri u = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
      if (u == null) throw new IOException("insert");
      try (OutputStream o = r.openOutputStream(u)) { o.write(data.getBytes(StandardCharsets.UTF_8)); }
      return u;
    }

    @JavascriptInterface public String cloud() {
      Uri u = cloudUri();
      if (u == null) return "";
      String a = String.valueOf(u.getAuthority());
      return a.startsWith("com.google.android.apps.docs") ? "drive" : a.startsWith("com.android.") ? "local" : "other";
    }

    @JavascriptInterface public void link() {
      pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, "24-market-backup.json"), 3);
    }

    @JavascriptInterface public void open() { pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), 4); }

    @JavascriptInterface public void useOpened() {
      if (opened != null) getPreferences(0).edit().putString("cloud", opened.toString()).commit();
    }

    @JavascriptInterface public void push(String data) {
      io.execute(() -> {
        boolean ok = false;
        Uri u = cloudUri();
        if (u != null) try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
          o.write(data.getBytes(StandardCharsets.UTF_8));
          o.flush();
          ok = true;
        } catch (Exception ignored) { }
        js("Cloud.done(" + ok + ")");
      });
    }

    /** إرسال نص: لرقم واتساب محدد، أو قائمة المشاركة. */
    @JavascriptInterface public void share(String text, String phone) {
      Intent i = phone.matches("\\d{7,15}")
          ? new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + phone + "?text=" + Uri.encode(text)))
          : Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "إرسال");
      runOnUiThread(() -> { try { startActivity(i); } catch (Exception ignored) { } });
    }

    @JavascriptInterface public boolean save(String name, String data) {
      try {
        Uri u = write(name, data);
        Intent i = new Intent(Intent.ACTION_SEND).setType(name.endsWith("csv") ? "text/csv" : "application/json")
            .putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        runOnUiThread(() -> startActivity(Intent.createChooser(i, "إرسال الملف")));
        return true;
      } catch (Exception e) { return false; }
    }

    @JavascriptInterface public boolean auto(String name, String data) {
      try { write(name, data); } catch (Exception e) { return false; }
      try (Cursor c = getContentResolver().query(MediaStore.Downloads.EXTERNAL_CONTENT_URI, new String[] {MediaStore.Downloads._ID},
          MediaStore.Downloads.DISPLAY_NAME + " LIKE ?", new String[] {"24-hours-auto-%"}, MediaStore.Downloads.DATE_ADDED + " DESC")) {
        for (int n = 0; c != null && c.moveToNext(); n++)
          if (n >= 14) getContentResolver().delete(ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c.getLong(0)), null, null);
      } catch (Exception ignored) { }
      return true;
    }
  }
}
