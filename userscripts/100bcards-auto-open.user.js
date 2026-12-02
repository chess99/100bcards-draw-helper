// ==UserScript==
// @name         100B Cards 自动开包
// @namespace    https://100bcards.com/
// @version      1.3.0
// @description  自动开包、翻卡、领取等级宝箱和市场免费包。市场补货后继续。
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
  const $ = id => document.getElementById(id);
  let running = false;
  let timer = 0;
  let toggle;
  let fastToggle;
  let status;
  let previousView = '';
  let homeReadyAt = 0;
  let currentCard = null;
  let cardReadyAt = 0;
  let marketClaimed = false;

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
      if (view === 'market') marketClaimed = previousView === '';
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
    const speedOption = document.createElement('label');
    speedOption.append(fastToggle, '简化动画');
    const controls = document.createElement('div');
    controls.className = 'auto-open-controls';
    controls.append(speedOption, toggle);
    status = document.createElement('output');
    status.setAttribute('aria-live', 'off');
    panel.append(controls, status);
    document.body.append(panel);
    toggle.addEventListener('click', () => setRunning(!running));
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
