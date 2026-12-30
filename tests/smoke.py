"""Exercise the reader in Chromium using an offline sample article."""
import json
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright


EXTENSION = Path(__file__).resolve().parents[1] / "HViewer"
ORIGIN = "https://www.example.test"
ARTICLE = """
<article>
  <h1>A walk by the river</h1>
  <span rel="author">Sam Lee</span><time>12 May</time>
  <section class="article__body">
    <p>The trail <span style="display:none">starts here.</span></p>
    <div hidden><h2>The footbridge</h2></div>
    <div hidden><ul><li>North bank</li><li>South bank</li></ul></div>
    <div class="article-media" hidden>
      <figure><img data-srcset="/small.png 16w, /photo.png 128w" alt="Bridge">
      <figcaption>Crossing the river</figcaption></figure>
    </div>
    <div hidden><div class="headline">River levels</div>
      <div class="flourish-embed" data-src="visualisation/123"></div>
    </div>
    <p hidden>Follow the <a href="/map">map</a>.</p>
  </section>
</article>
"""


def serve(route):
    url = route.request.url
    if url == ORIGIN + "/article":
        route.fulfill(content_type="text/html", body=ARTICLE)
    elif url == ORIGIN + "/photo.png":
        route.fulfill(path=EXTENSION / "icon128.png", content_type="image/png")
    elif url == "https://flo.uri.sh/visualisation/123/embed":
        route.fulfill(content_type="text/html", body='<input aria-label="Search">')
    else:
        route.abort()


def check(context):
    worker = context.service_workers[0] if context.service_workers else context.wait_for_event("serviceworker")
    context.route("https://**/*", serve)
    source = context.pages[0]
    source.goto(ORIGIN + "/article")
    paragraphs = source.locator("article p")
    expect(paragraphs.last).to_be_hidden()

    with context.expect_page() as opened:
        worker.evaluate("""async () => {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            await openReader(tab);
        }""")
    reader = opened.value
    expect(reader.locator("h1")).to_have_text("A walk by the river")
    expect(reader.locator("#publication")).to_have_text("12 May")
    expect(reader.locator("#author")).to_have_text("Sam Lee")
    expect(reader.locator("#body > p:visible")).to_have_text(["The trail starts here.", "Follow the map."])
    expect(reader.locator("#body p a")).to_have_attribute("href", ORIGIN + "/map")
    expect(reader.locator("#body > h2")).to_have_text("The footbridge")
    expect(reader.locator("#body > ul > li")).to_have_count(2)
    reader.locator("#larger").click()
    expect(reader.locator("#body")).to_have_css("font-size", "22px")
    reader.locator("#smaller").click()
    expect(reader.locator("#body")).to_have_css("font-size", "20px")

    photo = reader.locator("#body img")
    photo.scroll_into_view_if_needed()
    expect(photo).to_have_js_property("naturalWidth", 128)
    reader.locator("iframe").scroll_into_view_if_needed()
    search = reader.frame_locator("iframe").get_by_label("Search")
    search.fill("River")
    expect(search).to_have_value("River")
    expect(source).to_have_url(ORIGIN + "/article")
    expect(paragraphs.last).to_be_hidden()
    reader.set_viewport_size({"width": 370, "height": 720})
    assert reader.evaluate("document.documentElement.scrollWidth <= innerWidth")
    print("Passed article, photo, embed, text size, source and narrow layout checks.")


if __name__ == "__main__":
    with TemporaryDirectory() as tmp, sync_playwright() as playwright:
        # Calling the handler directly skips Chrome's toolbar gesture. Grant only
        # the fixture origin to a temporary copy, leaving the package untouched.
        extension = shutil.copytree(EXTENSION, Path(tmp) / "extension")
        path = extension / "manifest.json"
        manifest = json.loads(path.read_text(encoding="utf-8"))
        assert set(manifest["permissions"]) == {"activeTab", "scripting"}
        assert "host_permissions" not in manifest
        manifest["host_permissions"] = [ORIGIN + "/*"]
        path.write_text(json.dumps(manifest), encoding="utf-8")
        browser = playwright.chromium.launch_persistent_context(
            "", channel="chromium", headless=True,
            args=[f"--disable-extensions-except={extension}", f"--load-extension={extension}"],
        )
        try:
            check(browser)
        finally:
            browser.close()
