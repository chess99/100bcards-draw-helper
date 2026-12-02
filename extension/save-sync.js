const cards100bSync = (() => {
  'use strict';

  const storage = globalThis.chrome?.storage?.sync;
  if (!storage || typeof CompressionStream !== 'function' || typeof DecompressionStream !== 'function') return null;

  const headerKey = '100bcards-save:v1';
  const chunkKey = index => `${headerKey}:${index}`;
  const maxChunks = 13;
  const MAGIC = [0x31, 0x42, 0x53, 0x02]; // "1BS\x02"
  const PACKED_ID_LIMIT = 137438953471n; // 2^37 - 1
  const PACKED_AGE_LIMIT = 2047; // 2^11 - 1
  const CARD_KEY_RE = /^(\d{1,12}):(\d{1,4})$/;

  // 91 JSON-safe single-byte printable ASCII chars (0x21..0x7E excluding ", \, :)
  const B91_ALPHA = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i))
    .filter(c => c !== '"' && c !== '\\' && c !== ':')
    .join('');
  const B91_REV = new Int16Array(128).fill(-1);
  for (let i = 0; i < B91_ALPHA.length; i++) B91_REV[B91_ALPHA.charCodeAt(i)] = i;

  const textEncoder = new TextEncoder();
  const textDecoder = new TextDecoder('utf-8', { fatal: true });
  const quotaError = () => Object.assign(new Error('存档超出浏览器同步容量，请使用导出备份'), { code: 'sync-capacity' });
  const incompleteError = '同步备份还未收齐，请稍后重试';
  const changedError = '同步备份已更新，请返回后重新确认';

  function encodeBase91(bytes) {
    let b = 0;
    let n = 0;
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      b |= bytes[i] << n;
      n += 8;
      if (n > 13) {
        let v = b & 8191;
        if (v > 88) {
          b >>= 13;
          n -= 13;
        } else {
          v = b & 16383;
          b >>= 14;
          n -= 14;
        }
        out += B91_ALPHA[v % 91] + B91_ALPHA[(v / 91) | 0];
      }
    }
    if (n) {
      out += B91_ALPHA[b % 91];
      if (n > 7 || b > 90) out += B91_ALPHA[(b / 91) | 0];
    }
    return out;
  }

  function decodeBase91(str) {
    const out = [];
    let b = 0;
    let n = 0;
    let v = -1;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      const c = code < 128 ? B91_REV[code] : -1;
      if (c === -1) throw new Error('同步备份编码无效');
      if (v < 0) {
        v = c;
      } else {
        v += c * 91;
        b |= v << n;
        n += (v & 8191) > 88 ? 13 : 14;
        do {
          out.push(b & 255);
          b >>= 8;
          n -= 8;
        } while (n > 7);
        v = -1;
      }
    }
    if (v >= 0) out.push((b | (v << n)) & 255);
    return new Uint8Array(out);
  }

  function writeVarint(out, value) {
    let v = value >>> 0;
    while (v >= 0x80) {
      out.push((v & 0x7f) | 0x80);
      v >>>= 7;
    }
    out.push(v);
  }

  function readVarint(bytes, state) {
    let result = 0;
    let shift = 0;
    for (;;) {
      if (state.offset >= bytes.length) throw new Error('同步备份数据截断');
      const byte = bytes[state.offset++];
      result += (byte & 0x7f) * (2 ** shift);
      if ((byte & 0x80) === 0) return result;
      shift += 7;
      if (shift > 35) throw new Error('同步备份格式无效');
    }
  }

  function packBinary(snapshot) {
    const { createdAt, save } = snapshot;
    const keys = save.keys;
    const keyIndex = new Map(keys.map((key, index) => [key, index]));
    const packedValues = [];
    const extraKeys = [];

    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const match = CARD_KEY_RE.exec(key);
      if (match) {
        const idBig = BigInt(match[1]);
        const ageNum = Number(match[2]);
        if (idBig <= PACKED_ID_LIMIT && ageNum <= PACKED_AGE_LIMIT) {
          packedValues.push((idBig << 11n) | BigInt(ageNum));
          continue;
        }
      }
      extraKeys.push([i, key]);
    }

    const favIndices = [];
    const extraFavorites = [];
    if (Array.isArray(save.favorites)) {
      for (const key of save.favorites) {
        const idx = keyIndex.get(key);
        if (idx !== undefined) favIndices.push(idx);
        else extraFavorites.push(key);
      }
    }

    const giftIndices = [];
    const extraGifted = [];
    if (Array.isArray(save.gifted)) {
      for (const key of save.gifted) {
        const idx = keyIndex.get(key);
        if (idx !== undefined) giftIndices.push(idx);
        else extraGifted.push(key);
      }
    }

    const wishPairs = [];
    const extraWishes = [];
    if (save.cardWishes && typeof save.cardWishes === 'object') {
      for (const [key, wishId] of Object.entries(save.cardWishes)) {
        const idx = keyIndex.get(key);
        if (idx !== undefined && Number.isSafeInteger(wishId) && wishId >= 0) {
          wishPairs.push(idx, wishId);
        } else {
          extraWishes.push([key, wishId]);
        }
      }
    }

    const mapIndexedStrings = source => {
      const indexed = [];
      const extra = [];
      for (const [key, val] of Object.entries(source)) {
        const idx = keyIndex.get(key);
        if (idx !== undefined) indexed.push(idx, val);
        else extra.push([key, val]);
      }
      return { indexed, extra };
    };

    const rest = { ...save };
    delete rest.keys;
    if (Array.isArray(save.favorites)) delete rest.favorites;
    if (Array.isArray(save.gifted)) delete rest.gifted;
    if (save.cardWishes && typeof save.cardWishes === 'object') delete rest.cardWishes;

    const meta = { createdAt, rest };
    if (extraKeys.length) meta.extraKeys = extraKeys;
    if (Array.isArray(save.favorites)) meta.hasFav = true;
    if (extraFavorites.length) meta.extraFavorites = extraFavorites;
    if (Array.isArray(save.gifted)) meta.hasGift = true;
    if (extraGifted.length) meta.extraGifted = extraGifted;
    if (save.cardWishes && typeof save.cardWishes === 'object') meta.hasWishes = true;
    if (extraWishes.length) meta.extraWishes = extraWishes;

    if (save.pastLives && typeof save.pastLives === 'object') {
      delete rest.pastLives;
      const { indexed, extra } = mapIndexedStrings(save.pastLives);
      meta.pastLives = indexed;
      if (extra.length) meta.extraPastLives = extra;
    }
    if (save.nameOverrides && typeof save.nameOverrides === 'object') {
      delete rest.nameOverrides;
      const { indexed, extra } = mapIndexedStrings(save.nameOverrides);
      meta.nameOverrides = indexed;
      if (extra.length) meta.extraNameOverrides = extra;
    }

    const metaBytes = textEncoder.encode(JSON.stringify(meta));
    const head = [...MAGIC];
    writeVarint(head, packedValues.length);
    writeVarint(head, favIndices.length);
    for (const idx of favIndices) writeVarint(head, idx);
    writeVarint(head, giftIndices.length);
    for (const idx of giftIndices) writeVarint(head, idx);
    writeVarint(head, wishPairs.length / 2);
    for (const val of wishPairs) writeVarint(head, val);
    writeVarint(head, metaBytes.length);

    const n = packedValues.length;
    const result = new Uint8Array(head.length + metaBytes.length + n * 6);
    result.set(head, 0);
    result.set(metaBytes, head.length);

    // Byte-plane layout improves gzip compression on 6-byte card payloads.
    const cardBase = head.length + metaBytes.length;
    for (let i = 0; i < n; i++) {
      const v = packedValues[i];
      for (let b = 0; b < 6; b++) {
        result[cardBase + b * n + i] = Number((v >> BigInt(b * 8)) & 0xffn);
      }
    }
    return result;
  }

  function unpackBinary(bytes) {
    if (bytes.length < 8 || MAGIC.some((m, i) => bytes[i] !== m)) {
      throw new Error('同步备份格式无效');
    }
    const state = { offset: MAGIC.length };
    const nPacked = readVarint(bytes, state);
    const favCount = readVarint(bytes, state);
    const favIndices = Array.from({ length: favCount }, () => readVarint(bytes, state));
    const giftCount = readVarint(bytes, state);
    const giftIndices = Array.from({ length: giftCount }, () => readVarint(bytes, state));
    const wishCount = readVarint(bytes, state);
    const wishPairs = Array.from({ length: wishCount * 2 }, () => readVarint(bytes, state));
    const metaLen = readVarint(bytes, state);

    const metaEnd = state.offset + metaLen;
    const cardEnd = metaEnd + nPacked * 6;
    if (cardEnd !== bytes.length) throw new Error('同步备份长度无效');

    const meta = JSON.parse(textDecoder.decode(bytes.subarray(state.offset, metaEnd)));
    const packedKeys = new Array(nPacked);
    for (let i = 0; i < nPacked; i++) {
      let v = 0n;
      for (let b = 5; b >= 0; b--) {
        v = (v << 8n) | BigInt(bytes[metaEnd + b * nPacked + i]);
      }
      const age = Number(v & 0x7ffn);
      const id = v >> 11n;
      packedKeys[i] = `${id}:${age}`;
    }

    let keys = packedKeys;
    if (Array.isArray(meta.extraKeys) && meta.extraKeys.length) {
      const totalKeys = nPacked + meta.extraKeys.length;
      keys = new Array(totalKeys);
      const extraMap = new Map(meta.extraKeys);
      let p = 0;
      for (let i = 0; i < totalKeys; i++) {
        keys[i] = extraMap.has(i) ? extraMap.get(i) : packedKeys[p++];
      }
    }

    const save = { keys, ...meta.rest };
    if (meta.hasFav) {
      save.favorites = favIndices.map(i => keys[i]).concat(meta.extraFavorites || []);
    }
    if (meta.hasGift) {
      save.gifted = giftIndices.map(i => keys[i]).concat(meta.extraGifted || []);
    }
    if (meta.hasWishes) {
      const cardWishes = {};
      for (let i = 0; i < wishPairs.length; i += 2) {
        cardWishes[keys[wishPairs[i]]] = wishPairs[i + 1];
      }
      if (meta.extraWishes) {
        for (const [k, v] of meta.extraWishes) cardWishes[k] = v;
      }
      save.cardWishes = cardWishes;
    }
    if (meta.pastLives) {
      const pastLives = {};
      for (let i = 0; i < meta.pastLives.length; i += 2) {
        pastLives[keys[meta.pastLives[i]]] = meta.pastLives[i + 1];
      }
      if (meta.extraPastLives) {
        for (const [k, v] of meta.extraPastLives) pastLives[k] = v;
      }
      save.pastLives = pastLives;
    }
    if (meta.nameOverrides) {
      const nameOverrides = {};
      for (let i = 0; i < meta.nameOverrides.length; i += 2) {
        nameOverrides[keys[meta.nameOverrides[i]]] = meta.nameOverrides[i + 1];
      }
      if (meta.extraNameOverrides) {
        for (const [k, v] of meta.extraNameOverrides) nameOverrides[k] = v;
      }
      save.nameOverrides = nameOverrides;
    }

    return cards100bSave.decode(JSON.stringify({
      format: '100bcards-save',
      version: 1,
      createdAt: meta.createdAt,
      save,
    }));
  }

  async function digest(data) {
    const hash = await crypto.subtle.digest('SHA-256', textEncoder.encode(data));
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function compressBytes(rawBytes) {
    const stream = new Blob([rawBytes]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function decompressBytes(compressed) {
    const reader = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks = [];
    let total = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > cards100bSave.maxBytes) {
          await reader.cancel();
          throw new Error('同步备份过大');
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return merged;
  }

  function itemByteLength(key, value) {
    // Chromium escapes < when measuring chrome.storage.sync JSON quota.
    const json = JSON.stringify(value).replace(/</g, '\\u003C');
    return key.length + textEncoder.encode(json).length;
  }

  function totalStoredBytes(values) {
    return Object.entries(values).reduce((sum, [key, value]) => sum + itemByteLength(key, value), 0);
  }

  async function encodeForSync(snapshot, mode = 'full', curated = null) {
    const packed = packBinary(snapshot);
    const compressed = await compressBytes(packed);
    const encoded = encodeBase91(compressed);
    const totalQuota = storage.QUOTA_BYTES ?? 102400;
    const itemQuota = storage.QUOTA_BYTES_PER_ITEM ?? 8192;
    const id = crypto.randomUUID();
    const prefix = `${id}:`;
    const values = {};
    let count = 0;
    for (let offset = 0; offset < encoded.length;) {
      const key = chunkKey(count);
      let remaining = itemQuota - itemByteLength(key, prefix);
      let end = offset;
      while (end < encoded.length) {
        const cost = encoded[end] === '<' ? 6 : 1;
        if (cost > remaining) break;
        remaining -= cost;
        end++;
      }
      if (end === offset) throw quotaError();
      values[key] = prefix + encoded.slice(offset, end);
      count++;
      offset = end;
    }

    // Clear unused chunks in the same write as the new backup.
    for (let index = count; index < maxChunks; index++) values[chunkKey(index)] = null;

    const header = {
      v: 2,
      id,
      hash: await digest(encoded),
      count,
      enc: 'b91',
      mode,
      curated: curated ?? null,
    };
    values[headerKey] = header;
    const bytes = totalStoredBytes(values);
    const fits = count <= maxChunks && itemByteLength(headerKey, header) <= itemQuota && bytes <= totalQuota;

    return { fits, bytes, quota: totalQuota, count, values, id, mode, curated };
  }

  function buildCuratedSnapshot(snapshot, meta) {
    const save = snapshot.save;
    const favSet = new Set(save.favorites || []);
    const giftSet = new Set(save.gifted || []);
    const pastSet = new Set(Object.keys(save.pastLives || {}));
    const nameSet = new Set(Object.keys(save.nameOverrides || {}));

    const keptKeys = [];
    for (const key of save.keys) {
      if (favSet.has(key) || giftSet.has(key) || pastSet.has(key) || nameSet.has(key)) {
        keptKeys.push(key);
        continue;
      }
      const info = meta[key];
      // Fail-safe: keep any card that has not been classified by the game yet.
      if (!info || info[1] === 1 || info[0] >= 3) {
        keptKeys.push(key);
      }
    }

    const keptSet = new Set(keptKeys);
    const nextSave = { ...save, keys: keptKeys };
    if (save.cardWishes && typeof save.cardWishes === 'object') {
      const nextWishes = {};
      for (const [key, wishId] of Object.entries(save.cardWishes)) {
        if (keptSet.has(key)) nextWishes[key] = wishId;
      }
      nextSave.cardWishes = nextWishes;
    }

    const curatedSnapshot = { ...snapshot, save: nextSave };
    return {
      snapshot: curatedSnapshot,
      curated: {
        kept: keptKeys.length,
        total: save.keys.length,
        omitted: save.keys.length - keptKeys.length,
      },
    };
  }

  async function prepare(snapshot, getMeta) {
    const full = await encodeForSync(snapshot, 'full', null);
    if (full.fits) {
      return {
        ok: true,
        mode: 'full',
        snapshot,
        bytes: full.bytes,
        quota: full.quota,
        prepared: full,
      };
    }

    if (typeof getMeta !== 'function') {
      return { ok: false, code: 'sync-capacity', fullBytes: full.bytes };
    }

    const metaInfo = await getMeta();
    if (!metaInfo || !metaInfo.meta || metaInfo.classified === 0) {
      return { ok: false, code: 'classify-unavailable', fullBytes: full.bytes };
    }

    const { snapshot: curatedSnapshot, curated } = buildCuratedSnapshot(snapshot, metaInfo.meta);
    if (curated.omitted === 0) {
      return {
        ok: false,
        code: 'sync-capacity',
        fullBytes: full.bytes,
        curatedBytes: full.bytes,
        curated,
      };
    }

    const curatedEnc = await encodeForSync(curatedSnapshot, 'curated', curated);
    if (!curatedEnc.fits) {
      return {
        ok: false,
        code: 'sync-capacity',
        fullBytes: full.bytes,
        curatedBytes: curatedEnc.bytes,
        curated,
      };
    }

    return {
      ok: true,
      mode: 'curated',
      snapshot: curatedSnapshot,
      curated,
      fullBytes: full.bytes,
      bytes: curatedEnc.bytes,
      quota: curatedEnc.quota,
      prepared: curatedEnc,
    };
  }

  async function read() {
    const keys = [headerKey, ...Array.from({ length: maxChunks }, (_, index) => chunkKey(index))];
    let values;
    try { values = await storage.get(keys); } catch { throw new Error('无法读取浏览器同步存储'); }
    const header = values[headerKey];
    if (!header) return null;
    const { id, hash, count, v, enc, mode, curated } = header;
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

    const bytes = totalStoredBytes(values);

    try {
      if (v === 2 && enc === 'b91') {
        const compressed = decodeBase91(encoded);
        const rawBytes = await decompressBytes(compressed);
        const snapshot = unpackBinary(rawBytes);
        return {
          id,
          snapshot,
          mode: mode === 'curated' ? 'curated' : 'full',
          curated: mode === 'curated' && curated ? curated : null,
          bytes,
        };
      }
      // Legacy v1 (Base64 gzipped JSON)
      const bin = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
      const rawBytes = await decompressBytes(bin);
      const snapshot = cards100bSave.decode(textDecoder.decode(rawBytes));
      return { id, snapshot, mode: 'full', curated: null, bytes };
    } catch {
      return { id, error: '同步备份无法读取' };
    }
  }

  async function write(preparedOrSnapshot, expected) {
    let payload = preparedOrSnapshot;
    if (!payload?.values) {
      payload = await encodeForSync(preparedOrSnapshot, 'full', null);
      if (!payload.fits) throw quotaError();
    } else if (!payload.fits) {
      throw quotaError();
    }

    async function persist() {
      try {
        const { [headerKey]: current } = await storage.get(headerKey);
        if ((current?.id ?? null) !== expected) throw new Error(changedError);
        await storage.set(payload.values);
      } catch (error) {
        if (error.message === changedError) throw error;
        if (/quota_?bytes/i.test(error.message)) throw quotaError();
        throw new Error('无法保存到浏览器同步存储，请稍后重试或导出备份');
      }
    }
    if (navigator.locks) await navigator.locks.request(headerKey, persist);
    else await persist();
  }

  return { read, prepare, write };
})();
