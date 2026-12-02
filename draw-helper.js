(() => {
  'use strict';

  const panelId = 'draw-helper-100b';
  const byId = id => document.getElementById(id);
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
        bottom: max(82px, calc(env(safe-area-inset-bottom) + 64px));
        color-scheme: light;
        font: 14px/1.45 system-ui, sans-serif;
        color: #26201c;
      }
      details {
        width: max-content;
        max-width: calc(100vw - 32px);
        margin-left: auto;
        background: #fffbf3;
        border: 1px solid #dacbb9;
        border-radius: 12px;
        box-shadow: 0 4px 20px #30201633;
      }
      summary { padding: 8px 12px; cursor: pointer; font-weight: 650; }
      form {
        display: grid;
        gap: 10px;
        width: min(216px, calc(100vw - 56px));
        padding: 5px 12px 12px;
      }
      label { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      input, select, button { font: inherit; }
      input, select { box-sizing: border-box; width: 96px; min-height: 30px; }
      button {
        min-height: 34px;
        color: white;
        background: #733b27;
        border: 0;
        border-radius: 6px;
        cursor: pointer;
      }
      output { font-size: 12px; overflow-wrap: anywhere; }
    </style>
    <details>
      <summary>连抽助手</summary>
      <form>
        <label>开包数量 <input type="number" min="1" step="1" value="20" required></label>
        <label>遇到稀有卡 <select>
          <option value="UR">UR 时暂停</option>
          <option value="SSR">SSR 及以上时暂停</option>
          <option value="">继续开包</option>
        </select></label>
        <button type="submit">开始连抽</button>
        <output role="status">打开游戏主页后开始</output>
      </form>
    </details>`;
  document.body.append(host);

  const form = panel.querySelector('form');
  const summary = panel.querySelector('summary');
  const amount = form.querySelector('input');
  const stopAt = form.querySelector('select');
  const toggle = form.querySelector('button');
  const status = form.querySelector('output');
  let run = null;
  let timer = null;

  const isVisible = element => Boolean(element?.getClientRects().length);
  const canClick = element => isVisible(element) && !element.disabled &&
    element.getAttribute('aria-disabled') !== 'true' &&
    !element.closest('[hidden], [inert]') &&
    getComputedStyle(element).visibility === 'visible';

  function pause(message) {
    if (!run) return;
    clearInterval(timer);
    timer = null;
    status.textContent = `${message} · 已开 ${run.opened} 包`;
    run = null;
    summary.textContent = '连抽助手';
    toggle.textContent = '开始连抽';
    amount.disabled = stopAt.disabled = false;
  }

  function step() {
    if (document.hidden) return pause('页面切到后台');
    if (byId('dialog')?.open || isVisible(byId('levelDialog'))) return pause('请先处理游戏弹窗');
    if (document.body.classList.contains('chest-collecting')) return;

    const card = byId('personCard');
    if (isVisible(byId('resultView'))) {
      if (run.waitingForPack !== null) {
        run.waitingForPack = null;
        run.opened++;
        run.openedThisResult = true;
        status.textContent = `已开 ${run.opened} / ${run.limit} 包`;
      }
      const next = byId('againButton');
      if (!isVisible(next)) return pause('请回到游戏主页');
      if (!canClick(next) || next.closest('.waiting') || byId('cardStage')?.classList.contains('advancing')) return;

      const rarity = ['UR', 'SSR'].find(tier => card?.classList.contains(tier));
      if (run.openedThisResult && rarity && (run.stopAt === 'SSR' || run.stopAt === rarity)) {
        return pause(`抽到 ${rarity}`);
      }
      const progress = byId('resultProgress');
      const parts = isVisible(progress) ? progress.textContent.trim().split(/\s*\/\s*/).map(Number) : [];
      const hasMoreCards = parts.length === 2 && parts[0] < parts[1];
      if (run.opened >= run.limit && !hasMoreCards) return pause('已完成');
      next.click();
      return;
    }

    if (!isVisible(byId('homeView'))) return pause('请回到游戏主页');
    if (run.waitingForPack !== null) {
      if (performance.now() - run.waitingForPack > 12000) pause('卡包还未打开');
      return;
    }
    if (run.opened >= run.limit) return pause('已完成');
    const stage = byId('stage');
    if (stage?.classList.contains('no-packs')) return pause('卡包已用完');
    const pouch = byId('pouch');
    if (!canClick(pouch) || pouch.getAttribute('aria-busy') === 'true' ||
        stage?.matches('.opening, .swapping')) return;

    run.openedThisResult = false;
    run.waitingForPack = performance.now();
    pouch.click();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (run) return pause('已暂停');
    const limit = amount.valueAsNumber;
    if (!Number.isSafeInteger(limit) || limit < 1) {
      status.textContent = '请输入有效的开包数量';
      return;
    }
    run = { limit, stopAt: stopAt.value, opened: 0, waitingForPack: null, openedThisResult: false };
    status.textContent = `已开 0 / ${limit} 包`;
    summary.textContent = '连抽中';
    toggle.textContent = '暂停';
    amount.disabled = stopAt.disabled = true;
    timer = setInterval(step, 140);
    step();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause('页面切到后台');
  });
  document.addEventListener('pointerdown', event => {
    if (event.isTrusted && !event.composedPath().includes(host)) pause('已暂停');
  }, true);
  document.addEventListener('keydown', event => {
    if (event.isTrusted && (event.key === 'Enter' || event.key === ' ') &&
        !event.composedPath().includes(host)) pause('已暂停');
  }, true);
})();
