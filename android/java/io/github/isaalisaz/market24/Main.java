package io.github.isaalisaz.market24;

import android.Manifest;
import android.app.Activity;
import android.app.KeyguardManager;
import android.os.SystemClock;
import android.view.View;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.UriPermission;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.SharedPreferences;
import android.provider.Settings;
import android.util.Base64;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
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
import java.math.BigInteger;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.Collections;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** يعرض ملفات التطبيق المضمّنة داخل WebView. لا يحمّل أي صفحة من الإنترنت. */
public class Main extends Activity {
  static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  static final String PUB = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEUriELY5nsEYl6TYHpcWDkvWqD+IRv+FofGUMSoRKevSfDV3wDmp9N1iVKPqengT/Xr6nXzumYDo/lhIrrtdOoA==";
  String shop, dir;
  long trial;
  WebView web, printer;
  PermissionRequest pending;
  ValueCallback<Uri[]> files;
  Uri opened;
  final ExecutorService io = Executors.newSingleThreadExecutor();

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    shop = getString(id("shop", "string"));
    dir = Environment.DIRECTORY_DOWNLOADS + "/" + shop + "/";
    trial = Long.parseLong(getString(id("trial_minutes", "string"))) * 60000L;
    if (trial > 0) tick();
    if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
    web = new WebView(this);
    web.setBackgroundColor(getColor(id("bg", "color")));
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
    if ("1".equals(getString(id("lock", "string")))) unlock(); else web.loadUrl(HOME);
  }

  /** قفل بصمة أو رمز الموبايل، لأداة المفاتيح فقط. */
  boolean asking; long hidden;
  void unlock() {
    KeyguardManager k = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
    Intent i = k.createConfirmDeviceCredentialIntent(getString(id("app", "string")), "افتح بالبصمة أو رمز الموبايل");
    if (i == null) { open9(); return; }
    asking = true; web.setVisibility(View.INVISIBLE); startActivityForResult(i, 9);
  }
  void open9() { web.setVisibility(View.VISIBLE); if (web.getUrl() == null) web.loadUrl(HOME); }
  @Override protected void onStop() { super.onStop(); if (!asking) hidden = SystemClock.elapsedRealtime(); }
  @Override protected void onStart() {
    super.onStart();
    if (hidden > 0 && !asking && SystemClock.elapsedRealtime() - hidden > 60000 && "1".equals(getString(id("lock", "string")))) unlock();
  }

  int id(String name, String type) { return getResources().getIdentifier(name, type, getPackageName()); }

  // ---------- التجربة والتفعيل ----------
  SharedPreferences lic() { return getSharedPreferences("lic", 0); }

  /** يسجّل أول تشغيل وآخر وقت معروف، حتى ما ينفع ترجيع ساعة الموبايل. يرجع true إذا الساعة رجعت لورا. */
  synchronized boolean tick() {
    SharedPreferences p = lic();
    long now = System.currentTimeMillis(), last = p.getLong("last", 0);
    SharedPreferences.Editor e = p.edit();
    if (!p.contains("t0")) e.putLong("t0", now);
    if (now > last) e.putLong("last", now);
    e.commit();
    return now < last - 10 * 60000L;
  }

  static byte[] sha(String s) throws Exception { return MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)); }

  /** رقم ثابت لهذا الموبايل مع هذا التطبيق. يبقى نفسه بعد حذف التطبيق وتثبيته. */
  String device() {
    try {
      byte[] h = sha("GH1|" + getPackageName() + "|" + Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID));
      String a = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
      StringBuilder o = new StringBuilder(shop);
      for (int i = 0; i < 12; i++) { if (i % 4 == 0) o.append('-'); o.append(a.charAt(h[i] & 31)); }
      return o.toString();
    } catch (Exception e) { return "?"; }
  }

  /** الكود: GH1-(مدة)-(توقيع). يرجع -1 إذا غلط، 0 إذا دائم، أو وقت الانتهاء. */
  long check(String text) {
    try {
      Matcher m = Pattern.compile("GH1-([0-9A-Z]{1,9})-([A-Z2-7]{103})").matcher(text.toUpperCase(Locale.ROOT).replaceAll("\\s+", ""));
      if (!m.find()) return -1;
      String b32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
      byte[] sig = new byte[64];
      long buf = 0; int bits = 0, n = 0;
      for (char c : m.group(2).toCharArray()) {
        buf = (buf << 5 | b32.indexOf(c)) & 0xffff; bits += 5;
        if (bits >= 8 && n < 64) { bits -= 8; sig[n++] = (byte) (buf >> bits); }
      }
      byte[] r = new BigInteger(1, Arrays.copyOfRange(sig, 0, 32)).toByteArray(), s = new BigInteger(1, Arrays.copyOfRange(sig, 32, 64)).toByteArray();
      ByteArrayOutputStream der = new ByteArrayOutputStream();
      der.write(0x30); der.write(4 + r.length + s.length);
      der.write(2); der.write(r.length); der.write(r); der.write(2); der.write(s.length); der.write(s);
      Signature v = Signature.getInstance("SHA256withECDSA");
      v.initVerify(KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(Base64.decode(PUB, 0))));
      v.update(("GH1|" + device() + "|" + m.group(1)).getBytes(StandardCharsets.UTF_8));
      return v.verify(der.toByteArray()) ? Long.parseLong(m.group(1), 36) * 60000L : -1;
    } catch (Exception e) { return -1; }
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
    if (c == 9) { asking = false; hidden = 0; if (res == RESULT_OK) open9(); else finish(); return; }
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

  /** حفظ الملفات بمجلد Download باسم المحل. */
  class Bridge {
    @JavascriptInterface public String license() {
      if (trial <= 0) return "{\"state\":\"free\"}";
      boolean back = tick();
      SharedPreferences p = lic();
      long now = Math.max(System.currentTimeMillis(), p.getLong("last", 0)), end = p.getLong("t0", now) + trial;
      String key = p.getString("key", null);
      long until = key == null ? -1 : check(key);
      if (until > 0) end = Math.max(end, until);
      String state = until == 0 ? "active" : back ? "clock" : now < end ? "trial" : "expired";
      return "{\"state\":\"" + state + "\",\"left\":" + Math.max(0, end - now) + ",\"device\":\"" + device() + "\"}";
    }

    @JavascriptInterface public String activate(String text) {
      long u = check(text);
      if (u < 0) return "bad";
      if (u > 0 && u < Math.max(System.currentTimeMillis(), lic().getLong("last", 0))) return "old";
      lic().edit().putString("key", text).commit();
      return "ok";
    }

    @JavascriptInterface public String trialStart() { return trial > 0 ? String.valueOf(lic().getLong("t0", 0)) : ""; }

    /** استرجاع نسخة احتياطية ما يبدأ تجربة جديدة. */
    @JavascriptInterface public void trialFrom(String t) {
      try {
        long x = Long.parseLong(t);
        if (trial > 0 && x > 0 && x < lic().getLong("t0", Long.MAX_VALUE)) lic().edit().putLong("t0", x).commit();
      } catch (NumberFormatException ignored) { }
    }

    @JavascriptInterface public String clip() {
      final String[] o = {""};
      CountDownLatch l = new CountDownLatch(1);
      runOnUiThread(() -> {
        try {
          ClipData c = ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).getPrimaryClip();
          if (c != null && c.getItemCount() > 0) o[0] = String.valueOf(c.getItemAt(0).coerceToText(Main.this));
        } catch (Exception ignored) { }
        l.countDown();
      });
      try { l.await(2, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
      return o[0];
    }

    Uri write(String name, String data) throws IOException {
      if (!name.matches("[\\w.-]+\\.(json|csv)")) throw new IOException("name");
      ContentResolver r = getContentResolver();
      ContentValues v = new ContentValues();
      v.put(MediaStore.Downloads.DISPLAY_NAME, name);
      v.put(MediaStore.Downloads.MIME_TYPE, name.endsWith("csv") ? "text/csv" : "application/json");
      v.put(MediaStore.Downloads.RELATIVE_PATH, dir);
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
      pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, shop + "-backup.json"), 3);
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

    /** يفتح رابط بالمتصفح أو بواتساب. */
    @JavascriptInterface public void web(String url) {
      if (!url.startsWith("https://")) return;
      runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) { } });
    }

    /** طباعة الفاتورة، أو حفظها PDF، من شاشة الطباعة بأندرويد. */
    @JavascriptInterface public void print(String html) {
      runOnUiThread(() -> {
        printer = new WebView(Main.this);
        printer.setWebViewClient(new WebViewClient() {
          @Override public void onPageFinished(WebView v, String u) {
            try {
              ((PrintManager) getSystemService(PRINT_SERVICE)).print("فاتورة", v.createPrintDocumentAdapter("فاتورة"), new PrintAttributes.Builder().build());
            } catch (Exception ignored) { }
          }
        });
        printer.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
      });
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
