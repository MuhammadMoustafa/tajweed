package com.muhammadmoustafa.tajweed;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;

/**
 * Downloads, checks and installs the app's own update (web side: src/update/transfer.ts). JavaScript
 * gives only a version, a size and a digest; the address and the file are fixed here. install() takes
 * nothing: it opens Android's installer on the file this class checked, or refuses.
 */
@CapacitorPlugin(name = "Update")
public class UpdatePlugin extends Plugin {

    /** Every read, write and delete of the file runs here, one after another, across plugin instances. */
    private static final ExecutorService FILES = Executors.newSingleThreadExecutor();

    private File apk;
    private volatile UpdateDownload current;
    /** The download whose file passed every check, or null. */
    private volatile UpdateDownload verified;
    /** While Android's installer may be reading the file, nothing else may touch it. */
    private volatile boolean installing;

    @Override
    public void load() {
        // The only folder res/xml/file_paths.xml shares, and only this file is ever in it. Not the cache:
        // Android may empty that while the person is in settings, and the install then fails.
        apk = new File(new File(getContext().getFilesDir(), "updates"), "tajweed-update.apk");
        FILES.execute(() -> {
            // Installed already, or cut short. A complete newer one stays: download() checks it again.
            if (!isNewerApk()) apk.delete();
        });
    }

    @Override
    protected void handleOnDestroy() {
        UpdateDownload download = current;
        if (download != null) execute(download::cancel); // off the main thread: it closes a socket
    }

    @PluginMethod
    public void status(PluginCall call) {
        ConnectivityManager network = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        JSObject result = new JSObject();
        result.put("metered", network.isActiveNetworkMetered());
        result.put("canInstall", canInstall());
        call.resolve(result);
    }

    /** Resolves once the file is on disk and checked. A new call replaces the one before it. */
    @PluginMethod
    public void download(PluginCall call) {
        if (installing) {
            call.reject("installing");
            return;
        }
        UpdateDownload download;
        try {
            download = new UpdateDownload(call.getString("version"), call.getInt("size"), call.getString("sha256"));
        } catch (IllegalArgumentException e) {
            call.reject("invalid " + e.getMessage());
            return;
        }
        cancelCurrent();
        current = download;
        FILES.execute(() -> {
            try {
                if (!download.matches(apk)) {
                    download.to(apk, url -> (HttpURLConnection) url.openConnection(), this::notifyProgress);
                }
                if (!isNewerApk()) throw new IOException("not a newer version of this app");
                verified = download;
                call.resolve();
            } catch (IOException | RuntimeException e) {
                apk.delete();
                call.reject(download.isCancelled() ? "cancelled" : "failed: " + e.getMessage());
            }
        });
    }

    /** Stops a download and deletes its file, complete or not. */
    @PluginMethod
    public void cancel(PluginCall call) {
        if (installing) {
            call.reject("installing");
            return;
        }
        cancelCurrent();
        FILES.execute(() -> {
            apk.delete();
            call.resolve();
        });
    }

    /** Opens this app's "install unknown apps" setting; resolves on return with whether it is allowed. */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (canInstall()) {
            resolveCanInstall(call, null);
            return;
        }
        Uri app = Uri.parse("package:" + getContext().getPackageName());
        Intent setting = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, app);
        launch(call, setting, "resolveCanInstall", Runnable::run);
    }

    @ActivityCallback
    private void resolveCanInstall(PluginCall call, ActivityResult ignored) {
        if (call != null) call.resolve(new JSObject().put("canInstall", canInstall()));
    }

    /** Opens Android's installer on the checked file; resolves with whether it was installed. */
    @PluginMethod
    public void install(PluginCall call) {
        if (installing || !canInstall()) {
            call.reject(installing ? "installing" : "not allowed");
            return;
        }
        installing = true;
        FILES.execute(() -> {
            try {
                UpdateDownload download = verified;
                if (download == null || !download.matches(apk)) throw new IOException("no checked update");
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                launch(call, installer(uri), "installerClosed", answer -> FILES.execute(() -> finishInstall(answer)));
            } catch (IOException | RuntimeException e) {
                android.util.Log.w("Update", "install failed", e); // the web side only says it was not installed
                finishInstall(() -> call.reject("failed: " + e.getMessage()));
            }
        });
    }

    // Deprecated for PackageInstaller sessions, but it alone reports back when the person declines.
    @SuppressWarnings("deprecation")
    private static Intent installer(Uri apk) {
        return new Intent(Intent.ACTION_INSTALL_PACKAGE)
            .setDataAndType(apk, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            .putExtra(Intent.EXTRA_RETURN_RESULT, true);
    }

    @ActivityCallback
    private void installerClosed(PluginCall call, ActivityResult result) {
        boolean installed = result.getResultCode() == Activity.RESULT_OK;
        FILES.execute(() -> finishInstall(() -> {
            if (call != null) call.resolve(new JSObject().put("installed", installed));
        }));
    }

    /** On FILES: the installer is done with the file, or never got it. Answers last, so a retry is not refused. */
    private void finishInstall(Runnable answer) {
        verified = null;
        apk.delete();
        installing = false;
        answer.run();
    }

    /** Starts another app's screen; if it cannot start, `failed` is given the rejection to run. */
    private void launch(PluginCall call, Intent intent, String callback, Consumer<Runnable> failed) {
        getBridge().executeOnMainThread(() -> {
            try {
                startActivityForResult(call, intent, callback);
            } catch (RuntimeException e) { // no such screen on this phone, or the activity is gone
                failed.accept(() -> call.reject("failed: " + e.getMessage()));
            }
        });
    }

    private void cancelCurrent() {
        verified = null;
        UpdateDownload download = current;
        if (download != null) download.cancel();
    }

    private void notifyProgress(int bytes) {
        notifyListeners("progress", new JSObject().put("bytes", bytes));
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    /** True when the file is a readable APK of this app with a higher versionCode than the running one. */
    private boolean isNewerApk() {
        PackageManager packages = getContext().getPackageManager();
        PackageInfo update = packages.getPackageArchiveInfo(apk.getPath(), 0);
        if (update == null || !getContext().getPackageName().equals(update.packageName)) return false;
        try {
            PackageInfo running = packages.getPackageInfo(getContext().getPackageName(), 0);
            return PackageInfoCompat.getLongVersionCode(update) > PackageInfoCompat.getLongVersionCode(running);
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }
}
