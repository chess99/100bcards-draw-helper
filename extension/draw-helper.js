(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const panelId = 'draw-helper-100b';
  if (location.origin !== 'https://100bcards.com' || byId(panelId) || !byId('pouch')) return;

  const host = document.createElement('div');
  host.id = panelId;
  const panel = host.attachShadow({ mode: 'open' });
  panel.innerHTML = /* html */ `
    <style>
      :host {
        all: initial;
        position: fixed;
        z-index: 1000;
        right: max(16px, env(safe-area-inset-right));
        --dock-offset: max(82px, calc(env(safe-area-inset-bottom) + 64px));
        bottom: var(--dock-offset);
        width: max-content;
        color-scheme: light;
        font: 14px/1.45 system-ui, sans-serif;
        color: #26201c;
      }
      :host([hidden]) { display: none; }
      details {
        width: max-content;
        max-width: calc(100vw - 32px);
        margin-left: auto;
        background: #fffbf3;
        border: 1px solid #dacbb9;
        border-radius: 12px;
        box-shadow: 0 4px 20px #30201633;
      }
      summary { padding: 8px 66px 8px 12px; cursor: pointer; font-weight: 650; }
      form {
        display: grid;
        gap: 9px;
        width: min(240px, calc(100vw - 56px));
        max-height: max(0px, calc(100dvh - var(--dock-offset) - 56px));
        overflow-y: auto;
        padding: 5px 12px 12px;
      }
      label { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      input, select, button { font: inherit; }
      input:not([type="checkbox"]), select { box-sizing: border-box; width: 124px; min-height: 30px; }
      .actions { display: flex; gap: 6px; }
      button {
        flex: 1;
        min-height: 34px;
        color: white;
        background: #733b27;
        border: 0;
        border-radius: 6px;
        cursor: pointer;
      }
      .panel-tools { position: absolute; top: 4px; right: 4px; display: flex; }
      .panel-tools button {
        display: grid;
        place-items: center;
        width: 28px;
        min-height: 28px;
        padding: 0;
        background: transparent;
        color: #573323;
      }
      .panel-tools button:hover { background: #f0e5d7; }
      #movePanel { cursor: grab; touch-action: none; }
      #movePanel:active { cursor: grabbing; }
      .grip {
        width: 10px;
        height: 15px;
        background: radial-gradient(circle, currentColor 1px, transparent 1.5px) 0 0 / 5px 5px;
      }
      #hidePanel { font-size: 19px; line-height: 1; }
      button.secondary, #end { color: #573323; background: #f0e5d7; }
      #end { flex: 0 0 58px; }
      hr { border: 0; border-top: 1px solid #eadcc9; margin: 2px 0; }
      .grant-row { display: flex; gap: 6px; }
      .grant-row select { flex: 1; width: auto; min-width: 0; }
      .grant-row button { flex: 0 0 58px; }
      output { font-size: 12px; overflow-wrap: anywhere; }
    </style>
    <details>
      <summary>连抽助手</summary>
      <form>
        <label>开包上限 <input id="amount" type="number" min="0" step="1" value="0" title="0 表示不限" required></label>
        <label>遇到稀有卡 <select id="rarity">
          <option value="">继续开包</option>
          <option value="UR">UR 时暂停</option>
          <option value="SSR">SSR 及以上时暂停</option>
        </select></label>
        <label>姓名包用名 <input id="name" maxlength="20" placeholder="留空则跳过"></label>
        <label>简化动画 <input id="fast" type="checkbox" checked></label>
        <label>自动刷新市场 <input id="restock" type="checkbox" checked></label>
        <div class="actions"><button type="submit">开始连抽</button><button type="button" id="end" hidden>结束</button></div>
        <hr>
        <button type="button" id="refreshMarket" class="secondary">立即刷新市场</button>
        <div class="grant-row">
          <select id="grantPreset" aria-label="快速发放">
            <option value="packs|goldFamous:1|10">黄金名人包 ×10</option>
            <option value="packs|mega:10|10">超大稀有包 ×10</option>
            <option value="packs|superRare:1|10">超稀有包 ×10</option>
            <option value="packs|gold:1|10">黄金包 ×10</option>
            <option value="chests||10">等级宝箱 ×10</option>
            <option value="packs|base:1|50">基础包 ×50</option>
          </select>
          <button type="button" id="grantBtn" class="secondary">发放</button>
        </div>
        <button type="button" id="manageSave" class="secondary">存档</button>
        <output role="status">开包上限填 0 可持续连抽</output>
      </form>
    </details>
    <div class="panel-tools">
      <button type="button" id="movePanel" aria-label="移动面板" title="拖动面板或用方向键移动"><span class="grip" aria-hidden="true"></span></button>
      <button type="button" id="hidePanel" aria-label="隐藏连抽助手" aria-keyshortcuts="Alt+Shift+H" title="隐藏连抽助手（Alt+Shift+H）">−</button>
    </div>`;
  document.body.append(host);

  const form = panel.querySelector('form');
  const summary = panel.querySelector('summary');
  const movePanel = panel.getElementById('movePanel');
  const hidePanel = panel.getElementById('hidePanel');
  const amount = panel.getElementById('amount');
  const rarity = panel.getElementById('rarity');
  const name = panel.getElementById('name');
  const fast = panel.getElementById('fast');
  const restock = panel.getElementById('restock');
  const toggle = form.querySelector('[type="submit"]');
  const end = panel.getElementById('end');
  const refreshMarketBtn = panel.getElementById('refreshMarket');
  const grantPreset = panel.getElementById('grantPreset');
  const grantBtn = panel.getElementById('grantBtn');
  const status = form.querySelector('output');
  const sessionKey = '100bcards-draw-helper:run:v1';
  const refreshEvent = '100bcards-helper:refresh-market';
  const grantEvent = '100bcards-helper:grant';
  const grantReqAttr = 'data-100bcards-helper-grant';
  const grantResAttr = 'data-100bcards-helper-grant-result';
  const motionAttribute = 'data-100bcards-helper-fast';
  const looksLikeNamePack = key => /^(past|namesake):/.test(key ?? '');

  let run = restoreRun();
  let timer = null;
  let currentView = null;
  let homeReadyAt = 0;
  let drawRetryAt = 0;
  let marketReturnAt = 0;
  let restockRetryAt = 0;
  let requestedMarket = false;
  let skippedNamePack = false;
  let ignoreRarityOn = null;
  let dragOffset = null;

  const isVisible = element => Boolean(element?.getClientRects().length);
  const canClick = element => isVisible(element) && !element.disabled &&
    element.getAttribute('aria-disabled') !== 'true' &&
    !element.closest('[hidden], [inert]') &&
    getComputedStyle(element).visibility === 'visible';
  const openedCount = () => {
    const text = byId('homeCount')?.querySelector('strong')?.textContent;
    return text?.trim() ? Number(text.replace(/[,\s]/g, '')) : NaN;
  };
  const view = () => ['home', 'result', 'market'].find(key => isVisible(byId(key + 'View')));

  function placePanel(left, top) {
    const { width, height } = host.getBoundingClientRect();
    const maxLeft = Math.max(0, document.documentElement.clientWidth - width);
    const maxTop = Math.max(0, window.innerHeight - height);
    host.style.left = `${Math.max(0, Math.min(left, maxLeft))}px`;
    host.style.top = `${Math.max(0, Math.min(top, maxTop))}px`;
    host.style.right = host.style.bottom = 'auto';
  }

  function keepPanelOnScreen() {
    if (!host.style.left || host.hidden) return;
    const { left, top } = host.getBoundingClientRect();
    placePanel(left, top);
  }

  function togglePanelVisibility() {
    host.hidden = !host.hidden;
    if (!host.hidden) keepPanelOnScreen();
  }

  function restoreRun() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(sessionKey));
      if (saved && Number.isSafeInteger(saved.start) && saved.start >= 0 &&
          Number.isSafeInteger(saved.limit) && saved.limit >= 0 &&
          ['', 'UR', 'SSR'].includes(saved.rarity) && typeof saved.name === 'string' &&
          typeof saved.active === 'boolean') {
        const { start, limit, rarity, name, active } = saved;
        return { start, limit, rarity, name, active, fastOptIn: saved.fastOptIn !== false, restock: saved.restock !== false };
      }
    } catch {}
    return null;
  }

  function persistRun() {
    try {
      if (run) sessionStorage.setItem(sessionKey, JSON.stringify(run));
      else sessionStorage.removeItem(sessionKey);
    } catch {}
  }

  function setStatus(message, opened = 0) {
    const progress = run?.limit ? `已开 ${opened} / ${run.limit} 包` : `已开 ${opened} 包`;
    const text = message ? `${message} · ${progress}` : progress;
    const heading = run?.active ? `连抽中 · ${opened}` : '连抽助手';
    if (status.textContent !== text) status.textContent = text;
    if (summary.textContent !== heading) summary.textContent = heading;
  }

  function setActive(active) {
    if (run) run.active = active;
    persistRun();
    clearInterval(timer);
    timer = active ? setInterval(step, 150) : null;
    document.documentElement.toggleAttribute(motionAttribute, Boolean(active && run.fastOptIn));
    amount.disabled = rarity.disabled = name.disabled = Boolean(run);
    toggle.textContent = active ? '暂停' : run ? '继续连抽' : '开始连抽';
    end.hidden = !run;
  }

  function finish(message, opened) {
    setStatus(message, opened);
    run = null;
    setActive(false);
    summary.textContent = '连抽助手';
  }

  function closeNameDialog(dialog, input, opened) {
    const accept = dialog.querySelector('button[data-past]');
    if (run.name && canClick(accept)) {
      input.value = run.name;
      accept.click();
      drawRetryAt = 0;
      setStatus('姓名包已填写', opened);
    } else if (!run.name) {
      dialog.close();
      skippedNamePack = true;
      drawRetryAt = 0;
      setStatus('已跳过需要姓名的卡包', opened);
    } else {
      setStatus('等待姓名确认按钮', opened);
    }
  }

  function marketCountdown() {
    return [...document.querySelectorAll('#marketTimer b, #baseTimer b')]
      .map(element => element.textContent.trim())
      .filter(text => /^\d{2}:\d{2}:\d{2}$/.test(text))
      .sort()[0];
  }

  function stepMarket(opened, now) {
    if (run.limit && opened >= run.limit) return finish('已完成', opened);
    if (!requestedMarket && !marketReturnAt && canClick(byId('homeButton'))) {
      byId('homeButton').click();
      return;
    }
    const claim = [...byId('marketView').querySelectorAll('button[data-base], button[data-free], #marketGrid button[data-claim]')]
      .find(canClick);
    if (claim) {
      claim.click();
      if (claim.disabled) marketReturnAt = now + 550;
      setStatus('领取市场卡包', opened);
      return;
    }
    if (marketReturnAt) {
      if (now >= marketReturnAt && canClick(byId('homeButton'))) byId('homeButton').click();
      return;
    }
    if (run.restock) {
      if (now >= restockRetryAt) {
        restockRetryAt = now + 1200;
        document.dispatchEvent(new Event(refreshEvent));
      }
      setStatus('立即刷新市场', opened);
      return;
    }
    const countdown = marketCountdown();
    setStatus(countdown ? `等待补货 ${countdown}` : '等待市场补货', opened);
  }

  function stepResult(opened) {
    drawRetryAt = 0;
    skippedNamePack = false;
    const next = byId('againButton');
    if (!isVisible(next)) return setStatus('等待开包结果页', opened);
    if (!canClick(next) || next.closest('.waiting') || byId('cardStage')?.classList.contains('advancing')) {
      return setStatus('等待出卡', opened);
    }

    const card = byId('personCard');
    const cardName = byId('personName') ?? card;
    const tier = ['UR', 'SSR'].find(value => card?.classList.contains(value));
    if (opened > 0 && tier && cardName !== ignoreRarityOn && (run.rarity === 'SSR' || run.rarity === tier)) {
      setActive(false);
      return setStatus(`抽到 ${tier}`, opened);
    }
    const progress = byId('resultProgress');
    const parts = isVisible(progress) ? progress.textContent.trim().split(/\s*\/\s*/).map(Number) : [];
    const moreCards = parts.length === 2 && parts[0] < parts[1];
    if (run.limit && opened >= run.limit && !moreCards) return finish('已完成', opened);
    setStatus('', opened);
    next.click();
  }

  function stepHome(opened, now) {
    if (run.limit && opened >= run.limit) return finish('已完成', opened);
    const pouch = byId('pouch');
    const stage = byId('stage');
    if (now < homeReadyAt || pouch?.getAttribute('aria-busy') === 'true' ||
        stage?.matches('.opening, .swapping') || isVisible(byId('levelBlock'))) {
      return setStatus('等待游戏结算', opened);
    }

    const chest = byId('levelChest');
    if (chest?.classList.contains('has') && canClick(chest)) {
      chest.click();
      setStatus('领取等级宝箱', opened);
      return;
    }

    const empty = stage?.classList.contains('no-packs');
    if (skippedNamePack || empty) {
      const alternate = [...document.querySelectorAll('#tray button[data-pack]')]
        .find(button => !looksLikeNamePack(button.dataset.pack) && canClick(button));
      if (alternate) {
        const pack = alternate.dataset.pack;
        alternate.click();
        if (!alternate.isConnected || alternate.dataset.pack !== pack) skippedNamePack = false;
        return setStatus('切换到可开的卡包', opened);
      }
      const market = byId('marketButton');
      if (!canClick(market)) return setStatus('等待市场解锁', opened);
      requestedMarket = true;
      market.click();
      return setStatus('前往市场补包', opened);
    }

    if (canClick(pouch) && now >= drawRetryAt) {
      drawRetryAt = now + 2500;
      setStatus('正在开包', opened);
      pouch.click();
    }
  }

  function step() {
    if (!run?.active) return;
    const total = openedCount();
    if (!Number.isSafeInteger(total)) return setStatus('等待游戏载入');
    if (total < run.start) return finish('游戏进度已变化', 0);
    const opened = total - run.start;
    if (document.hidden) return setStatus('切回页面后继续', opened);
    if (document.body.classList.contains('chest-collecting')) return setStatus('等待宝箱入库', opened);

    if (isVisible(byId('levelDialog'))) {
      const confirm = byId('levelDialogOk');
      if (canClick(confirm)) confirm.click();
      return setStatus('确认升级奖励', opened);
    }
    const dialog = byId('dialog');
    if (dialog?.open) {
      const nameInput = dialog.querySelector('#pastInput');
      if (nameInput) return closeNameDialog(dialog, nameInput, opened);
      return setStatus('处理完游戏弹窗后继续', opened);
    }

    const screen = view();
    const now = performance.now();
    if (screen !== currentView) {
      currentView = screen;
      if (screen === 'home') {
        requestedMarket = false;
        homeReadyAt = now + 400;
        drawRetryAt = 0;
      }
      if (screen === 'market') {
        marketReturnAt = 0;
        restockRetryAt = 0;
      }
    }
    if (screen === 'result') return stepResult(opened);
    if (screen === 'home') return stepHome(opened, now);
    if (screen === 'market') return stepMarket(opened, now);
    setStatus('回到游戏主页后继续', opened);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (run?.active) {
      setActive(false);
      return setStatus('已暂停', Math.max(0, openedCount() - run.start) || 0);
    }
    if (!run) {
      const limit = amount.valueAsNumber;
      const start = openedCount();
      if (!Number.isSafeInteger(limit) || limit < 0) return setStatus('请输入有效的开包上限');
      if (!Number.isSafeInteger(start) || start < 0) return setStatus('等待游戏载入');
      run = { start, limit, rarity: rarity.value, name: name.value.trim(), fastOptIn: fast.checked, restock: restock.checked, active: true };
    }
    ignoreRarityOn = byId('personName') ?? byId('personCard');
    setActive(true);
    step();
  });
  end.addEventListener('click', () => {
    if (run) finish('已结束', Math.max(0, openedCount() - run.start) || 0);
  });
  hidePanel.addEventListener('click', togglePanelVisibility);
  movePanel.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const { left, top } = host.getBoundingClientRect();
    dragOffset = { id: event.pointerId, x: event.clientX - left, y: event.clientY - top };
    movePanel.setPointerCapture(event.pointerId);
  });
  window.addEventListener('pointermove', event => {
    if (dragOffset?.id !== event.pointerId) return;
    placePanel(event.clientX - dragOffset.x, event.clientY - dragOffset.y);
  }, true);
  const stopDrag = event => {
    if (dragOffset?.id === event.pointerId) dragOffset = null;
  };
  window.addEventListener('pointerup', stopDrag, true);
  window.addEventListener('pointercancel', stopDrag, true);
  movePanel.addEventListener('lostpointercapture', stopDrag);
  movePanel.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const { left, top } = host.getBoundingClientRect();
    placePanel(left + offset[0], top + offset[1]);
  });
  new ResizeObserver(keepPanelOnScreen).observe(host);
  window.addEventListener('resize', keepPanelOnScreen);
  window.addEventListener('keydown', event => {
    if (event.code !== 'KeyH' || !event.altKey || !event.shiftKey ||
        event.ctrlKey || event.metaKey || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) togglePanelVisibility();
  }, true);
  fast.addEventListener('change', () => {
    if (!run) return;
    run.fastOptIn = fast.checked;
    persistRun();
    document.documentElement.toggleAttribute(motionAttribute, Boolean(run.active && run.fastOptIn));
  });
  restock.addEventListener('change', () => {
    if (!run) return;
    run.restock = restock.checked;
    persistRun();
    if (run.active) step();
  });
  refreshMarketBtn.addEventListener('click', () => {
    document.dispatchEvent(new Event(refreshEvent));
    const opened = run ? Math.max(0, openedCount() - run.start) || 0 : 0;
    setStatus('已触发市场刷新', opened);
  });
  grantBtn.addEventListener('click', () => {
    const opened = run ? Math.max(0, openedCount() - run.start) || 0 : 0;
    if (byId('pouch')?.getAttribute('aria-busy') === 'true' ||
        byId('stage')?.matches('.opening, .swapping') ||
        document.body.classList.contains('chest-collecting') ||
        isVisible(byId('levelBlock'))) {
      return setStatus('请等当前结算完成后再发放', opened);
    }
    clearInterval(timer);
    timer = null;
    const [kind, packKey, rawCount] = grantPreset.value.split('|');
    const root = document.documentElement;
    root.setAttribute(grantReqAttr, JSON.stringify({ kind, packKey, count: Number(rawCount) }));
    document.dispatchEvent(new Event(grantEvent));
    const rawResult = root.getAttribute(grantResAttr);
    root.removeAttribute(grantResAttr);
    let result = null;
    try { result = rawResult ? JSON.parse(rawResult) : null; } catch {}
    if (!result?.ok) {
      if (run?.active) timer = setInterval(step, 150);
      return setStatus(result?.error || '发放失败', opened);
    }
    grantBtn.disabled = true;
    setStatus('正在发放并刷新', opened);
  });
  cards100bSave.mount(panel, panel.getElementById('manageSave'), {
    sync: cards100bSync,
    onOpen() {
      if (run?.active) {
        setActive(false);
        setStatus('已暂停', Math.max(0, openedCount() - run.start) || 0);
      }
    },
    beforeRestore() {
      if (view() !== 'home' || byId('pouch')?.getAttribute('aria-busy') === 'true' ||
          byId('stage')?.matches('.opening, .swapping') || document.body.classList.contains('chest-collecting') ||
          byId('dialog')?.open || isVisible(byId('levelDialog')) || isVisible(byId('levelBlock'))) {
        throw new Error('请先回到游戏主页并等当前结算完成');
      }
    },
    onRestored() {
      run = null;
      setActive(false);
    },
  });
  document.addEventListener('visibilitychange', step);

  if (run) {
    amount.value = run.limit;
    rarity.value = run.rarity;
    name.value = run.name;
    fast.checked = run.fastOptIn;
    restock.checked = run.restock;
    setActive(false);
    setStatus('已暂停', Math.max(0, openedCount() - run.start) || 0);
  }
})();
