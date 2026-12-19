/**
 * `'use cache'`가 쓰는 서버 메모리 캐시.
 * Vercel에서는 기본 메모리 캐시가 요청 사이에 남지 않아, 떠 있는 서버도 매번 Supabase를 다시 읽었다.
 *
 * 태그를 비운 사실은 그 요청을 받은 서버만 안다. 다른 서버도 새 값을 받도록 최대 10분만 둔다.
 */
const MAX_AGE = 10 * 60 * 1000;
const MAX_BYTES = 50 * 1024 * 1024;

export function createMemoryCacheHandler({
  maxAge = MAX_AGE,
  maxBytes = MAX_BYTES,
  now = Date.now,
} = {}) {
  /** 오래 안 쓴 값이 앞에 온다. */
  const entries = new Map();
  const pending = new Map();
  const clearedTags = new Map();
  let bytes = 0;

  const remove = (key) => {
    const saved = entries.get(key);
    if (!saved) return;
    entries.delete(key);
    bytes -= saved.value.byteLength;
  };
  const clearedAt = (tags) => Math.max(0, ...tags.map((tag) => clearedTags.get(tag) ?? 0));

  return {
    async get(key, softTags) {
      await pending.get(key);
      const saved = entries.get(key);
      if (!saved) return undefined;
      const { entry, value, savedAt } = saved;
      const age = Math.min(maxAge, entry.revalidate * 1000);
      if (
        now() >= savedAt + age ||
        clearedAt([...entry.tags, ...(softTags ?? [])]) > entry.timestamp
      ) {
        remove(key);
        return undefined;
      }
      entries.delete(key);
      entries.set(key, saved);
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(value);
          controller.close();
        },
      });
      return { ...entry, value: stream };
    },

    async set(key, pendingEntry) {
      let resolve;
      const promise = new Promise((done) => {
        resolve = done;
      });
      pending.set(key, promise);
      try {
        const { value: stream, ...entry } = await pendingEntry;
        const value = new Uint8Array(await new Response(stream).arrayBuffer());
        remove(key);
        if (value.byteLength > maxBytes) return;
        entries.set(key, { entry, value, savedAt: now() });
        bytes += value.byteLength;
        for (const oldest of entries.keys()) {
          if (bytes <= maxBytes) break;
          remove(oldest);
        }
      } catch {
        // 만들다 실패한 값은 저장하지 않는다. 오류는 값을 요청한 쪽이 받는다.
      } finally {
        if (pending.get(key) === promise) pending.delete(key);
        resolve();
      }
    },

    async refreshTags() {},

    async getExpiration(tags) {
      return clearedAt(tags);
    },

    async updateTags(tags) {
      for (const tag of tags) clearedTags.set(tag, now());
    },
  };
}

export default createMemoryCacheHandler();
