# HViewer

HViewer opens an article in a separate Chrome tab with adjustable text size. It reads paragraphs, headings, lists, photos and supported charts from the page, including text hidden by styling. It cannot recover text the site never sent to the browser.

## Install and use

1. Open `chrome://extensions` in desktop Chrome and turn on **Developer mode**.
2. Click **Load unpacked** and select the **HViewer** folder containing `manifest.json`. If using the ZIP, extract it first. Keep this folder in place while using the extension.
3. Open an article and wait for the page to load.
4. Open Chrome's Extensions menu and click **HViewer**. Pin the green H icon for easier access.

Use **A−** and **A+** to adjust text size. If a chart is missing, let the original article finish loading and refresh the reader tab. Keep the original tab open to reload the reader.

## Scope and privacy

Clicking HViewer gives it temporary access to the current tab through Chrome's `activeTab` permission. It uses `scripting` to read the article without modifying the page. The extension requests no permanent site access and stores no articles or analytics.

HViewer looks for an HTML `article` element. It may miss content on sites with other layouts. Photos load from the source site or its media subdomain. Interactive charts load from Flourish. These hosts receive normal browser requests.

## Test

With Python, Playwright and its Chromium browser installed, run `python tests/smoke.py` from the project root. The test uses an offline sample article and a temporary extension copy with access to the test origin. It checks hidden text, photos, an interactive embed, text size and narrow screens.
