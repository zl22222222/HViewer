const get = selector => document.querySelector(selector);
const source = Number(new URLSearchParams(location.search).get("source"));

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function externalLink(url, text) {
  const link = element("a", text);
  if (/^https?:\/\//i.test(url)) {
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  return link;
}

function renderPhoto(block) {
  const figure = element("figure");
  if (/^https?:\/\//i.test(block.src)) {
    const img = element("img");
    img.alt = block.alt;
    img.loading = "lazy";
    img.src = block.src;
    figure.append(img);
  }
  if (block.caption) figure.append(element("figcaption", block.caption));
  return figure;
}

function renderChart(block) {
  if (!/^visualisation\/\d+$/.test(block.path)) return "";
  const figure = element("figure");
  figure.className = "chart";
  const url = `https://flo.uri.sh/${block.path}/embed`;
  const frame = element("iframe");
  frame.title = block.title || "Interactive chart";
  frame.loading = "lazy";
  frame.src = url;
  figure.append(element("h3", frame.title), frame, externalLink(url, "Open chart in a new tab ↗"));
  return figure;
}

const allowed = new Set(["p", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li",
  "blockquote", "b", "strong", "i", "em", "br", "sub", "sup", "span", "a"]);
function render(block) {
  if (typeof block === "string") return block;
  if (block.tag === "figure") return renderPhoto(block);
  if (block.tag === "chart") return renderChart(block);
  if (!allowed.has(block.tag)) return "";
  const node = block.tag === "a" ? externalLink(block.href) : element(block.tag);
  node.append(...block.children.map(render));
  return node;
}

function updateProgress() {
  const distance = document.documentElement.scrollHeight - innerHeight;
  get("progress").value = distance > 0 ? scrollY / distance : 0;
}

let size = 20;
function resize(change) {
  size = Math.max(16, Math.min(30, size + change));
  get("#body").style.fontSize = size + "px";
  get("#smaller").disabled = size === 16;
  get("#larger").disabled = size === 30;
}

async function start() {
  let story;
  try {
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: source },
      files: ["article.js"]
    });
    story = frame.result;
  } catch {
    get("#status").textContent = "Open a web article and click HViewer in that tab to give the reader access.";
    return;
  }
  if (!story?.blocks.some(block => block.tag === "p")) {
    get("#status").textContent = "No article text found. Wait for the original article to load, then refresh this tab.";
    return;
  }

  document.title = story.title + " · HViewer";
  get("h1").textContent = story.title;
  get("#publication").textContent = story.date;
  if (story.author) get("#author").textContent = story.author;
  get("#body").append(...story.blocks.map(render));
  get("#status").hidden = true;
  get("article").hidden = get("#sizes").hidden = get("#original").hidden = false;
  get("#original").href = story.url;
  get("#smaller").onclick = () => resize(-2);
  get("#larger").onclick = () => resize(2);
  window.addEventListener("scroll", updateProgress, { passive: true });
  new ResizeObserver(updateProgress).observe(document.body);
}

start();
