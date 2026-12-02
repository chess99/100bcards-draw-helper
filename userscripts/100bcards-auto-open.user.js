// ==UserScript==
// @name         100B Cards 自动开包
// @namespace    https://100bcards.com/
// @version      1.5.0
// @description  自动开包、翻卡、领取等级宝箱和市场免费包，支持自动/手动刷新市场及控制台全局调用。
// @match        https://100bcards.com/
// @run-at       document-start
// @sandbox      raw
// @grant        none
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  const POLL_MS = 75;
  const CARD_MS = 160;
  const HOME_SETTLE_MS = 425;
  const MARKET_POLL_MS = 1000;
  const MARKET_RESTOCK_RETRY_MS = 1200;
  const STORE_KEY = 'human-archive-pixel-2';
  const SHELF_INTERVAL = 15 * 60 * 1000;
  const REFRESH_EVENT = '100bcards-helper:refresh-market';
  const PACK_KEY_RE = /^[a-zA-Z]+:(1|3|5|10)$/;
  const $ = id => document.getElementById(id);
  let running = false;
  let timer = 0;
  let toggle;
  let fastToggle;
  let restockToggle;
  let status;
  let previousView = '';
  let homeReadyAt = 0;
  let currentCard = null;
  let cardReadyAt = 0;
  let marketClaimed = false;
  let restockRetryAt = 0;

  const realNow = Date.now.bind(Date);
  let timeOffsetMs = 0;
  let reloadingForSaveEdit = false;

  Date.now = function () {
    return realNow() + timeOffsetMs;
  };

  function translateBaseAt(baseAt, now) {
    return Math.max(0, Math.min(now, baseAt - timeOffsetMs));
  }

  const nativeSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    if (this === window.localStorage && key === STORE_KEY) {
      if (reloadingForSaveEdit) return;
      if (timeOffsetMs > 0 && typeof value === 'string') {
        try {
          const data = JSON.parse(value);
          const now = realNow();
          if (data?.market && Number.isFinite(data.market.baseAt) && data.market.baseAt > now) {
            data.market.baseAt = translateBaseAt(data.market.baseAt, now);
            value = JSON.stringify(data);
          }
        } catch {}
      }
    }
    return nativeSetItem.call(this, key, value);
  };

  const nativeSetInterval = window.setInterval;
  const nativeClearInterval = window.clearInterval;
  let marketTickId = 0;
  let marketTickFn = null;
  let marketDotId = 0;
  let marketDotFn = null;

  window.setInterval = function (fn, delay, ...args) {
    const id = nativeSetInterval.call(this, fn, delay, ...args);
    if (typeof fn === 'function') {
      try {
        const source = Function.prototype.toString.call(fn);
        if (delay === 1000 && source.includes('tickMarket')) {
          marketTickId = id;
          marketTickFn = fn;
        } else if (delay === 60000 && source.includes('updateMarketDot')) {
          marketDotId = id;
          marketDotFn = fn;
        }
      } catch {}
    }
    return id;
  };

  window.clearInterval = function (id) {
    if (id === marketTickId) {
      marketTickId = 0;
      marketTickFn = null;
    }
    if (id === marketDotId) {
      marketDotId = 0;
      marketDotFn = null;
    }
    return nativeClearInterval.call(this, id);
  };

  function readRawSave() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeRawSave(data) {
    const now = realNow();
    if (data?.market && Number.isFinite(data.market.baseAt) && data.market.baseAt > now) {
      data.market.baseAt = translateBaseAt(data.market.baseAt, now);
    }
    nativeSetItem.call(localStorage, STORE_KEY, JSON.stringify(data));
  }

  function triggerReload() {
    reloadingForSaveEdit = true;
    location.reload();
  }

  function refreshMarket(steps = 1) {
    if (!Number.isSafeInteger(steps) || steps <= 0) {
      return { ok: false, error: 'steps 必须是正整数' };
    }
    timeOffsetMs += steps * SHELF_INTERVAL;
    try { marketTickFn?.(); } catch {}
    try { marketDotFn?.(); } catch {}
    return { ok: true, offsetMinutes: timeOffsetMs / 60000 };
  }

  function addPacks(packKey = 'goldFamous:1', count = 10, reload = true) {
    if (typeof packKey !== 'string' || !PACK_KEY_RE.test(packKey)) {
      return { ok: false, error: '无效的卡包键名，例如 goldFamous:1 或 mega:10' };
    }
    if (!Number.isSafeInteger(count) || count <= 0) {
      return { ok: false, error: 'count 必须是正整数' };
    }
    const data = readRawSave();
    if (!data || typeof data !== 'object') {
      return { ok: false, error: '未找到本地存档，请先手动开 1 包' };
    }
    if (!data.packs || typeof data.packs !== 'object') data.packs = {};
    const prev = Number.isSafeInteger(data.packs[packKey]) && data.packs[packKey] > 0 ? data.packs[packKey] : 0;
    data.packs[packKey] = prev + count;
    data.currentPack = packKey;
    writeRawSave(data);
    if (reload !== false) triggerReload();
    return { ok: true, packKey, total: data.packs[packKey] };
  }

  function addChests(count = 10, reload = true) {
    if (!Number.isSafeInteger(count) || count <= 0) {
      return { ok: false, error: 'count 必须是正整数' };
    }
    const data = readRawSave();
    if (!data || typeof data !== 'object') {
      return { ok: false, error: '未找到本地存档，请先手动开 1 包' };
    }
    const prev = Number.isSafeInteger(data.chests) && data.chests >= 0 ? data.chests : 0;
    data.chests = prev + count;
    writeRawSave(data);
    if (reload !== false) triggerReload();
    return { ok: true, chests: data.chests };
  }

  function resetMarket(reload = true) {
    const data = readRawSave();
    if (!data || typeof data !== 'object') {
      return { ok: false, error: '未找到本地存档，请先手动开 1 包' };
    }
    if (!data.market || typeof data.market !== 'object') {
      data.market = { slot: '', offers: [], claimed: [], goldClaimLevel: 0, baseAt: 0 };
    } else {
      data.market.slot = '';
      data.market.baseAt = 0;
    }
    writeRawSave(data);
    if (reload !== false) triggerReload();
    return { ok: true };
  }

  function getSave() {
    return readRawSave();
  }

  document.addEventListener(REFRESH_EVENT, () => refreshMarket(1));

  window.cards100b = Object.freeze({
    refreshMarket,
    addPacks,
    addChests,
    resetMarket,
    getSave,
    PACKS: Object.freeze({
      goldFamous: 'goldFamous:1',
      famous: 'famous:1',
      gold: 'gold:1',
      superRare: 'superRare:1',
      mega: 'mega:10',
      rare: 'rare:3',
      base: 'base:1',
    }),
  });

  // 游戏初始化时缓存这个查询，并依据 matches 选择原生的短动画路径。
  const nativeMatchMedia = window.matchMedia;
  function matchMediaForStartup(query) {
    const media = nativeMatchMedia.call(window, query);
    if (media.media !== '(prefers-reduced-motion: reduce)') return media;
    return new Proxy(media, {
      get(target, property) {
        if (property === 'matches') return Boolean(running && fastToggle?.checked) || target.matches;
        const value = Reflect.get(target, property, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
      set(target, property, value) {
        return Reflect.set(target, property, value, target);
      },
    });
  }

  function setStatus(message = '') {
    if (status.textContent !== message) status.textContent = message;
    status.hidden = !message;
  }

  function setRunning(next, message = '') {
    running = next;
    clearTimeout(timer);
    toggle.textContent = running ? '暂停连抽' : '自动抽卡';
    toggle.setAttribute('aria-pressed', String(running));
    setStatus(message);
    if (!running) return;
    previousView = '';
    currentCard = null;
    marketClaimed = false;
    schedule(0);
  }

  function schedule(ms = POLL_MS) {
    clearTimeout(timer);
    if (running && !document.hidden) timer = setTimeout(tick, ms);
  }

  function canClick(button) {
    return !!button && !button.disabled && !button.closest('[hidden],[inert]') &&
      button.getClientRects().length > 0 && getComputedStyle(button).visibility === 'visible';
  }

  function marketCountdown() {
    const clocks = [$('baseTimer'), $('marketTimer')]
      .map(node => node?.textContent.match(/\d{2}:\d{2}:\d{2}/)?.[0])
      .filter(Boolean);
    return clocks.sort()[0] || '';
  }

  function step() {
    if ($('dialog')?.open) {
      if ($('pastInput')) {
        setRunning(false, '姓名包需要手动填写');
      } else {
        setStatus('请先关闭当前弹窗');
      }
      return 250;
    }

    if (canClick($('levelDialogOk'))) {
      setStatus();
      $('levelDialogOk').click();
      return POLL_MS;
    }

    const now = performance.now();
    const view = ['home', 'result', 'market', 'binder', 'trophy'].find(name => $(name + 'View')?.hidden === false);
    if (view !== previousView) {
      if (view === 'home') homeReadyAt = now + HOME_SETTLE_MS;
      if (view === 'market') {
        marketClaimed = previousView === '';
        restockRetryAt = 0;
      }
      if (view === 'result') currentCard = null;
      previousView = view;
    }

    if (view === 'home') {
      setStatus();
      if (now < homeReadyAt) return homeReadyAt - now;
      if (document.body.classList.contains('chest-collecting') ||
          $('stage').classList.contains('swapping') || $('pouch').getAttribute('aria-busy') === 'true') return POLL_MS;

      const chest = $('levelChest');
      if (chest?.classList.contains('has') && canClick(chest)) {
        chest.click();
      } else if (!$('stage').classList.contains('no-packs') && canClick($('pouch'))) {
        $('pouch').click();
      } else if (canClick($('marketButton'))) {
        $('marketButton').click();
      } else {
        setRunning(false, '请打开游戏主页后重试');
      }
      return POLL_MS;
    }

    if (view === 'result') {
      setStatus();
      const again = $('againButton');
      if (canClick($('resultBack'))) {
        setRunning(false, '已暂停，可查看当前卡片');
        return POLL_MS;
      }
      const card = $('personName');
      if (card !== currentCard) {
        currentCard = card;
        cardReadyAt = now + CARD_MS;
      }
      if (card && now >= cardReadyAt && canClick(again) &&
          !again.closest('.cta-row')?.classList.contains('waiting') &&
          !$('cardStage').classList.contains('advancing')) again.click();
      return POLL_MS;
    }

    if (view === 'market') {
      const claim = [...$('marketView').querySelectorAll('button[data-free], button[data-base], button[data-claim]')]
        .find(canClick);
      if (claim) {
        setStatus();
        claim.click();
        marketClaimed = true;
        return POLL_MS;
      }
      if (marketClaimed && canClick($('homeButton'))) {
        setStatus();
        $('homeButton').click();
        return POLL_MS;
      }
      if (restockToggle?.checked) {
        if (now >= restockRetryAt) {
          restockRetryAt = now + MARKET_RESTOCK_RETRY_MS;
          refreshMarket(1);
        }
        setStatus('立即刷新市场');
        return POLL_MS;
      }
      const remaining = marketCountdown();
      setStatus(remaining ? `等待补货 ${remaining}` : '等待市场补货');
      return MARKET_POLL_MS;
    }

    setRunning(false, '回到主页后可开始连抽');
    return POLL_MS;
  }

  function tick() {
    if (!running || document.hidden) return;
    try {
      schedule(step());
    } catch (error) {
      console.error('[100B Cards 自动开包]', error);
      setRunning(false, '页面状态异常，请刷新后重试');
    }
  }

  function mount() {
    if (window.matchMedia === matchMediaForStartup) window.matchMedia = nativeMatchMedia;
    if (!$('homeView') || !$('pouch') || !$('marketView') || $('cards-auto-open')) return;
    const style = document.createElement('style');
    style.textContent = `
      #cards-auto-open{position:fixed;z-index:2147483640;top:max(10px,env(safe-area-inset-top));right:max(10px,env(safe-area-inset-right));display:flex;align-items:flex-end;gap:5px;flex-direction:column;font:600 12px/1.4 system-ui,sans-serif}
      #cards-auto-open button,#cards-auto-open output,#cards-auto-open label{border:1px solid #8590b166;border-radius:7px;background:#222a45;color:#fff;padding:6px 9px}
      #cards-auto-open button{cursor:pointer}
      #cards-auto-open button[aria-pressed='true']{background:#304880}
      #cards-auto-open .auto-open-controls{display:flex;align-items:stretch;gap:5px}
      #cards-auto-open label{display:flex;align-items:center;gap:5px;white-space:nowrap;cursor:pointer}
      #cards-auto-open input{margin:0}
      #cards-auto-open output[hidden]{display:none}
    `;
    document.head.append(style);
    const panel = document.createElement('div');
    panel.id = 'cards-auto-open';
    toggle = document.createElement('button');
    toggle.type = 'button';
    fastToggle = document.createElement('input');
    fastToggle.type = 'checkbox';
    fastToggle.checked = true;
    const speedOption = document.createElement('label');
    speedOption.append(fastToggle, '简化动画');
    restockToggle = document.createElement('input');
    restockToggle.type = 'checkbox';
    restockToggle.checked = true;
    const restockOption = document.createElement('label');
    restockOption.append(restockToggle, '自动刷新市场');
    const controls = document.createElement('div');
    controls.className = 'auto-open-controls';
    controls.append(speedOption, restockOption, toggle);
    status = document.createElement('output');
    status.setAttribute('aria-live', 'off');
    panel.append(controls, status);
    document.body.append(panel);
    toggle.addEventListener('click', () => setRunning(!running));
    restockToggle.addEventListener('change', () => schedule(0));
    document.addEventListener('visibilitychange', () => schedule(0));
    setRunning(false);
  }

  if (document.readyState === 'loading') {
    window.matchMedia = matchMediaForStartup;
    document.addEventListener('DOMContentLoaded', mount, {once: true});
  } else {
    mount();
  }
})();
