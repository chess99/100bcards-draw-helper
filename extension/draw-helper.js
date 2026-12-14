(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const panelId = 'draw-helper-100b';
  const offline = location.protocol === 'chrome-extension:';
  if ((!offline && location.origin !== 'https://100bcards.com') || byId(panelId) || !byId('pouch')) return;

  const ICONS = {
    save: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3.5h9l3 3v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1Z"/><path d="M6.5 3.5v4.5h6V3.5"/><path d="M6.5 17.5v-5h7v5"/></svg>',
    minimize: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4.5 10.5h11"/></svg>',
    hide: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 10s2.8-4.8 7.5-4.8 7.5 4.8 7.5 4.8-2.8 4.8-7.5 4.8S2.5 10 2.5 10Z"/><circle cx="10" cy="10" r="2.2"/><path d="M3.5 16.5 16.5 3.5"/></svg>',
    play: '<svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M6 4.2 15.5 10 6 15.8V4.2Z"/></svg>',
    pause: '<svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="5" y="4.5" width="3.5" height="11" rx="1"/><rect x="11.5" y="4.5" width="3.5" height="11" rx="1"/></svg>',
    expand: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5.5 12 4.5-4.5 4.5 4.5"/></svg>',
  };

  const host = document.createElement('div');
  host.id = panelId;
  const panel = host.attachShadow({ mode: 'open' });
  panel.innerHTML = /* html */ `
    <style>
      :host {
        all: initial;
        position: fixed;
        inset: 0;
        z-index: 1000;
        pointer-events: none;
        color-scheme: light;
        font: 13.5px/1.45 system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
        color: #26201c;
      }
      [hidden] { display: none !important; }
      *, *::before, *::after { box-sizing: border-box; }
      input, select, button { font: inherit; color: inherit; }

      .panel-shell {
        position: fixed;
        pointer-events: auto;
        background: #fffbf3;
        border: 1px solid #dacbb9;
        border-radius: 14px;
        box-shadow: 0 8px 28px rgba(48, 32, 22, 0.22);
        user-select: none;
        transition: box-shadow 0.16s ease;
      }
      .panel-shell.is-pill { border-radius: 999px; }
      .panel-shell.dragging {
        box-shadow: 0 14px 36px rgba(48, 32, 22, 0.30);
        opacity: 0.96;
      }

      .expanded-view {
        width: min(264px, calc(100vw - 24px));
        display: flex;
        flex-direction: column;
      }

      .panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 8px 8px 8px 12px;
        border-bottom: 1px solid #eee2d3;
        border-radius: 14px 14px 0 0;
        background: #fbf3e7;
        cursor: grab;
        touch-action: none;
        outline: none;
      }
      .panel-header:active, .panel-shell.dragging .panel-header,
      .pill-view:active, .panel-shell.dragging .pill-view { cursor: grabbing; }
      .panel-header:focus-visible, .pill-view:focus-visible,
      .icon-btn:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible {
        outline: 2px solid #9d5238;
        outline-offset: 2px;
      }

      .title-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .title-text {
        font-weight: 700;
        font-size: 13.5px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .status-dot {
        flex: none;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #a79380;
        transition: background-color 0.2s ease;
      }
      .panel-shell[data-state="active"] .status-dot {
        background: #2e8b57;
        box-shadow: 0 0 0 3px rgba(46, 139, 87, 0.22);
        animation: pulse-dot 1.6s ease-in-out infinite;
      }
      .panel-shell[data-state="paused"] .status-dot {
        background: #c97a16;
        box-shadow: 0 0 0 3px rgba(201, 122, 22, 0.2);
      }
      @keyframes pulse-dot {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.18); opacity: 0.78; }
      }

      .header-tools { display: flex; align-items: center; gap: 2px; flex: none; }
      .icon-btn {
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        min-height: 28px;
        padding: 0;
        flex: none;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: #5a3c2c;
        cursor: pointer;
      }
      .icon-btn:hover { background: #ecdecb; color: #3d2418; }

      form {
        display: grid;
        gap: 10px;
        padding: 10px 12px 11px;
        max-height: calc(100dvh - 108px);
        overflow-y: auto;
        user-select: text;
      }
      .status-bar {
        display: block;
        padding: 6px 9px;
        border-radius: 8px;
        background: #f5ebdc;
        border: 1px solid #eadcc9;
        font-size: 12px;
        color: #4d3527;
        overflow-wrap: anywhere;
      }

      .actions { display: flex; gap: 6px; }
      button.primary, button.secondary {
        flex: 1;
        min-height: 34px;
        padding: 0 10px;
        border: 0;
        border-radius: 8px;
        font-weight: 600;
        cursor: pointer;
        transition: filter 0.12s ease, background-color 0.12s ease;
      }
      button.primary { color: #fff; background: #733b27; }
      button.primary:hover:not(:disabled) { background: #623120; }
      button.secondary { color: #573323; background: #f0e5d7; }
      button.secondary:hover:not(:disabled) { background: #e6d7c3; }
      button:disabled { opacity: 0.55; cursor: not-allowed; }
      #end { flex: 0 0 60px; }

      .section {
        display: grid;
        gap: 7px;
        padding-top: 8px;
        border-top: 1px solid #eee2d3;
      }
      label.field {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 13px;
      }
      label.field input, label.field select {
        width: 128px;
        min-height: 30px;
        padding: 3px 7px;
        border: 1px solid #d7c7b4;
        border-radius: 7px;
        background: #fffdf9;
      }
      label.field input:disabled, label.field select:disabled {
        background: #f3ece2;
        color: #7c6b5d;
      }

      label.switch-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 13px;
        cursor: pointer;
      }
      input.switch {
        appearance: none;
        position: relative;
        flex: none;
        width: 36px;
        height: 20px;
        margin: 0;
        border-radius: 999px;
        background: #d7c7b4;
        cursor: pointer;
        transition: background-color 0.18s ease;
      }
      input.switch::after {
        content: '';
        position: absolute;
        top: 2px;
        left: 2px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #fffdf9;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
        transition: transform 0.18s ease;
      }
      input.switch:checked { background: #733b27; }
      input.switch:checked::after { transform: translateX(16px); }

      .grant-row { display: flex; gap: 6px; }
      .grant-row select {
        flex: 1;
        min-width: 0;
        min-height: 32px;
        padding: 3px 6px;
        border: 1px solid #d7c7b4;
        border-radius: 7px;
        background: #fffdf9;
      }
      .grant-row button { flex: 0 0 60px; min-height: 32px; }

      .footer-hint {
        font-size: 11px;
        color: #846f5e;
        text-align: center;
        letter-spacing: 0.01em;
      }

      .pill-view {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 5px 6px 5px 11px;
        border-radius: 999px;
        background: #fffbf3;
        cursor: grab;
        touch-action: none;
        outline: none;
      }
      .pill-label {
        font-weight: 700;
        font-size: 13px;
        white-space: nowrap;
        padding-right: 2px;
      }
      .pill-btn {
        width: 26px;
        height: 26px;
        min-height: 26px;
        border-radius: 50%;
        background: #f0e5d7;
      }
      .pill-btn:hover { background: #e3d2bd; }
      .pill-btn.play { background: #733b27; color: #fff; }
      .pill-btn.play:hover { background: #623120; }

      .toast {
        position: fixed;
        left: 50%;
        bottom: max(20px, env(safe-area-inset-bottom));
        transform: translateX(-50%);
        pointer-events: none;
        padding: 8px 14px;
        border-radius: 999px;
        background: rgba(46, 31, 23, 0.93);
        color: #fffbf3;
        font-size: 12.5px;
        font-weight: 500;
        box-shadow: 0 6px 20px rgba(30, 18, 12, 0.28);
        max-width: calc(100vw - 32px);
        text-align: center;
      }
    </style>

    <div class="panel-shell" id="panelShell" data-state="idle">
      <div class="expanded-view" id="expandedView">
        <div class="panel-header" id="panelHeader" tabindex="0" role="region" aria-label="连抽助手标题栏（可拖动或双击收起）">
          <div class="title-wrap">
            <span class="status-dot" aria-hidden="true"></span>
            <span class="title-text" id="panelTitle">连抽助手</span>
          </div>
          <div class="header-tools">
            <button type="button" class="icon-btn" id="manageSave" data-no-drag aria-label="存档管理" title="存档管理">${ICONS.save}</button>
            <button type="button" class="icon-btn" id="hidePanel" data-no-drag aria-label="隐藏连抽助手" aria-keyshortcuts="Alt+H" title="隐藏面板（Alt+H）">${ICONS.hide}</button>
            <button type="button" class="icon-btn" id="collapsePanel" data-no-drag aria-label="收起为悬浮条" title="收起为悬浮条（双击标题栏）">${ICONS.minimize}</button>
          </div>
        </div>
        <form>
          <output class="status-bar" id="statusBar" role="status">开包上限填 0 可持续连抽</output>
          <div class="actions">
            <button type="submit" class="primary" title="开始或暂停连抽（Alt+S）">开始连抽</button>
            <button type="button" id="end" class="secondary" hidden>结束</button>
          </div>
          <div class="section">
            <label class="field">开包上限 <input id="amount" type="number" min="0" step="1" value="0" title="0 表示不限" required></label>
            <label class="field">遇到稀有卡 <select id="rarity">
              <option value="">继续开包</option>
              <option value="UR" selected>UR 时暂停</option>
              <option value="SSR">SSR 及以上时暂停</option>
            </select></label>
            <label class="field">姓名包用名 <input id="name" maxlength="20" placeholder="留空则跳过"></label>
            <label class="switch-row"><span>简化动画</span><input id="fast" class="switch" type="checkbox" checked></label>
            <label class="switch-row"><span>自动刷新市场</span><input id="restock" class="switch" type="checkbox" checked></label>
          </div>
          <div class="section">
            <button type="button" id="refreshMarket" class="secondary" title="立即刷新市场（Alt+R）">立即刷新市场</button>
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
          </div>
          <div class="footer-hint">Alt+H 显隐 · Alt+S 启停 · 拖标题栏移位</div>
        </form>
      </div>

      <div class="pill-view" id="pillView" tabindex="0" role="button" aria-label="展开连抽助手面板" hidden>
        <span class="status-dot" aria-hidden="true"></span>
        <span class="pill-label" id="pillLabel">连抽助手</span>
        <button type="button" class="icon-btn pill-btn play" id="pillToggle" data-no-drag aria-label="开始或暂停连抽" title="开始或暂停（Alt+S）">${ICONS.play}</button>
        <button type="button" class="icon-btn pill-btn" id="pillExpand" data-no-drag aria-label="展开面板" title="展开面板">${ICONS.expand}</button>
      </div>
    </div>

    <div class="toast" id="toast" role="status" aria-live="polite" hidden></div>`;
  document.body.append(host);

  const panelShell = panel.getElementById('panelShell');
  const expandedView = panel.getElementById('expandedView');
  const pillView = panel.getElementById('pillView');
  const panelHeader = panel.getElementById('panelHeader');
  const panelTitle = panel.getElementById('panelTitle');
  const pillLabel = panel.getElementById('pillLabel');
  const pillToggle = panel.getElementById('pillToggle');
  const pillExpand = panel.getElementById('pillExpand');
  const collapsePanel = panel.getElementById('collapsePanel');
  const hidePanel = panel.getElementById('hidePanel');
  const toastEl = panel.getElementById('toast');

  const form = panel.querySelector('form');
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
  const status = panel.getElementById('statusBar');

  const sessionKey = '100bcards-draw-helper:run:v1';
  const uiKey = '100bcards-draw-helper:ui:v2';
  const refreshEvent = '100bcards-helper:refresh-market';
  const grantEvent = '100bcards-helper:grant';
  const grantReqAttr = 'data-100bcards-helper-grant';
  const grantResAttr = 'data-100bcards-helper-grant-result';
  const motionAttribute = 'data-100bcards-helper-fast';
  const looksLikeNamePack = key => /^(past|namesake):/.test(key ?? '');
  const hasExtensionAction = Boolean(globalThis.chrome?.runtime?.id);
  const MARGIN = 12;
  const DEFAULT_POS = { anchorX: 'right', anchorY: 'bottom', offsetX: 16, offsetY: 82 };

  let run = restoreRun();
  let uiState = restoreUiState();
  let timer = null;
  let toastTimer = 0;
  let currentView = null;
  let homeReadyAt = 0;
  let drawRetryAt = 0;
  let marketReturnAt = 0;
  let restockRetryAt = 0;
  let requestedMarket = false;
  let skippedNamePack = false;
  let ignoreRarityOn = null;
  let dragState = null;
  let justDragged = false;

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

  function restoreUiState() {
    try {
      const saved = JSON.parse(localStorage.getItem(uiKey));
      if (saved && typeof saved === 'object') {
        const anchorX = saved.anchorX === 'left' ? 'left' : 'right';
        const anchorY = saved.anchorY === 'top' ? 'top' : 'bottom';
        const offsetX = Number.isFinite(saved.offsetX) ? Math.max(MARGIN, saved.offsetX) : DEFAULT_POS.offsetX;
        const offsetY = Number.isFinite(saved.offsetY) ? Math.max(MARGIN, saved.offsetY) : DEFAULT_POS.offsetY;
        return { collapsed: saved.collapsed === true, anchorX, anchorY, offsetX, offsetY, customPos: saved.customPos === true };
      }
    } catch {}
    return { collapsed: false, ...DEFAULT_POS, customPos: false };
  }

  function persistUiState() {
    try {
      if (!uiState.collapsed && !uiState.customPos) {
        localStorage.removeItem(uiKey);
      } else {
        localStorage.setItem(uiKey, JSON.stringify(uiState));
      }
    } catch {}
  }

  function showToast(message) {
    if (!message) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2800);
  }

  function viewportBounds() {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const { width, height } = panelShell.getBoundingClientRect();
    return {
      vw,
      vh,
      width,
      height,
      maxX: Math.max(MARGIN, vw - width - MARGIN),
      maxY: Math.max(MARGIN, vh - height - MARGIN),
    };
  }

  function applyAnchoredPosition() {
    if (panelShell.hidden) return;
    const { maxX, maxY } = viewportBounds();
    const x = Math.max(MARGIN, Math.min(uiState.offsetX, maxX));
    const y = Math.max(MARGIN, Math.min(uiState.offsetY, maxY));
    uiState.offsetX = x;
    uiState.offsetY = y;

    panelShell.style.left = uiState.anchorX === 'left' ? `${x}px` : 'auto';
    panelShell.style.right = uiState.anchorX === 'right' ? `${x}px` : 'auto';
    panelShell.style.top = uiState.anchorY === 'top' ? `${y}px` : 'auto';
    panelShell.style.bottom = uiState.anchorY === 'bottom' ? `${y}px` : 'auto';
  }

  function setFloatingPosition(left, top) {
    const { vw, vh, width, height } = viewportBounds();
    const maxLeft = Math.max(MARGIN, vw - width - MARGIN);
    const maxTop = Math.max(MARGIN, vh - height - MARGIN);
    const clampedLeft = Math.max(MARGIN, Math.min(left, maxLeft));
    const clampedTop = Math.max(MARGIN, Math.min(top, maxTop));
    panelShell.style.left = `${clampedLeft}px`;
    panelShell.style.top = `${clampedTop}px`;
    panelShell.style.right = 'auto';
    panelShell.style.bottom = 'auto';
    return { left: clampedLeft, top: clampedTop };
  }

  function commitQuadrantFromRect(rect) {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    uiState.anchorX = centerX < vw / 2 ? 'left' : 'right';
    uiState.anchorY = centerY < vh / 2 ? 'top' : 'bottom';
    uiState.offsetX = uiState.anchorX === 'left' ? rect.left : vw - rect.right;
    uiState.offsetY = uiState.anchorY === 'top' ? rect.top : vh - rect.bottom;
    uiState.customPos = true;
    applyAnchoredPosition();
    persistUiState();
  }

  function setCollapsed(collapsed) {
    const oldToggle = uiState.collapsed ? pillExpand : collapsePanel;
    const oldView = uiState.collapsed ? pillView : panelHeader;
    const previous = collapsed !== uiState.collapsed ? oldToggle.getBoundingClientRect() : null;
    const transferFocus = panel.activeElement === oldToggle || panel.activeElement === oldView;

    uiState.collapsed = collapsed;
    expandedView.hidden = collapsed;
    pillView.hidden = !collapsed;
    panelShell.classList.toggle('is-pill', collapsed);

    const newToggle = collapsed ? pillExpand : collapsePanel;
    if (previous?.width) {
      const current = newToggle.getBoundingClientRect();
      const dx = previous.left + previous.width / 2 - current.left - current.width / 2;
      const dy = previous.top + previous.height / 2 - current.top - current.height / 2;
      uiState.offsetX += uiState.anchorX === 'left' ? dx : -dx;
      uiState.offsetY += uiState.anchorY === 'top' ? dy : -dy;
    }

    applyAnchoredPosition();
    persistUiState();
    if (previous?.width && transferFocus) newToggle.focus({ preventScroll: true });
  }

  function togglePanelVisibility() {
    panelShell.hidden = !panelShell.hidden;
    if (panelShell.hidden) {
      showToast(`连抽助手已隐藏 · 按 Alt+H${hasExtensionAction ? ' 或点扩展图标' : ''}恢复`);
    } else {
      toastEl.hidden = true;
      clearTimeout(toastTimer);
      applyAnchoredPosition();
    }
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

  function updateVisualState(opened = 0) {
    const state = run?.active ? 'active' : run ? 'paused' : 'idle';
    const heading = run?.active ? `连抽中 · ${opened}` : run ? `已暂停 · ${opened}` : '连抽助手';
    if (panelShell.dataset.state !== state) panelShell.dataset.state = state;
    if (panelTitle.textContent !== heading) panelTitle.textContent = heading;
    if (pillLabel.textContent !== heading) pillLabel.textContent = heading;
    pillToggle.innerHTML = run?.active ? ICONS.pause : ICONS.play;
    pillToggle.setAttribute('aria-label', run?.active ? '暂停连抽' : run ? '继续连抽' : '开始连抽');
  }

  function setStatus(message, opened = 0) {
    const progress = run?.limit ? `已开 ${opened} / ${run.limit} 包` : `已开 ${opened} 包`;
    const text = message ? `${message} · ${progress}` : progress;
    if (status.textContent !== text) status.textContent = text;
    updateVisualState(opened);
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
    updateVisualState(run ? Math.max(0, openedCount() - run.start) || 0 : 0);
  }

  function finish(message, opened) {
    setStatus(message, opened);
    run = null;
    setActive(false);
    updateVisualState(opened);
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

  function toggleAutoDraw(notifyIfHidden = false) {
    if (run?.active) {
      setActive(false);
      setStatus('已暂停', Math.max(0, openedCount() - run.start) || 0);
      if (notifyIfHidden && panelShell.hidden) showToast('连抽已暂停');
      return;
    }
    if (!run) {
      const limit = amount.valueAsNumber;
      const start = openedCount();
      if (!Number.isSafeInteger(limit) || limit < 0) {
        setStatus('请输入有效的开包上限');
        if (notifyIfHidden && panelShell.hidden) showToast('请输入有效的开包上限');
        return;
      }
      if (!Number.isSafeInteger(start) || start < 0) {
        setStatus('等待游戏载入');
        if (notifyIfHidden && panelShell.hidden) showToast('等待游戏载入');
        return;
      }
      run = { start, limit, rarity: rarity.value, name: name.value.trim(), fastOptIn: fast.checked, restock: restock.checked, active: true };
    }
    ignoreRarityOn = byId('personName') ?? byId('personCard');
    setActive(true);
    if (notifyIfHidden && panelShell.hidden) showToast('连抽已开始');
    step();
  }

  function triggerManualRefresh(notifyIfHidden = false) {
    document.dispatchEvent(new Event(refreshEvent));
    const opened = run ? Math.max(0, openedCount() - run.start) || 0 : 0;
    setStatus('已触发市场刷新', opened);
    if (notifyIfHidden && panelShell.hidden) showToast('已触发市场刷新');
  }

  function bindDragHandle(handle) {
    handle.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || event.target.closest('[data-no-drag]')) return;
      const rect = panelShell.getBoundingClientRect();
      dragState = {
        handle,
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startLeft: rect.left,
        startTop: rect.top,
        moved: false,
      };
      handle.setPointerCapture?.(event.pointerId);
    });

    handle.addEventListener('keydown', event => {
      if (event.key === 'Home') {
        event.preventDefault();
        Object.assign(uiState, DEFAULT_POS, { customPos: false });
        applyAnchoredPosition();
        persistUiState();
        showToast('面板位置已重置');
        return;
      }
      const stepPx = event.shiftKey ? 48 : 16;
      const offsets = { ArrowLeft: [-stepPx, 0], ArrowRight: [stepPx, 0], ArrowUp: [0, -stepPx], ArrowDown: [0, stepPx] };
      const offset = offsets[event.key];
      if (!offset) return;
      event.preventDefault();
      const rect = panelShell.getBoundingClientRect();
      setFloatingPosition(rect.left + offset[0], rect.top + offset[1]);
      commitQuadrantFromRect(panelShell.getBoundingClientRect());
    });
  }

  bindDragHandle(panelHeader);
  bindDragHandle(pillView);

  window.addEventListener('pointermove', event => {
    if (dragState?.id !== event.pointerId) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (!dragState.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      dragState.moved = true;
      panelShell.classList.add('dragging');
    }
    setFloatingPosition(dragState.startLeft + dx, dragState.startTop + dy);
  }, true);

  const stopDrag = event => {
    if (dragState?.id !== event.pointerId) return;
    const wasMoved = dragState.moved;
    dragState = null;
    panelShell.classList.remove('dragging');
    if (wasMoved) {
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 0);
      commitQuadrantFromRect(panelShell.getBoundingClientRect());
    }
  };
  window.addEventListener('pointerup', stopDrag, true);
  window.addEventListener('pointercancel', stopDrag, true);
  panelHeader.addEventListener('lostpointercapture', stopDrag);
  pillView.addEventListener('lostpointercapture', stopDrag);

  panelHeader.addEventListener('dblclick', event => {
    if (event.target.closest('[data-no-drag]')) return;
    setCollapsed(true);
  });
  collapsePanel.addEventListener('click', () => setCollapsed(true));
  hidePanel.addEventListener('click', togglePanelVisibility);
  pillExpand.addEventListener('click', () => setCollapsed(false));
  pillToggle.addEventListener('click', () => toggleAutoDraw(false));
  pillView.addEventListener('click', event => {
    if (justDragged || event.target.closest('[data-no-drag]')) return;
    setCollapsed(false);
  });
  pillView.addEventListener('keydown', event => {
    if (event.target === pillView && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      setCollapsed(false);
    }
  });

  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(applyAnchoredPosition).observe(panelShell);
  }
  window.addEventListener('resize', applyAnchoredPosition);

  function getDeepActiveElement() {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active;
  }

  function isEditableElement(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    return ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
  }

  window.addEventListener('keydown', event => {
    if (event.isComposing || event.repeat) return;
    if (panel.getElementById('saveDialog')?.open) return;

    if (event.code === 'KeyH' && event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      togglePanelVisibility();
      return;
    }

    if (isEditableElement(getDeepActiveElement())) return;

    if (event.code === 'KeyS' && event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      toggleAutoDraw(true);
      return;
    }

    if (event.code === 'KeyR' && event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      triggerManualRefresh(true);
    }
  }, true);

  globalThis.chrome?.runtime?.onMessage?.addListener(message => {
    if (message?.type === '100bcards-helper:toggle-visibility') {
      if (panel.getElementById('saveDialog')?.open) return;
      chrome.tabs.getCurrent().then(tab => {
        if (message.tabId === tab?.id) togglePanelVisibility();
      });
    }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    toggleAutoDraw(false);
  });
  end.addEventListener('click', () => {
    if (run) finish('已结束', Math.max(0, openedCount() - run.start) || 0);
  });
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
  refreshMarketBtn.addEventListener('click', () => triggerManualRefresh(false));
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

  function restoreBlockReason() {
    if (view() === 'result' || byId('pouch')?.getAttribute('aria-busy') === 'true' ||
        byId('stage')?.matches('.opening, .swapping') || document.body.classList.contains('chest-collecting') ||
        byId('dialog')?.open || isVisible(byId('levelDialog')) || isVisible(byId('levelBlock'))) {
      return '请先结束当前开包或结算动画后再恢复';
    }
    return '';
  }

  const saveTriggers = [panel.getElementById('manageSave')];
  if (offline) saveTriggers.push(byId('dataButton'));
  cards100bSave.mount(panel, saveTriggers, {
    sync: cards100bSync,
    onOpen() {
      if (run?.active) {
        setActive(false);
        setStatus('已暂停', Math.max(0, openedCount() - run.start) || 0);
      }
    },
    checkRestoreReady: restoreBlockReason,
    beforeRestore() {
      const reason = restoreBlockReason();
      if (reason) throw new Error(reason);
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
  } else {
    updateVisualState(0);
  }
  if (offline && !run && !openedCount()) {
    status.textContent = '点击存档图标，导入或恢复旧进度';
  }
  setCollapsed(uiState.collapsed);
})();
