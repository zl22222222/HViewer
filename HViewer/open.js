function openReader(tab) {
  return chrome.tabs.create({
    url: chrome.runtime.getURL(`reader.html?source=${tab.id}`),
    openerTabId: tab.id,
    index: tab.index + 1,
    windowId: tab.windowId
  });
}

chrome.action.onClicked.addListener(openReader);
