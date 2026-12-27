package com.muhammadmoustafa.tajweed;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.regex.Pattern;

/**
 * One download of one release's APK, checked against the size and SHA-256 GitHub published for it.
 * The address is built here from the version, so a caller can ask only for this repo's releases.
 * No Android classes, so it is unit-tested on the build machine (UpdateDownloadTest).
 */
final class UpdateDownload {

    /** REPO and APK_ASSET_NAME of src/update/releases.ts; its test fails if they differ. */
    static final String REPO = "MuhammadMoustafa/tajweed";
    static final String ASSET = "tajweed.apk";

    /** Bounds the disk a false release can fill; the APK is about 4 MB. */
    static final int BYTES_MAX = 50 * 1024 * 1024;
    /** GitHub redirects once, to its file host. */
    static final int REDIRECTS_MAX = 5;
    /** A connection that stalls this long ends the download. */
    private static final int TIMEOUT_MS = 30_000;
    private static final int BUFFER_BYTES = 64 * 1024;

    private static final Pattern VERSION = Pattern.compile("[0-9]{1,4}\\.[0-9]{1,2}\\.[0-9]{1,2}");
    private static final Pattern SHA256 = Pattern.compile("[0-9a-f]{64}");

    interface Connections {
        HttpURLConnection open(URL url) throws IOException;
    }

    interface Progress {
        void received(int bytes);
    }

    private final String version;
    private final int size;
    private final String sha256;
    private volatile boolean cancelled;
    private volatile HttpURLConnection connection;

    /** Throws IllegalArgumentException for anything but a plain version, a size within the cap and a digest. */
    UpdateDownload(String version, Integer size, String sha256) {
        if (version == null || !VERSION.matcher(version).matches()) throw new IllegalArgumentException("version");
        if (size == null || size < 1 || size > BYTES_MAX) throw new IllegalArgumentException("size");
        if (sha256 == null || !SHA256.matcher(sha256).matches()) throw new IllegalArgumentException("sha256");
        this.version = version;
        this.size = size;
        this.sha256 = sha256;
    }

    /** Ends the download from any thread, including one waiting on the network. */
    void cancel() {
        cancelled = true;
        HttpURLConnection open = connection;
        if (open != null) open.disconnect();
    }

    boolean isCancelled() {
        return cancelled;
    }

    /** Downloads to `file` and checks it; throws, leaving no file, on any failure or a cancel. */
    void to(File file, Connections connections, Progress progress) throws IOException {
        boolean done = false;
        try {
            file.getParentFile().mkdirs();
            fetch(file, connections, progress);
            if (!matches(file)) throw new IOException("size or digest");
            done = true;
        } finally {
            if (connection != null) connection.disconnect();
            if (!done) file.delete();
        }
    }

    /** True when the file on disk has exactly the published size and SHA-256. */
    boolean matches(File file) throws IOException {
        if (!file.isFile() || file.length() != size) return false;
        MessageDigest digest;
        try {
            digest = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
        try (InputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[BUFFER_BYTES];
            for (int n; (n = in.read(buffer)) >= 0; ) digest.update(buffer, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format("%02x", b));
        return hex.toString().contentEquals(sha256);
    }

    private void fetch(File file, Connections connections, Progress progress) throws IOException {
        try (InputStream in = open(connections); OutputStream out = new FileOutputStream(file)) {
            byte[] buffer = new byte[BUFFER_BYTES];
            int bytes = 0;
            for (int n; (n = in.read(buffer)) >= 0; ) {
                checkCancelled();
                if (n > size - bytes) throw new IOException("larger than published");
                out.write(buffer, 0, n);
                bytes += n;
                progress.received(bytes);
            }
            checkCancelled();
        }
    }

    /** Follows redirects itself, so that every hop is https and the chain is bounded. */
    private InputStream open(Connections connections) throws IOException {
        URL url = new URL("https://github.com/" + REPO + "/releases/download/v" + version + "/" + ASSET);
        for (int redirects = 0; redirects <= REDIRECTS_MAX; redirects++) {
            if (!url.getProtocol().equals("https")) throw new IOException("not https");
            HttpURLConnection hop = connections.open(url);
            connection = hop;
            checkCancelled();
            hop.setInstanceFollowRedirects(false);
            hop.setConnectTimeout(TIMEOUT_MS);
            hop.setReadTimeout(TIMEOUT_MS);
            hop.setRequestProperty("Accept-Encoding", "identity");
            int status = hop.getResponseCode();
            if (status == HttpURLConnection.HTTP_OK) return hop.getInputStream();
            String location = hop.getHeaderField("Location");
            hop.disconnect();
            if (status < 300 || status > 399 || location == null) throw new IOException("HTTP " + status);
            url = new URL(url, location);
        }
        throw new IOException("too many redirects");
    }

    private void checkCancelled() throws IOException {
        if (cancelled) throw new IOException("cancelled");
    }
}
