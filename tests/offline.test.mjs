import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = file => readFileSync(new URL('../extension/' + file, import.meta.url), 'utf8');

test('经典离线版无需网站访问权限', () => {
  const manifest = JSON.parse(source('manifest.json'));
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
});

test('连续点击只打开一次，跨窗口复用，当前游戏页才切换面板', async () => {
  const calls = [];
  const games = [];
  let click;
  const chrome = {
    action: { onClicked: { addListener(fn) { click = fn; } } },
    runtime: {
      getURL: file => 'chrome-extension://test/' + file,
      sendMessage: message => calls.push(['toggle', message.tabId]),
    },
    tabs: {
      query: async ({ url }) => games.filter(game => game.url === url),
      create: ({ url }) => { games.push({ id: 2, windowId: 1, url }); },
      update: (id, { active }) => calls.push(['activate', id, active]),
    },
    windows: { update: (id, { focused }) => calls.push(['focus', id, focused]) },
  };
  const context = vm.createContext({ chrome });
  vm.runInContext(source('background.js'), context);
  const other = { id: 3, windowId: 4 };
  click(other);
  click(other);
  await vm.runInContext('opening', context);
  assert.deepEqual(games, [{ id: 2, windowId: 1, url: 'chrome-extension://test/game/index.html' }]);
  click(other);
  await vm.runInContext('opening', context);
  click(games[0]);
  await vm.runInContext('opening', context);
  assert.deepEqual(calls, [['activate', 2, true], ['focus', 1, true], ['toggle', 2]]);
});

test('导入助手备份、社区归档与原始存档，拒绝无效数据和未知版本', () => {
  const { decode } = vm.runInNewContext(source('save-manager.js') + '\ncards100bSave');
  const save = { keys: ['123:11'], draws: 1, level: { lv: 1 }, extra: '保留' };
  const createdAt = '2026-12-01T08:00:00Z';
  const helper = { format: '100bcards-save', version: 1, createdAt, save };
  const game = { app: '1in100billion', kind: 'save', v: 1, exported: createdAt, data: save };
  for (const input of [helper, game, save]) {
    assert.equal(JSON.stringify(decode(JSON.stringify(input), true).save), JSON.stringify(save));
  }
  assert.throws(() => decode(JSON.stringify(game)));
  for (const input of [{}, { ...helper, version: 2 }, { ...game, v: 2 }, { ...save, keys: ['bad'] }]) {
    assert.throws(() => decode(JSON.stringify(input), true));
  }
});
