'use strict';

const gameURL = chrome.runtime.getURL('game/index.html');

async function openGame(tab) {
  const games = await chrome.tabs.query({ url: gameURL });
  if (games.some(game => game.id === tab.id)) {
    // 扩展页不接收 tabs.sendMessage，只让当前页响应。
    await chrome.runtime.sendMessage({ type: '100bcards-helper:toggle-visibility', tabId: tab.id });
    return;
  }

  const game = games.find(game => game.windowId === tab.windowId) ?? games[0];
  if (!game) {
    await chrome.tabs.create({ url: gameURL });
    return;
  }
  await chrome.tabs.update(game.id, { active: true });
  if (game.windowId !== tab.windowId) await chrome.windows.update(game.windowId, { focused: true });
}

// 首次启动时合并连续点击，避免两个游戏页面同时写入存档。
let opening;
chrome.action.onClicked.addListener(tab => {
  opening ??= openGame(tab).catch(console.error).finally(() => { opening = null; });
});
