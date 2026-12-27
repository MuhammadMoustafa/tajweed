package com.muhammadmoustafa.tajweed;

import static org.junit.Assert.*;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** The APK download against a faked network: address, redirects, size, digest, cancel, cleanup. */
public class UpdateDownloadTest {

    private static final String START = "https://github.com/MuhammadMoustafa/tajweed/releases/download/v1.2.3/tajweed.apk";
    private static final String CDN = "https://files.example/asset?token=1";
    /** SHA-256 of the three bytes "abc" (FIPS 180-2). */
    private static final String ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    @Rule
    public TemporaryFolder folder = new TemporaryFolder();

    private File file;
    private final Map<String, Hop> answers = new HashMap<>();
    private final List<String> asked = new ArrayList<>();

    /** One faked answer. */
    private static class Hop extends HttpURLConnection {

        private final int answer;
        private final String location;
        private final String body;
        boolean closed;

        Hop(int answer, String location, String body) {
            super(null);
            this.answer = answer;
            this.location = location;
            this.body = body;
        }

        @Override
        public int getResponseCode() {
            assertFalse("each redirect must be checked, not followed by the library", getInstanceFollowRedirects());
            return answer;
        }

        @Override
        public String getHeaderField(String name) {
            return name.equals("Location") ? location : null;
        }

        @Override
        public InputStream getInputStream() {
            return new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8));
        }

        @Override
        public void disconnect() {
            closed = true;
        }

        @Override
        public boolean usingProxy() {
            return false;
        }

        @Override
        public void connect() {}
    }

    private HttpURLConnection open(URL url) throws IOException {
        asked.add(url.toString());
        Hop hop = answers.get(url.toString());
        if (hop == null) throw new IOException("unexpected address " + url);
        return hop;
    }

    private void assertRefused(UpdateDownload download) {
        assertThrows(IOException.class, () -> download.to(file, this::open, bytes -> {}));
        assertFalse("nothing is left on disk", file.exists());
    }

    @Before
    public void redirectToTheFile() {
        file = new File(folder.getRoot(), "updates/tajweed-update.apk");
        answers.put(START, new Hop(302, CDN, ""));
        answers.put(CDN, new Hop(200, null, "abc"));
    }

    @Test
    public void keepsAFileWithThePublishedSizeAndDigest() throws IOException {
        List<Integer> progress = new ArrayList<>();
        UpdateDownload download = new UpdateDownload("1.2.3", 3, ABC);
        download.to(file, this::open, progress::add);
        assertArrayEquals("abc".getBytes(StandardCharsets.UTF_8), Files.readAllBytes(file.toPath()));
        assertTrue(download.matches(file));
        assertEquals(List.of(START, CDN), asked);
        assertEquals(List.of(3), progress);
        assertTrue(answers.get(CDN).closed);
    }

    @Test
    public void aFileChangedAfterwardsNoLongerMatches() throws IOException {
        UpdateDownload download = new UpdateDownload("1.2.3", 3, ABC);
        download.to(file, this::open, bytes -> {});
        Files.write(file.toPath(), "abd".getBytes(StandardCharsets.UTF_8));
        assertFalse(download.matches(file));
    }

    @Test
    public void refusesAnotherDigest() {
        assertRefused(new UpdateDownload("1.2.3", 3, ABC.replace('b', 'c')));
    }

    @Test
    public void refusesAShortOrALongFile() {
        assertRefused(new UpdateDownload("1.2.3", 4, ABC));
        assertRefused(new UpdateDownload("1.2.3", 2, ABC));
    }

    @Test
    public void refusesARedirectThatIsNotHttps() {
        for (String target : new String[] { "http://files.example/asset", "file:///data/x", "ftp://files.example/x" }) {
            asked.clear();
            answers.put(START, new Hop(302, target, ""));
            assertRefused(new UpdateDownload("1.2.3", 3, ABC));
            assertEquals("the bad address is never opened", List.of(START), asked);
        }
    }

    @Test
    public void refusesARedirectLoopOrARedirectToNowhere() {
        answers.put(START, new Hop(302, START, ""));
        assertRefused(new UpdateDownload("1.2.3", 3, ABC));
        assertEquals(UpdateDownload.REDIRECTS_MAX + 1, asked.size());
        answers.put(START, new Hop(302, null, ""));
        assertRefused(new UpdateDownload("1.2.3", 3, ABC));
    }

    @Test
    public void refusesAnErrorPage() {
        answers.put(CDN, new Hop(404, null, "abc"));
        assertRefused(new UpdateDownload("1.2.3", 3, ABC));
    }

    @Test
    public void aCancelLeavesNoFile() {
        UpdateDownload before = new UpdateDownload("1.2.3", 3, ABC);
        before.cancel();
        assertRefused(before);

        UpdateDownload during = new UpdateDownload("1.2.3", 3, ABC);
        assertThrows(IOException.class, () -> during.to(file, this::open, bytes -> during.cancel()));
        assertTrue(during.isCancelled());
        assertTrue(answers.get(CDN).closed);
        assertFalse(file.exists());
    }

    @Test
    public void refusesACallerThatNamesAnotherFileOrNoDigest() {
        for (String version : new String[] { null, "", "1.2", "1.2.3-x", "1.2.3/../../evil", "1.2.3\n", "../1.2.3" }) {
            assertThrows(IllegalArgumentException.class, () -> new UpdateDownload(version, 3, ABC));
        }
        for (Integer size : new Integer[] { null, 0, -1, UpdateDownload.BYTES_MAX + 1 }) {
            assertThrows(IllegalArgumentException.class, () -> new UpdateDownload("1.2.3", size, ABC));
        }
        for (String digest : new String[] { null, "", ABC.toUpperCase(), ABC + "0", "sha256:" + ABC }) {
            assertThrows(IllegalArgumentException.class, () -> new UpdateDownload("1.2.3", 3, digest));
        }
    }
}
