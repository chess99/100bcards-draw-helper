const cards100bSave = (() => {
  'use strict';

  const SAVE_KEY = 'human-archive-pixel-2';
  const FORMAT = '100bcards-save';
  const MAX_FILE_BYTES = 16 * 1024 * 1024;
  const cardKey = /^\d{1,12}:\d{1,4}$/;
  const counter = value => Number.isSafeInteger(value) && value >= 0;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const dates = new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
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

  function decode(text, allowGameFile = false) {
    let backup;
    try { backup = JSON.parse(text); } catch { throw new Error('备份文件无法读取'); }
    if (allowGameFile && object(backup) && !('format' in backup)) {
      if (backup.app === '1in100billion' && backup.kind === 'save' && backup.v === 1) {
        backup = { format: FORMAT, version: 1, createdAt: backup.exported, save: backup.data };
      } else {
        return { save: gameSave(text) };
      }
    }
    if (backup?.format !== FORMAT) throw new Error('请选择 100B Cards 存档备份文件');
    if (backup.version !== 1) throw new Error('此备份格式暂不支持，请检查助手版本');
    if (typeof backup.createdAt !== 'string' || !Number.isFinite(Date.parse(backup.createdAt))) {
      throw new Error('备份时间无效');
    }
    gameSave(JSON.stringify(backup.save));
    return backup;
  }

  function statsOf(data) {
    if (!data) return null;
    return {
      cards: new Set(data.keys).size,
      draws: data.draws,
      level: data.level?.lv ?? 1,
    };
  }

  const formatKiB = bytes => Number.isFinite(bytes) ? `${(bytes / 1024).toFixed(1)} KiB` : '';

  function describe(data, createdAt) {
    const s = statsOf(data);
    if (!s) return createdAt ? `${dates.format(new Date(createdAt))} · 空存档` : '暂无本机进度';
    const progress = `图鉴 ${numbers.format(s.cards)} 张 · 开包 ${numbers.format(s.draws)} 次 · ${numbers.format(s.level)} 级`;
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
      const timeout = ['recovery', 'classify'].includes(action) ? setTimeout(() => {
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

  function mount(panel, triggers, { sync, onOpen, checkRestoreReady, beforeRestore, onRestored }) {
    const dialog = document.createElement('dialog');
    dialog.id = 'saveDialog';
    dialog.setAttribute('aria-labelledby', 'saveTitle');
    dialog.innerHTML = /* html */ `
      <style>
        #saveDialog {
          box-sizing: border-box;
          pointer-events: auto;
          width: min(430px, calc(100vw - 24px));
          max-height: calc(100dvh - 24px);
          overflow: auto;
          padding: 0;
          border: 1px solid #dacbb9;
          border-radius: 14px;
          background: #fffbf3;
          color: #26201c;
          box-shadow: 0 14px 44px rgba(48, 32, 22, 0.28);
          font: 13.5px/1.45 system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
        }
        #saveDialog::backdrop { background: rgba(33, 20, 13, 0.45); backdrop-filter: blur(2px); }
        #saveDialog.drop-active { border-color: #733b27; box-shadow: 0 0 0 3px rgba(115, 59, 39, 0.25), 0 14px 44px rgba(48, 32, 22, 0.28); }
        #saveDialog [hidden] { display: none !important; }
        #saveDialog *, #saveDialog *::before, #saveDialog *::after { box-sizing: border-box; }
        .save-inner { padding: 14px 16px 16px; display: grid; gap: 12px; }
        .save-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .save-head h2 { margin: 0; font-size: 16px; font-weight: 700; }
        .save-close {
          display: grid;
          place-items: center;
          width: 30px;
          height: 30px;
          flex: none;
          border: 0;
          border-radius: 8px;
          background: #f0e5d7;
          color: #573323;
          font-size: 18px;
          line-height: 1;
          cursor: pointer;
        }
        .save-close:hover:not(:disabled) { background: #e6d7c3; }
        .save-card {
          display: grid;
          gap: 8px;
          padding: 11px 12px;
          border-radius: 10px;
          border: 1px solid #e5d7c5;
          background: #f8f1e6;
        }
        .save-card-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .save-card h3 { margin: 0; font-size: 13px; font-weight: 700; color: #4d3527; }
        .save-meta { margin: 0; font-size: 12.5px; color: #4d3527; overflow-wrap: anywhere; }
        .save-hint { margin: 0; font-size: 11.5px; color: #846f5e; }
        #saveDialog.drop-active .file-card { border-color: #733b27; background: #f3e4d0; }
        .save-actions { display: flex; gap: 8px; }
        .save-actions button, .save-mini-btn {
          font: inherit;
          font-weight: 600;
          border: 0;
          border-radius: 8px;
          cursor: pointer;
        }
        .save-actions button {
          flex: 1;
          min-height: 34px;
          padding: 6px 10px;
          font-size: 13px;
        }
        .save-btn-primary { color: #fff; background: #733b27; }
        .save-btn-primary:hover:not(:disabled) { background: #623120; }
        .save-btn-secondary { color: #573323; background: #eadbcb; }
        .save-btn-secondary:hover:not(:disabled) { background: #dfd0bd; }
        .save-mini-btn {
          padding: 3px 8px;
          font-size: 11.5px;
          color: #573323;
          background: #eadbcb;
        }
        .save-mini-btn:hover:not(:disabled) { background: #dfd0bd; }
        #saveDialog button:disabled { opacity: 0.55; cursor: not-allowed; }

        .diff-row { display: flex; flex-wrap: wrap; gap: 6px; }
        .diff-badge {
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 600;
          background: #eadbcb;
          color: #4d3527;
        }
        .diff-up { background: #dff2e4; color: #1e6635; }
        .diff-down { background: #fbe2df; color: #9c2b21; }

        .warning-box {
          margin: 0;
          padding: 8px 10px;
          border-radius: 8px;
          font-size: 12.5px;
          background: #f5ebdc;
          border: 1px solid #e5d7c5;
          color: #573323;
        }
        .warning-box.danger {
          background: #fdf0ed;
          border-color: #edc5be;
          color: #9c2b21;
          font-weight: 600;
        }
        .warning-box.ok {
          background: #eef8f1;
          border-color: #bfe2ca;
          color: #1e6635;
        }
        .warning-box.warn {
          background: #fef7e8;
          border-color: #eed49b;
          color: #7d4e08;
        }
        .save-status {
          display: block;
          font-size: 12.5px;
          color: #573323;
          overflow-wrap: anywhere;
        }
        .save-status:empty { display: none; }
      </style>
      <div class="save-inner">
        <header class="save-head">
          <h2 id="saveTitle">存档管理</h2>
          <button type="button" class="save-close" data-save="close" aria-label="关闭存档管理" autofocus>×</button>
        </header>

        <section data-save="menu" style="display: grid; gap: 10px;">
          <div class="save-card local-card">
            <h3>当前本机存档</h3>
            <p class="save-meta" data-save="localSummary">暂无本机进度</p>
          </div>

          <div class="save-card file-card">
            <h3>本地文件备份</h3>
            <div class="save-actions">
              <button type="button" class="save-btn-primary" data-save="export">导出备份 (.json)</button>
              <button type="button" class="save-btn-secondary" data-save="import">导入备份文件</button>
            </div>
            <p class="save-hint" data-save="dropHint">可拖入连抽助手或游戏导出的 .json 存档</p>
            <input type="file" accept=".json,application/json" data-save="file" hidden>
          </div>

          ${sync ? `<div class="save-card">
            <div class="save-card-head">
              <h3>浏览器账号同步</h3>
              <button type="button" class="save-mini-btn" data-save="refresh-sync">重新检查</button>
            </div>
            <p class="save-meta" data-save="syncSummary">正在检查同步状态…</p>
            <div class="save-actions">
              <button type="button" class="save-btn-secondary" data-save="upload">上传本机到同步</button>
              <button type="button" class="save-btn-secondary" data-save="cloud" disabled>从同步恢复</button>
            </div>
          </div>` : ''}

          <div class="save-card" data-save="recovery" hidden>
            <div class="save-card-head">
              <h3>上次恢复前快照</h3>
              <button type="button" class="save-mini-btn" data-save="undo">回退到此快照</button>
            </div>
            <p class="save-meta" data-save="undoSummary"></p>
          </div>
        </section>

        <section data-save="preview" style="display: grid; gap: 10px;" hidden>
          <div class="save-card">
            <h3 data-save="incomingLabel">将要写入</h3>
            <p class="save-meta" data-save="incoming"></p>
          </div>
          <div class="save-card">
            <h3 data-save="currentLabel">当前将被替换</h3>
            <p class="save-meta" data-save="current"></p>
          </div>
          <div class="diff-row" data-save="diff" hidden></div>
          <p class="warning-box" data-save="syncNote" hidden></p>
          <p class="warning-box" data-save="warning"></p>
          <p class="warning-box danger" data-save="dangerWarning" hidden></p>
          <p class="warning-box danger" data-save="blocker" hidden></p>
          <div class="save-actions">
            <button type="button" class="save-btn-secondary" data-save="back">返回</button>
            <button type="button" class="save-btn-primary" data-save="confirm"></button>
          </div>
        </section>

        <output class="save-status" data-save="status" role="status"></output>
      </div>`;
    panel.append(dialog);

    const control = name => dialog.querySelector(`[data-save="${name}"]`);
    const menu = control('menu');
    const preview = control('preview');
    const file = control('file');
    const status = control('status');
    const confirm = control('confirm');
    const diffRow = control('diff');
    const syncNote = control('syncNote');
    const dangerWarning = control('dangerWarning');
    const blockerWarning = control('blocker');
    const dropHint = control('dropHint');

    let busy = false;
    let recoveryReady = false;
    let recoveryError = null;
    let recoveryPromise = null;
    let pending = null;
    let undo = null;
    let syncRecord = null;
    let syncLoading = false;

    function refreshLocalSummary() {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw === null) {
        control('localSummary').textContent = '暂无本机进度';
        return;
      }
      try {
        control('localSummary').textContent = describe(gameSave(raw));
      } catch {
        control('localSummary').textContent = '现有存档格式异常，建议先导出或检查';
      }
    }

    function showMenu() {
      pending = null;
      refreshLocalSummary();
      menu.hidden = false;
      preview.hidden = true;
      status.textContent = '';
    }

    function renderDiff(incomingSave, currentSave) {
      diffRow.innerHTML = '';
      dangerWarning.hidden = true;
      const next = statsOf(incomingSave);
      const prev = statsOf(currentSave);
      if (!next || !prev) {
        diffRow.hidden = true;
        return;
      }
      const items = [
        ['图鉴', next.cards - prev.cards],
        ['开包', next.draws - prev.draws],
        ['等级', next.level - prev.level],
      ];
      let hasRegression = false;
      for (const [label, delta] of items) {
        if (delta < 0) hasRegression = true;
        const badge = document.createElement('span');
        badge.className = `diff-badge${delta > 0 ? ' diff-up' : delta < 0 ? ' diff-down' : ''}`;
        badge.textContent = delta === 0 ? `${label} 无变化` : `${label} ${delta > 0 ? `+${numbers.format(delta)}` : numbers.format(delta)}`;
        diffRow.append(badge);
      }
      diffRow.hidden = false;
      if (hasRegression) {
        dangerWarning.textContent = '注意：目标存档的部分进度低于当前将被替换的进度，确认要覆盖吗？';
        dangerWarning.hidden = false;
      }
    }

    function showPreview(next) {
      pending = next;
      const { incoming, current, upload, syncError, syncMeta } = next;
      control('incomingLabel').textContent = upload ? '将要上传（当前本机存档）' : `将要恢复（${next.source}）`;
      control('incoming').textContent = describe(incoming.save, incoming.createdAt);
      control('currentLabel').textContent = upload ? '将被替换（已有同步备份）' : '将被替换（当前本机存档）';
      control('current').textContent = syncError || (current ? describe(current.save, current.createdAt) :
        upload ? '暂无同步备份' : describe(null));
      renderDiff(incoming.save, current?.save);

      syncNote.hidden = true;
      syncNote.className = 'warning-box';
      if (syncMeta) {
        if (upload && syncMeta.mode === 'full') {
          syncNote.classList.add('ok');
          syncNote.textContent = `完整无损同步 · 占用 ${formatKiB(syncMeta.bytes)} / ${formatKiB(syncMeta.quota)}`;
          syncNote.hidden = false;
        } else if (upload && syncMeta.mode === 'curated' && syncMeta.curated) {
          syncNote.classList.add('warn');
          syncNote.textContent = `完整存档（${formatKiB(syncMeta.fullBytes)}）超出同步上限，已自动切换为精选同步：保留 ${numbers.format(syncMeta.curated.kept)} / ${numbers.format(syncMeta.curated.total)} 张（所有名人、UR/SSR、收藏及特殊卡），省略 ${numbers.format(syncMeta.curated.omitted)} 张普通 N/R/SR 卡 · 占用 ${formatKiB(syncMeta.bytes)} / ${formatKiB(syncMeta.quota)}。如需 100% 完整迁移，请返回使用「导出备份 (.json)」。`;
          syncNote.hidden = false;
        } else if (!upload && syncMeta.mode === 'curated' && syncMeta.curated) {
          syncNote.classList.add('warn');
          syncNote.textContent = `此同步备份为精选存档：保留了原存档中的 ${numbers.format(syncMeta.curated.kept)} / ${numbers.format(syncMeta.curated.total)} 张（所有名人、UR/SSR、收藏及特殊卡），省略了 ${numbers.format(syncMeta.curated.omitted)} 张普通 N/R/SR 卡；依赖图鉴总数的奖杯会在恢复后重算。`;
          syncNote.hidden = false;
        }
      }

      control('warning').textContent = upload ?
        (current || syncError ? '此操作会替换已有的同步备份。' : '') + '同步备份可能包含在游戏中输入的姓名。' :
        '恢复会覆盖本机进度并刷新页面。恢复前的本机进度会自动保存为快照。';

      blockerWarning.hidden = true;
      if (!upload && typeof checkRestoreReady === 'function') {
        try {
          const reason = checkRestoreReady();
          if (reason) {
            blockerWarning.textContent = reason;
            blockerWarning.hidden = false;
          }
        } catch (error) {
          blockerWarning.textContent = error.message;
          blockerWarning.hidden = false;
        }
      }

      confirm.textContent = upload ? (syncMeta?.mode === 'curated' ? '确认保存精选备份' : '确认保存') : '确认恢复';
      status.textContent = '';
      menu.hidden = true;
      preview.hidden = false;
      control('back').focus();
    }

    function previewRestore(incoming, source, syncMeta = null) {
      const expected = localStorage.getItem(SAVE_KEY);
      let current;
      try { if (expected !== null) current = { save: gameSave(expected) }; } catch {}
      showPreview({ incoming, source, current, expected, syncMeta });
      if (expected !== null && !current) control('current').textContent = '现有存档无法读取';
    }

    async function loadRecovery() {
      recoveryReady = false;
      recoveryError = null;
      control('recovery').hidden = true;
      try {
        undo = await pageRequest('recovery');
        recoveryReady = true;
        if (undo) {
          let undoSave = null;
          if (undo.raw !== null) {
            try { undoSave = gameSave(undo.raw); } catch {}
          }
          control('undoSummary').textContent = describe(undoSave, undo.createdAt);
          control('recovery').hidden = false;
        }
      } catch (error) {
        recoveryError = error;
      }
    }

    async function loadSync() {
      if (!sync || syncLoading) return;
      syncLoading = true;
      const summaryEl = control('syncSummary');
      const refreshBtn = control('refresh-sync');
      const cloudBtn = control('cloud');
      summaryEl.textContent = '正在检查同步状态…';
      refreshBtn.disabled = true;
      cloudBtn.disabled = true;
      syncRecord = null;
      try {
        const record = await sync.read();
        syncRecord = record;
        if (!record) {
          summaryEl.textContent = '暂无同步备份';
        } else if (record.error) {
          summaryEl.textContent = record.error;
        } else {
          const sizeTag = record.bytes ? ` · ${formatKiB(record.bytes)}` : '';
          const modeTag = record.mode === 'curated' && record.curated ?
            `精选 ${numbers.format(record.curated.kept)}/${numbers.format(record.curated.total)} 张${sizeTag}` :
            `完整${sizeTag}`;
          summaryEl.textContent = `已同步（${modeTag}）· ${describe(record.snapshot.save, record.snapshot.createdAt)}`;
          cloudBtn.disabled = false;
        }
      } catch (error) {
        summaryEl.textContent = error.message || '读取同步备份失败';
      } finally {
        syncLoading = false;
        refreshBtn.disabled = busy;
        cloudBtn.disabled = busy || !syncRecord?.snapshot;
      }
    }

    async function handleFileInput(selected) {
      if (!selected) return;
      await perform(async () => {
        if (selected.size > MAX_FILE_BYTES) throw new Error('备份文件过大');
        previewRestore(decode(await selected.text(), true), '文件备份');
      });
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
        if (sync) {
          control('refresh-sync').disabled = syncLoading;
          control('cloud').disabled = syncLoading || !syncRecord?.snapshot;
        }
        if (dialog.open) {
          const target = focused?.closest('[hidden]') ? (preview.hidden ? control('close') : control('back')) : focused;
          target?.focus();
        }
      }
    }

    function openManager(event) {
      if (!event.isTrusted || dialog.open) return;
      onOpen();
      showMenu();
      dialog.showModal();
      recoveryPromise = loadRecovery();
      void loadSync();
    }
    for (const trigger of triggers) trigger.addEventListener('click', openManager);

    dialog.addEventListener('click', event => {
      if (event.target === dialog && !busy) dialog.close();
    });

    dialog.addEventListener('cancel', event => {
      if (busy) {
        event.preventDefault();
        return;
      }
      if (!preview.hidden) {
        event.preventDefault();
        showMenu();
      }
    });

    const resetDrop = () => {
      dialog.classList.remove('drop-active');
      dropHint.textContent = '可拖入连抽助手或游戏导出的 .json 存档';
    };
    dialog.addEventListener('dragenter', event => {
      if (busy || menu.hidden) return;
      if (!event.dataTransfer?.types?.includes('Files')) return;
      event.preventDefault();
      dialog.classList.add('drop-active');
      dropHint.textContent = '松开鼠标导入备份文件';
    });
    dialog.addEventListener('dragover', event => {
      if (busy || !event.dataTransfer?.types?.includes('Files')) return;
      event.preventDefault();
      dialog.classList.add('drop-active');
    });
    dialog.addEventListener('dragleave', event => {
      if (event.target === dialog || !dialog.contains(event.relatedTarget)) resetDrop();
    });
    dialog.addEventListener('drop', event => {
      resetDrop();
      if (busy) return;
      const dropped = event.dataTransfer?.files?.[0];
      if (!dropped) return;
      event.preventDefault();
      void handleFileInput(dropped);
    });

    action('close', () => dialog.close());
    action('back', showMenu);
    action('export', () => {
      download(snapshot(localStorage.getItem(SAVE_KEY)));
      status.textContent = '已开始下载，可在新设备导入此文件';
    });
    control('import').addEventListener('click', event => { if (event.isTrusted && !busy) file.click(); });
    file.addEventListener('change', () => {
      const selected = file.files[0];
      file.value = '';
      void handleFileInput(selected);
    });
    action('undo', () => {
      if (!undo) throw new Error('暂无恢复前快照');
      previewRestore(
        undo.raw === null ? { save: null, createdAt: undo.createdAt } : snapshot(undo.raw, undo.createdAt),
        '恢复前快照',
      );
    });
    if (sync) {
      control('refresh-sync').addEventListener('click', event => {
        if (event.isTrusted && !busy) void loadSync();
      });
      action('cloud', async () => {
        if (!syncRecord?.snapshot) {
          await loadSync();
          if (!syncRecord) throw new Error('此设备暂未收到备份，请检查浏览器同步设置后重试');
          if (syncRecord.error) throw new Error(syncRecord.error);
        }
        previewRestore(syncRecord.snapshot, '浏览器同步备份', {
          mode: syncRecord.mode,
          curated: syncRecord.curated,
          bytes: syncRecord.bytes,
        });
      });
      action('upload', async () => {
        const incoming = snapshot(localStorage.getItem(SAVE_KEY));
        status.textContent = '正在压缩并检查同步容量…';
        const [prep, current] = await Promise.all([
          sync.prepare(incoming, () => pageRequest('classify')),
          sync.read(),
        ]);
        syncRecord = current;
        if (!prep.ok) {
          if (prep.code === 'classify-unavailable') {
            throw new Error(`完整存档（${formatKiB(prep.fullBytes)}）超出同步上限，请先回到游戏主页或图鉴后再试，或使用「导出备份 (.json)」`);
          }
          throw Object.assign(
            new Error(`存档过大（${formatKiB(prep.curatedBytes ?? prep.fullBytes)}），仍超出浏览器 100 KiB 同步上限，请使用「导出备份 (.json)」`),
            { code: 'sync-capacity' },
          );
        }
        showPreview({
          incoming: prep.snapshot,
          current: current?.snapshot,
          syncError: current?.error,
          upload: true,
          expected: current?.id ?? null,
          syncMeta: prep,
        });
      });
    }
    action('confirm', async () => {
      const { incoming, expected, upload, source, syncMeta } = pending;
      if (upload) {
        status.textContent = '正在保存…';
        try {
          await sync.write(syncMeta?.prepared ?? incoming, expected);
        } catch (error) {
          if (error.code === 'sync-capacity') showMenu();
          throw error;
        }
        showMenu();
        status.textContent = syncMeta?.mode === 'curated' ?
          '已保存精选备份到浏览器同步存储，请在另一台设备查看' :
          '已保存到浏览器同步存储，请在另一台设备查看';
        void loadSync();
        return;
      }
      if (!recoveryReady && recoveryPromise) await recoveryPromise;
      if (!recoveryReady) throw new Error(recoveryError?.message || '无法安全保存恢复前的存档，请刷新页面后再试');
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
