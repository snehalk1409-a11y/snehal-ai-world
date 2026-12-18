package world.snehal.studio;
import org.junit.Test;
import static org.junit.Assert.*;
public class PolicyTest {
    @Test public void navigationIsRestricted() {
        assertTrue(Policy.trusted(Policy.ROOT));
        assertTrue(Policy.studio(Policy.ROOT+"talking-objects.html?x=1"));
        assertFalse(Policy.studio(Policy.ROOT+"account.html"));
        assertFalse(Policy.trusted("http://snehalk1409-a11y.github.io/snehal-ai-world/"));
        assertFalse(Policy.trusted("https://snehalk1409-a11y.github.io/other/"));
        assertFalse(Policy.trusted(Policy.ROOT+"../other/"));
        assertFalse(Policy.trusted(Policy.ROOT+"%2e%2e/other/"));
        assertFalse(Policy.trusted("https://snehalk1409-a11y.github.io.evil.invalid/snehal-ai-world/"));
        assertFalse(Policy.trusted("https://snehalk1409-a11y.github.io:444/snehal-ai-world/"));
        assertFalse(Policy.trusted("https://evil.invalid@snehalk1409-a11y.github.io/snehal-ai-world/"));
    }
    @Test public void videoTypesAndSizeBounded() {
        assertTrue(Policy.validExport("video/mp4",1234));assertTrue(Policy.validExport("video/webm",Policy.MAX_EXPORT));
        assertFalse(Policy.validExport("text/html",1234));assertFalse(Policy.validExport("video/mp4",0));assertFalse(Policy.validExport("video/mp4",Policy.MAX_EXPORT+1));
    }
}
