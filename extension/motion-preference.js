(() => {
  'use strict';

  if (window.cards100b) return;

  const matchMedia = window.matchMedia;
  const fast = 'data-100bcards-helper-fast';
  const reducedMotion = '(prefers-reduced-motion: reduce)';
  const matches = Object.getOwnPropertyDescriptor(MediaQueryList.prototype, 'matches').get;

  window.matchMedia = function (query) {
    const result = matchMedia.call(this, query);
    if (result.media === reducedMotion) {
      Object.defineProperty(result, 'matches', {
        get() {
          return document.documentElement.hasAttribute(fast) || matches.call(this);
        },
      });
    }
    return result;
  };

  const STORE_KEY = 'human-archive-pixel-2';
  const SHELF_INTERVAL = 15 * 60 * 1000;
  const REFRESH_EVENT = '100bcards-helper:refresh-market';
  const GRANT_EVENT = '100bcards-helper:grant';
  const GRANT_REQ_ATTR = 'data-100bcards-helper-grant';
  const GRANT_RES_ATTR = 'data-100bcards-helper-grant-result';
  const PACK_KEY_RE = /^[a-zA-Z]+:(1|3|5|10)$/;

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
  document.addEventListener(GRANT_EVENT, () => {
    const root = document.documentElement;
    const raw = root.getAttribute(GRANT_REQ_ATTR);
    root.removeAttribute(GRANT_REQ_ATTR);
    let result;
    try {
      const req = JSON.parse(raw || '{}');
      if (req.kind === 'packs') result = addPacks(req.packKey, req.count, false);
      else if (req.kind === 'chests') result = addChests(req.count, false);
      else result = { ok: false, error: '无效的发放类型' };
    } catch {
      result = { ok: false, error: '发放参数异常' };
    }
    root.setAttribute(GRANT_RES_ATTR, JSON.stringify(result));
    if (result?.ok) triggerReload();
  });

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
})();
