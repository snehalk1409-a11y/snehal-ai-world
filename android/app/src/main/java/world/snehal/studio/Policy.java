package world.snehal.studio;

import java.net.URI;

final class Policy {
    static final String ORIGIN = "https://snehalk1409-a11y.github.io";
    static final String ROOT = ORIGIN + "/snehal-ai-world/";
    static final long MAX_EXPORT = 250L * 1024 * 1024;
    static boolean trusted(String raw) {
        try {
            URI u = URI.create(raw);
            return "https".equals(u.getScheme()) && "snehalk1409-a11y.github.io".equals(u.getHost())
                && u.getUserInfo() == null && (u.getPort() == -1 || u.getPort() == 443)
                && u.normalize().getPath().startsWith("/snehal-ai-world/")
                && !u.getRawPath().contains("%");
        } catch (Exception ignored) { return false; }
    }
    static boolean studio(String raw) {
        if (!trusted(raw)) return false;
        return URI.create(raw).getPath().equals("/snehal-ai-world/talking-objects.html");
    }
    static boolean validExport(String mime, long size) {
        return ("video/mp4".equals(mime) || "video/webm".equals(mime)) && size > 0 && size <= MAX_EXPORT;
    }
}
