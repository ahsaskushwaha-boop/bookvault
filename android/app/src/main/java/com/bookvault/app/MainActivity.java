package com.bookvault.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.OpenableColumns;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.MenuItem;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.MimeTypeMap;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {

    private static final String PREFS = "bookvault_prefs";
    private static final String KEY_URL = "server_url";
    private static final int REQ_FILE_CHOOSER = 1001;

    private SharedPreferences prefs;
    private String baseUrl = "";
    private FrameLayout root;
    private View setupView;
    private View appView;
    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        baseUrl = normalize(prefs.getString(KEY_URL, getString(R.string.default_server_url)));

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#FAF8F4"));
        setContentView(root);

        setupView = buildSetupView();
        appView = buildAppView();
        root.addView(appView);
        root.addView(setupView);

        if (baseUrl.isEmpty()) showSetup();
        else showApp();
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    private static String normalize(String raw) {
        if (raw == null) return "";
        String s = raw.trim().replaceAll("/+$", "");
        if (s.isEmpty()) return "";
        if (!s.startsWith("http://") && !s.startsWith("https://")) s = "http://" + s;
        return s;
    }

    private View buildSetupView() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundColor(Color.parseColor("#FAF8F4"));
        box.setPadding(dp(28), dp(48), dp(28), dp(32));
        scroll.addView(box, new ScrollView.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView badge = new TextView(this);
        badge.setText("BOOKVAULT  •  ANDROID");
        badge.setTextColor(Color.parseColor("#1F6F5F"));
        badge.setTextSize(12);
        badge.setLetterSpacing(0.15f);
        box.addView(badge);

        TextView title = new TextView(this);
        title.setText("Connect to your store");
        title.setTextColor(Color.parseColor("#182A26"));
        title.setTextSize(30);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        title.setPadding(0, dp(8), 0, dp(10));
        box.addView(title);

        TextView lead = new TextView(this);
        lead.setText("Enter the address of your BookVault server. You can change it any time from the app menu.");
        lead.setTextColor(Color.parseColor("#5A6D68"));
        lead.setTextSize(15);
        lead.setLineSpacing(dp(3), 1f);
        box.addView(lead);

        final EditText input = new EditText(this);
        input.setHint("http://192.168.1.5:4000");
        input.setText(baseUrl);
        input.setSingleLine(true);
        input.setTextSize(16);
        input.setPadding(dp(14), dp(14), dp(14), dp(14));
        input.setBackgroundColor(Color.WHITE);
        input.setTextColor(Color.parseColor("#1A2E2A"));
        LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ip.topMargin = dp(28);
        box.addView(input, ip);

        final TextView error = new TextView(this);
        error.setTextColor(Color.parseColor("#C44B4B"));
        error.setTextSize(13);
        error.setVisibility(View.GONE);
        error.setPadding(0, dp(8), 0, 0);
        box.addView(error);

        Button connect = new Button(this);
        connect.setText("Connect");
        connect.setBackgroundColor(Color.parseColor("#1F6F5F"));
        connect.setTextColor(Color.WHITE);
        connect.setAllCaps(false);
        connect.setTextSize(15);
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52));
        bp.topMargin = dp(16);
        connect.setOnClickListener(v -> {
            String val = normalize(input.getText().toString());
            if (val.isEmpty() || !val.matches("^https?://.+")) {
                error.setText("Please enter a valid URL, e.g. http://192.168.1.5:4000");
                error.setVisibility(View.VISIBLE);
                return;
            }
            baseUrl = val;
            prefs.edit().putString(KEY_URL, baseUrl).apply();
            showApp();
            webView.loadUrl(baseUrl + "/");
        });
        box.addView(connect, bp);

        View divider = new View(this);
        divider.setBackgroundColor(Color.parseColor("#E6E1D8"));
        LinearLayout.LayoutParams dp2 = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1);
        dp2.topMargin = dp(32);
        dp2.bottomMargin = dp(24);
        box.addView(divider, dp2);

        TextView helpTitle = new TextView(this);
        helpTitle.setText("How to find your server address");
        helpTitle.setTextColor(Color.parseColor("#182A26"));
        helpTitle.setTextSize(16);
        helpTitle.setTypeface(null, android.graphics.Typeface.BOLD);
        box.addView(helpTitle);

        TextView help = new TextView(this);
        help.setText("1. On your computer, run the BookVault server:\n"
                + "   cd server\n   npm run dev\n\n"
                + "2. Make sure your phone and computer are on the same Wi-Fi.\n\n"
                + "3. Find your computer's LAN IP (e.g. 192.168.1.5) and enter\n"
                + "   http://192.168.1.5:4000 above.\n\n"
                + "Tip: You can also enter a hosted domain like\n"
                + "   https://yourstore.com");
        help.setTextColor(Color.parseColor("#5A6D68"));
        help.setTextSize(14);
        help.setLineSpacing(dp(4), 1f);
        box.addView(help);

        input.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            public void onTextChanged(CharSequence s, int a, int b, int c) { error.setVisibility(View.GONE); }
            public void afterTextChanged(Editable s) {}
        });

        return scroll;
    }

    private View buildAppView() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setBackgroundColor(Color.parseColor("#FAF8F4"));

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setBackgroundColor(Color.parseColor("#1E3A35"));
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(16), 0, dp(8), 0);
        LinearLayout.LayoutParams barParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(54));
        col.addView(bar, barParams);

        TextView brand = new TextView(this);
        brand.setText("BookVault");
        brand.setTextColor(Color.WHITE);
        brand.setTextSize(18);
        brand.setTypeface(null, android.graphics.Typeface.BOLD);
        brand.setSingleLine(true);
        LinearLayout.LayoutParams brandParams = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        bar.addView(brand, brandParams);

        ImageButton refresh = new ImageButton(this);
        refresh.setBackgroundColor(Color.TRANSPARENT);
        refresh.setImageResource(android.R.drawable.ic_menu_rotate);
        refresh.setColorFilter(Color.parseColor("#D5E4E0"));
        refresh.setPadding(dp(10), dp(10), dp(10), dp(10));
        refresh.setOnClickListener(v -> webView.reload());
        bar.addView(refresh, new LinearLayout.LayoutParams(dp(44), dp(44)));

        TextView more = new TextView(this);
        more.setText("\u22EE");
        more.setTextColor(Color.parseColor("#D5E4E0"));
        more.setTextSize(24);
        more.setGravity(Gravity.CENTER);
        more.setPadding(dp(10), dp(4), dp(10), dp(4));
        more.setOnClickListener(v -> {
            PopupMenu popup = new PopupMenu(this, more);
            popup.getMenu().add(1, 1, 0, "Refresh");
            popup.getMenu().add(1, 2, 1, "Change server URL");
            popup.getMenu().add(1, 3, 2, "Open in browser");
            popup.setOnMenuItemClickListener(item -> {
                if (item.getItemId() == 1) webView.reload();
                else if (item.getItemId() == 2) showSetup();
                else if (item.getItemId() == 3) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(webView.getUrl())));
                return true;
            });
            popup.show();
        });
        bar.addView(more, new LinearLayout.LayoutParams(dp(44), dp(44)));

        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUrl(request.getUrl().toString());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrl(url);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                if (request.isForMainFrame() && error != null) {
                    Toast.makeText(MainActivity.this, "Cannot reach server. Check the URL and your Wi-Fi.", Toast.LENGTH_LONG).show();
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.setType("*/*");
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                if (params.getAcceptTypes() != null && params.getAcceptTypes().length > 0) {
                    String first = params.getAcceptTypes()[0];
                    if (first != null && !first.isEmpty() && !first.equals("*/*")) intent.setType(first);
                }
                try {
                    startActivityForResult(Intent.createChooser(intent, "Choose file"), REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "No file picker available", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            try {
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                req.setTitle("BookVault download");
                req.setDescription("Downloading your ebook");
                req.setMimeType(mimetype != null && !mimetype.isEmpty() ? mimetype : "application/octet-stream");
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setAllowedOverMetered(true);
                req.setAllowedOverRoaming(true);
                if (contentDisposition != null) {
                    String[] parts = contentDisposition.split("filename=\"?");
                    if (parts.length > 1) {
                        String name = parts[1].split("\"")[0];
                        if (!name.isEmpty()) {
                            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                        }
                    }
                }
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm != null) {
                    dm.enqueue(req);
                    Toast.makeText(this, "Download started", Toast.LENGTH_SHORT).show();
                }
            } catch (Exception e) {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            }
        });

        col.addView(webView, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        return col;
    }

    private boolean handleUrl(String url) {
        if (url == null) return false;
        if (url.startsWith("http") && baseUrl.toLowerCase().startsWith("http")) {
            try {
                String host = Uri.parse(url).getHost();
                String baseHost = Uri.parse(baseUrl).getHost();
                int basePort = Uri.parse(baseUrl).getPort();
                int port = Uri.parse(url).getPort();
                if (host != null && host.equalsIgnoreCase(baseHost) && port == basePort) return false;
            } catch (Exception ignored) {}
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            startActivity(intent);
            return true;
        } catch (Exception e) {
            Toast.makeText(this, "Cannot open link: " + url, Toast.LENGTH_SHORT).show();
            return true;
        }
    }

    private void showSetup() {
        setupView.setVisibility(View.VISIBLE);
        appView.setVisibility(View.GONE);
    }

    private void showApp() {
        setupView.setVisibility(View.GONE);
        appView.setVisibility(View.VISIBLE);
        if (!webView.canGoBack() || webView.getUrl() == null || !webView.getUrl().startsWith(baseUrl)) {
            webView.loadUrl(baseUrl + "/");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK && data != null && data.getData() != null) {
                results = new Uri[]{data.getData()};
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (setupView.getVisibility() == View.VISIBLE) {
            super.onBackPressed();
            return;
        }
        if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
