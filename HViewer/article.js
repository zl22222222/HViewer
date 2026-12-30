// Return a snapshot to chrome.scripting.executeScript without changing the page.
(() => {
  const body = document.querySelector('article .article__body, article [itemprop="articleBody"]')
    || document.querySelector("article");
  if (!body || !/^https?:$/.test(location.protocol)) return null;
  const article = body.closest("article");
  const text = (el) => el?.textContent.trim() || "";

  // Transfer text and a small set of formatting instructions, never page HTML.
  function inline(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.data;
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches("script,style,noscript,button")) return "";
    const children = Array.from(node.childNodes, inline);
    if (node.matches("a[href]")) return { tag: "a", href: node.href, children };
    if (node.matches("b,strong,i,em,br,sub,sup,li")) return { tag: node.localName, children };
    return { tag: "span", children };
  }

  function photo(figure) {
    const img = figure.querySelector("img");
    if (!img) return null;
    // The hidden photos use tiny placeholders until they scroll into view.
    const candidates = (img.dataset.srcset || img.srcset).split(",")
      .map(entry => entry.trim().split(/\s+/))
      .filter(([src, size]) => src && /^\d+w$/.test(size))
      .sort((a, b) => parseInt(b[1]) - parseInt(a[1]));
    const src = candidates[0]?.[0] || img.dataset.src || img.currentSrc || img.src;
    if (!src || !URL.canParse(src, document.baseURI)) return null;
    const url = new URL(src, document.baseURI);
    const mediaOrigin = location.origin.replace(/^https:\/\/www\./, "https://media.");
    if (url.origin !== location.origin && url.origin !== mediaOrigin) return null;
    return {
      tag: "figure",
      src: url.href,
      alt: img.alt,
      caption: text(figure.querySelector("figcaption"))
    };
  }

  const blocks = [];
  const hero = article.querySelector("figure");
  if (hero && !body.contains(hero)) blocks.push(photo(hero));
  for (const wrapper of body.children) {
    const prose = "p,h2,h3,h4,h5,h6,ul,ol,blockquote";
    const el = wrapper.matches(prose) ? wrapper : wrapper.querySelector(
      ":scope > :is(h2,h3,h4,h5,h6,ul,ol,blockquote)"
    );
    if (el) {
      blocks.push({ tag: el.localName, children: Array.from(el.childNodes, inline) });
      continue;
    }
    const figure = wrapper.matches("figure") ? wrapper : wrapper.querySelector(".article-media figure");
    if (figure) {
      blocks.push(photo(figure));
      continue;
    }
    const chart = wrapper.matches(".flourish-embed[data-src]") ? wrapper : wrapper.querySelector(".flourish-embed[data-src]");
    if (chart) {
      blocks.push({ tag: "chart", path: chart.dataset.src, title: text(wrapper.querySelector(".headline")) });
    }
  }
  return {
    title: text(article.querySelector("h1")) || document.title,
    author: text(article.querySelector('[rel="author"], [itemprop="author"], [data-test-ui="author--name"]')),
    date: text(article.querySelector("time")),
    url: location.href,
    blocks: blocks.filter(Boolean)
  };
})();
