const cards100bSync = (() => {
  'use strict';

  const storage = globalThis.chrome?.storage?.sync;
  if (!storage || typeof CompressionStream !== 'function' || typeof DecompressionStream !== 'function') return null;

  const headerKey = '100bcards-save:v1';
  const chunkKey = index => `${headerKey}:${index}`;
  const chunkSize = 8000;
  const maxChunks = 13;
  const quotaError = () => Object.assign(new Error('存档超出浏览器同步容量，请使用导出备份'), { code: 'sync-capacity' });
  const incompleteError = '同步备份还未收齐，请稍后重试';
  const changedError = '同步备份已更新，请返回后重新确认';

  async function digest(data) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function decompress(encoded) {
    const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const text = new TextDecoder('utf-8', { fatal: true });
    let size = 0;
    let result = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return result + text.decode();
        size += value.byteLength;
        if (size > cards100bSave.maxBytes) {
          await reader.cancel();
          throw new Error('同步备份过大');
        }
        result += text.decode(value, { stream: true });
      }
    } finally {
      reader.releaseLock();
    }
  }

  async function read() {
    const keys = [headerKey, ...Array.from({ length: maxChunks }, (_, index) => chunkKey(index))];
    let values;
    try { values = await storage.get(keys); } catch { throw new Error('无法读取浏览器同步存储'); }
    const header = values[headerKey];
    if (!header) return null;
    const { id, hash, count } = header;
    if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id) || typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash) ||
        !Number.isInteger(count) || count < 1 || count > maxChunks) {
      return { id, error: '同步备份格式无效' };
    }
    const prefix = `${id}:`;
    const chunks = Array.from({ length: count }, (_, index) => values[chunkKey(index)]);
    if (chunks.some(chunk => typeof chunk !== 'string' || !chunk.startsWith(prefix))) {
      return { id, error: incompleteError };
    }
    const encoded = chunks.map(chunk => chunk.slice(prefix.length)).join('');
    if (await digest(encoded) !== hash) return { id, error: '同步备份校验失败' };
    try {
      return { id, snapshot: cards100bSave.decode(await decompress(encoded)) };
    } catch {
      return { id, error: '同步备份无法读取' };
    }
  }

  async function write(snapshot, expected) {
    const file = new Blob([JSON.stringify(snapshot)]);
    if (file.size > cards100bSave.maxBytes) throw quotaError();
    const gzip = file.stream().pipeThrough(new CompressionStream('gzip'));
    const bytes = new Uint8Array(await new Response(gzip).arrayBuffer());
    if (Math.ceil(bytes.length / 3) * 4 >= storage.QUOTA_BYTES) throw quotaError();
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    const encoded = btoa(binary);
    const count = Math.ceil(encoded.length / chunkSize);
    if (count > maxChunks) throw quotaError();
    const id = crypto.randomUUID();
    const values = { [headerKey]: { id, hash: await digest(encoded), count } };
    for (let index = 0; index < maxChunks; index++) {
      values[chunkKey(index)] = index < count ?
        `${id}:${encoded.slice(index * chunkSize, (index + 1) * chunkSize)}` : null;
    }
    const sizes = Object.entries(values).map(([key, value]) => key.length + JSON.stringify(value).length);
    if (sizes.some(size => size > storage.QUOTA_BYTES_PER_ITEM) ||
        sizes.reduce((total, size) => total + size, 0) > storage.QUOTA_BYTES) throw quotaError();

    async function persist() {
      try {
        const { [headerKey]: current } = await storage.get(headerKey);
        if ((current?.id ?? null) !== expected) throw new Error(changedError);
        await storage.set(values);
      } catch (error) {
        if (error.message === changedError) throw error;
        if (/quota_bytes/i.test(error.message)) throw quotaError();
        throw new Error('无法保存到浏览器同步存储，请稍后重试或导出备份');
      }
    }
    if (navigator.locks) await navigator.locks.request(headerKey, persist);
    else await persist();
  }

  return { read, write };
})();
