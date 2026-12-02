const cards100bSave = (() => {
  'use strict';

  const SAVE_KEY = 'human-archive-pixel-2';
  const FORMAT = '100bcards-save';
  const MAX_FILE_BYTES = 16 * 1024 * 1024;
  const cardKey = /^\d{1,12}:\d{1,4}$/;
  const counter = value => Number.isSafeInteger(value) && value >= 0;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const dates = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'short' });
  const numbers = new Intl.NumberFormat('zh-CN');

  function gameSave(raw) {
    let data;
    try { data = JSON.parse(raw); } catch {}
    if (!object(data) || !Array.isArray(data.keys) || !data.keys.every(key => typeof key === 'string' && cardKey.test(key)) ||
        !counter(data.draws) || (data.level != null && (!object(data.level) || !counter(data.level.lv) || data.level.lv < 1))) {
      throw new Error('无法识别这份 100B Cards 存档');
    }
    return data;
  }

  function snapshot(raw, createdAt = new Date().toISOString()) {
    if (raw === null) throw new Error('还没有游戏存档，请先在游戏中保存进度');
    return { format: FORMAT, version: 1, createdAt, save: gameSave(raw) };
  }

  function decode(text) {
    let backup;
    try { backup = JSON.parse(text); } catch { throw new Error('备份文件无法读取'); }
    if (backup?.format !== FORMAT) throw new Error('请选择 100B Cards 存档备份文件');
    if (backup.version !== 1) throw new Error('此备份格式暂不支持，请检查助手版本');
    if (typeof backup.createdAt !== 'string' || !Number.isFinite(Date.parse(backup.createdAt))) {
      throw new Error('备份时间无效');
    }
    gameSave(JSON.stringify(backup.save));
    return backup;
  }

  function describe(data, createdAt) {
    if (!data) return '无已保存的进度';
    const cards = numbers.format(new Set(data.keys).size);
    const draws = numbers.format(data.draws);
    const level = numbers.format(data.level?.lv ?? 1);
    const progress = `图鉴 ${cards} 张 · 开包 ${draws} 次 · ${level} 级`;
    return createdAt ? `${dates.format(new Date(createdAt))} · ${progress}` : progress;
  }

  function pageRequest(action, fields = {}) {
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      function receive(event) {
        let reply;
        try { reply = JSON.parse(event.detail); } catch { return; }
        if (reply?.id !== id) return;
        clearTimeout(timeout);
        document.removeEventListener('100bcards-helper:save-response', receive);
        if (reply.ok) resolve(reply.record);
        else reject(new Error(reply.error));
      }
      const timeout = action === 'recovery' ? setTimeout(() => {
        document.removeEventListener('100bcards-helper:save-response', receive);
        reject(new Error('游戏页面未响应，请刷新后再试'));
      }, 10000) : undefined;
      document.addEventListener('100bcards-helper:save-response', receive);
      document.dispatchEvent(new CustomEvent('100bcards-helper:save-request', {
        detail: JSON.stringify({ id, action, ...fields }),
      }));
    });
  }

  function download(backup) {
    const data = new Blob([JSON.stringify(backup), '\n'], { type: 'application/json' });
    if (data.size > MAX_FILE_BYTES) throw new Error('存档过大，无法生成可导入的备份');
    const url = URL.createObjectURL(data);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `100bcards-${backup.createdAt.replaceAll(':', '-').slice(0, 19)}Z.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function mount(panel, trigger, { sync, onOpen, beforeRestore, onRestored }) {
    const dialog = document.createElement('dialog');
    dialog.id = 'saveDialog';
    dialog.setAttribute('aria-labelledby', 'saveTitle');
    dialog.innerHTML = /* html */ `
      <style>
        #saveDialog {
          box-sizing: border-box;
          width: min(400px, calc(100vw - 28px));
          max-height: calc(100dvh - 28px);
          overflow: auto;
          padding: 16px;
          border: 1px solid #dacbb9;
          border-radius: 14px;
          background: #fffbf3;
          color: inherit;
          box-shadow: 0 12px 40px #30201640;
        }
        #saveDialog::backdrop { background: #21140d66; }
        #saveDialog header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        #saveDialog h2 { margin: 0; font-size: 17px; }
        #saveDialog h3 { margin: 12px 0 6px; font-size: 13px; }
        #saveDialog button { padding: 5px 10px; }
        #saveDialog button:disabled { opacity: .55; cursor: default; }
        #saveDialog [hidden] { display: none; }
        #saveDialog .save-close { flex: none; min-height: 30px; }
        #saveDialog p { margin: 8px 0; }
        #saveDialog dl { margin: 8px 0 12px; }
        #saveDialog dt { margin-top: 6px; font-weight: 650; }
        #saveDialog dd { margin: 2px 0 0; }
        #saveDialog [data-save="recovery"] { margin-top: 12px; }
        #saveDialog .save-status { display: block; margin-top: 10px; }
        #saveDialog .save-status:empty { display: none; }
      </style>
      <header>
        <h2 id="saveTitle">存档管理</h2>
        <button type="button" class="secondary save-close" data-save="close" autofocus>关闭</button>
      </header>
      <section data-save="menu">
        <h3>备份文件</h3>
        <div class="actions">
          <button type="button" data-save="export">导出备份</button>
          <button type="button" class="secondary" data-save="import">导入备份</button>
        </div>
        <input type="file" accept=".json,application/json" data-save="file" hidden>
        ${sync ? `<h3>浏览器同步</h3>
        <div class="actions">
          <button type="button" class="secondary" data-save="upload">保存同步备份</button>
          <button type="button" class="secondary" data-save="cloud">查看同步备份</button>
        </div>` : ''}
        <div class="actions" data-save="recovery" hidden>
          <button type="button" class="secondary" data-save="undo">查看恢复前备份</button>
        </div>
      </section>
      <section data-save="preview" hidden>
        <dl>
          <dt data-save="incomingLabel"></dt><dd data-save="incoming"></dd>
          <dt data-save="currentLabel"></dt><dd data-save="current"></dd>
        </dl>
        <p data-save="warning"></p>
        <div class="actions">
          <button type="button" class="secondary" data-save="back">返回</button>
          <button type="button" data-save="confirm"></button>
        </div>
      </section>
      <output class="save-status" data-save="status" role="status"></output>`;
    panel.append(dialog);

    const control = name => dialog.querySelector(`[data-save="${name}"]`);
    const menu = control('menu');
    const preview = control('preview');
    const file = control('file');
    const status = control('status');
    const confirm = control('confirm');
    let busy = false;
    let recoveryReady = false;
    let pending;
    let undo;

    function showMenu() {
      pending = null;
      menu.hidden = false;
      preview.hidden = true;
      status.textContent = '';
    }

    function showPreview(next) {
      pending = next;
      const { incoming, current, upload, syncError } = next;
      control('incomingLabel').textContent = upload ? '本机存档' : next.source;
      control('incoming').textContent = describe(incoming.save, incoming.createdAt);
      control('currentLabel').textContent = upload ? '已有同步备份' : '当前本机存档';
      control('current').textContent = syncError || (current ? describe(current.save, current.createdAt) :
        upload ? '暂无备份' : describe(null));
      control('warning').textContent = upload ?
        (current || syncError ? '此操作会替换已有的同步备份。' : '') + '同步备份可能包含在游戏中输入的姓名。' :
        '恢复会覆盖本机进度并刷新页面。恢复前的存档会保留在这台设备。';
      confirm.textContent = upload ? '确认保存' : '确认恢复';
      status.textContent = '';
      menu.hidden = true;
      preview.hidden = false;
      control('back').focus();
    }

    function previewRestore(incoming, source) {
      const expected = localStorage.getItem(SAVE_KEY);
      let current;
      try { if (expected !== null) current = { save: gameSave(expected) }; } catch {}
      showPreview({ incoming, source, current, expected });
      if (expected !== null && !current) control('current').textContent = '现有存档无法读取';
    }

    function action(name, handler) {
      control(name).addEventListener('click', event => {
        if (event.isTrusted) void perform(handler);
      });
    }

    async function perform(handler) {
      if (busy) return;
      busy = true;
      dialog.setAttribute('aria-busy', 'true');
      const focused = panel.activeElement;
      for (const button of dialog.querySelectorAll('button')) button.disabled = true;
      try {
        await handler();
      } catch (error) {
        status.textContent = error.message || '操作失败，请重试';
      } finally {
        busy = false;
        dialog.removeAttribute('aria-busy');
        for (const button of dialog.querySelectorAll('button')) button.disabled = false;
        if (dialog.open) {
          const target = focused?.closest('[hidden]') ? (preview.hidden ? control('close') : control('back')) : focused;
          target?.focus();
        }
      }
    }

    trigger.addEventListener('click', event => {
      if (!event.isTrusted || dialog.open) return;
      onOpen();
      showMenu();
      dialog.showModal();
      void perform(async () => {
        recoveryReady = false;
        control('recovery').hidden = true;
        undo = await pageRequest('recovery');
        recoveryReady = true;
        control('recovery').hidden = !undo;
      });
    });
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    action('close', () => dialog.close());
    action('back', showMenu);
    action('export', () => {
      download(snapshot(localStorage.getItem(SAVE_KEY)));
      status.textContent = '已开始下载，可在新设备导入此文件';
    });
    control('import').addEventListener('click', event => { if (event.isTrusted) file.click(); });
    file.addEventListener('change', () => {
      const selected = file.files[0];
      file.value = '';
      if (!selected) return;
      void perform(async () => {
        if (selected.size > MAX_FILE_BYTES) throw new Error('备份文件过大');
        previewRestore(decode(await selected.text()), '文件备份');
      });
    });
    action('undo', () => previewRestore(
      undo.raw === null ? { save: null, createdAt: undo.createdAt } : snapshot(undo.raw, undo.createdAt),
      '恢复前的本机备份',
    ));
    if (sync) {
      action('cloud', async () => {
        status.textContent = '正在读取同步备份…';
        const backup = await sync.read();
        if (!backup) throw new Error('此设备暂未收到备份，请检查浏览器同步设置后重试');
        if (backup.error) throw new Error(backup.error);
        previewRestore(backup.snapshot, '浏览器同步备份');
      });
      action('upload', async () => {
        const incoming = snapshot(localStorage.getItem(SAVE_KEY));
        status.textContent = '正在检查同步备份…';
        const current = await sync.read();
        showPreview({
          incoming, current: current?.snapshot, syncError: current?.error, upload: true, expected: current?.id ?? null,
        });
      });
    }
    action('confirm', async () => {
      const { incoming, expected, upload, source } = pending;
      if (upload) {
        status.textContent = '正在保存…';
        try {
          await sync.write(incoming, expected);
        } catch (error) {
          if (error.code === 'sync-capacity') showMenu();
          throw error;
        }
        showMenu();
        status.textContent = '已保存到浏览器同步存储，请在另一台设备查看';
        return;
      }
      if (!recoveryReady) throw new Error('无法安全保存恢复前的存档，请刷新页面后再试');
      beforeRestore();
      status.textContent = '正在恢复…';
      try {
        await pageRequest('restore', { expected, raw: incoming.save === null ? null : JSON.stringify(incoming.save) });
      } catch (error) {
        if (localStorage.getItem(SAVE_KEY) !== expected) previewRestore(incoming, source);
        throw error;
      }
      onRestored();
      status.textContent = '已恢复，正在刷新…';
    });
  }

  return { mount, decode, maxBytes: MAX_FILE_BYTES };
})();
