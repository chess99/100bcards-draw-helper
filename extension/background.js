'use strict';

const SITE_URL = 'https://100bcards.com/';

chrome.action.onClicked.addListener(async tab => {
  if (tab?.id && tab.url?.startsWith(SITE_URL)) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: '100bcards-helper:toggle-visibility' });
      return;
    } catch {}
  }
  await chrome.tabs.create({ url: SITE_URL });
});
