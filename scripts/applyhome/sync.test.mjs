import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { collectSales, syncSales } from './sync.mjs';

const key = 'secret+key/==';
const now = new Date('2026-12-13T01:00:00+09:00');
const wait = async () => {};
const detail = (id, fields) => ({
  PBLANC_NO: id,
  HOUSE_NM: '안산신길2지구 B-1블록 공공분양주택',
  HOUSE_SECD: '01',
  HOUSE_DTL_SECD: '03',
  RENT_SECD: '0',
  SUBSCRPT_AREA_CODE_NM: '경기',
  HSSPLY_ADRES: '경기도 안산시 단원구 신길동',
  RCRIT_PBLANC_DE: '2026-10-30',
  RCEPT_BGNDE: '2026-11-16',
  RCEPT_ENDDE: '2026-11-18',
  ...fields,
});
const page = (data, matchCount = data.length) => Response.json({ data, matchCount });

/** 상세 목록 응답만 바꿔 끼운다. 하위 엔드포인트는 빈 목록을 준다. */
function mockApi(t, respond) {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input);
    urls.push(url);
    return (
      respond(url, url.pathname.split('/').at(-1), urls) ??
      (url.pathname.endsWith('getAPTLttotPblancDetail')
        ? page([detail('1')])
        : url.pathname.endsWith('getAPTLttotPblancMdl')
          ? page([{ HOUSE_TY: '059.9800A', SUPLY_AR: '84.1', SUPLY_HSHLDCO: 10 }])
          : page([]))
    );
  });
  return urls;
}

async function workspace(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'applyhome-sync-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

test('collects the last 120 days, page by page', async (t) => {
  const urls = mockApi(t, (url, endpoint) =>
    endpoint === 'getAPTLttotPblancDetail'
      ? page([detail(url.searchParams.get('page'))], 2)
      : undefined,
  );
  const sales = await collectSales(key, now, wait);
  assert.deepEqual(
    sales.map(({ id }) => id),
    ['1', '2'],
  );
  assert.equal(urls[0].searchParams.get('cond[RCRIT_PBLANC_DE::GTE]'), '2026-08-15');
  assert.equal(urls[0].searchParams.get('serviceKey'), key);
  assert.equal(urls.filter((url) => url.searchParams.get('cond[PBLANC_NO::EQ]') === '1').length, 4);
});

test('retries when Applyhome is busy or unreachable', async (t) => {
  let calls = 0;
  mockApi(t, () => {
    calls++;
    if (calls === 1) return new Response('busy', { status: 429 });
    if (calls === 2) return new Response('error', { status: 503 });
    if (calls === 3) throw new TypeError('fetch failed');
    return undefined;
  });
  assert.equal((await collectSales(key, now, wait)).length, 1);
});

test('fails without exposing the service key', async (t) => {
  const bodies = [
    () => new Response(`denied ${key}`, { status: 403 }),
    () => new Response(`<html>${encodeURIComponent(key)}</html>`),
    () => Response.json({ message: key }),
    () => {
      throw new TypeError(`fetch failed ${encodeURIComponent(key)}`);
    },
  ];
  for (const body of bodies) {
    mockApi(t, body);
    await assert.rejects(collectSales(key, now, wait), (error) => {
      assert.ok(!error.message.includes('secret'), error.message);
      return true;
    });
    t.mock.restoreAll();
  }
});

test('an incomplete response never replaces the previous snapshot', async (t) => {
  const directory = await workspace(t);
  const file = path.join(directory, 'applyhome.json');
  await writeFile(file, 'previous');
  const responses = [
    (_, endpoint) => (endpoint === 'getAPTLttotPblancDetail' ? page([]) : undefined),
    (url, endpoint) =>
      endpoint === 'getAPTLttotPblancDetail'
        ? page(url.searchParams.get('page') === '1' ? [detail('1')] : [], 5)
        : undefined,
    (_, endpoint) =>
      endpoint === 'getAptLttotPblancScore' ? new Response('', { status: 500 }) : undefined,
    // 주택형이 없는 APT 공고는 없다. 빈 목록은 잠깐의 오류로 본다.
    (_, endpoint) => (endpoint === 'getAPTLttotPblancMdl' ? page([]) : undefined),
  ];
  for (const respond of responses) {
    mockApi(t, respond);
    await assert.rejects(syncSales({ directory, publish: false, key, now, wait }));
    assert.equal(await readFile(file, 'utf8'), 'previous');
    t.mock.restoreAll();
  }
});

test('links sales to the local catalog and writes the snapshot', async (t) => {
  const directory = await workspace(t);
  await writeFile(
    path.join(directory, 'catalog.json'),
    JSON.stringify({
      notices: [
        {
          slug: 'lh-1',
          kind: '분양',
          title: '안산신길2 B-1블록 공공분양주택 입주자 모집공고',
          supplier: 'LH',
          announceDate: '2026-10-30',
        },
      ],
    }),
  );
  mockApi(t, () => undefined);
  await syncSales({ directory, publish: false, key, now, wait });
  const snapshot = JSON.parse(await readFile(path.join(directory, 'applyhome.json'), 'utf8'));
  assert.equal(snapshot.fetchedAt, now.toISOString());
  assert.deepEqual(snapshot.notices[0].catalogSlugs, ['lh-1']);
});

test('works before the catalog exists', async (t) => {
  const directory = await workspace(t);
  mockApi(t, () => undefined);
  const { notices } = await syncSales({ directory, publish: false, key, now, wait });
  assert.deepEqual(notices[0].catalogSlugs, []);
});
