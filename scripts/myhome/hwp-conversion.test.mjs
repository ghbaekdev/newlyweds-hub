import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { createHwpConverter } from './hwp-conversion.mjs';

const base = 'https://project.supabase.co/storage/v1/object/public/housing-documents/';
const hwp = Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.from('notice')]);
const hwpx = Buffer.concat([Buffer.from('PK\x03\x04'), Buffer.from('notice')]);
const name = (bytes) => `${createHash('sha256').update(bytes).digest('hex')}.pdf`;
const korean = {
  pageCount: 2,
  pages: [{ text: '입주자 모집공고' }, { text: '임대조건 308,935,000' }],
};

async function setup(t, { stored = false, parsed = korean } = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'hwp-conversion-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const calls = { office: [], uploads: [], heads: [] };
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    assert.equal(init?.method, 'HEAD');
    calls.heads.push(String(input));
    return new Response(null, { status: stored ? 200 : 404 });
  });
  const convert = createHwpConverter({
    base,
    directory,
    office: async (source, folder) => {
      calls.office.push({ source: path.basename(source), bytes: await readFile(source) });
      const output = path.join(folder, 'source.pdf');
      await writeFile(output, '%PDF-converted');
      return output;
    },
    parse: async (bytes) => {
      assert.equal(bytes.toString(), '%PDF-converted');
      return parsed;
    },
    upload: async (file, bytes) => calls.uploads.push({ file, bytes: bytes.toString() }),
  });
  return { convert, calls };
}

test('converts an HWP notice once and stores the PDF under the hash of the HWP', async (t) => {
  const { convert, calls } = await setup(t);
  assert.equal(await convert(hwp), base + name(hwp));
  assert.deepEqual(calls.heads, [base + name(hwp)]);
  assert.deepEqual(calls.office, [{ source: 'source.hwp', bytes: hwp }]);
  assert.deepEqual(calls.uploads, [{ file: name(hwp), bytes: '%PDF-converted' }]);
});

test('an HWPX notice is passed to the office with its own extension', async (t) => {
  const { convert, calls } = await setup(t);
  assert.equal(await convert(hwpx), base + name(hwpx));
  assert.equal(calls.office[0].source, 'source.hwpx');
});

test('an HWP that was already converted is not converted or uploaded again', async (t) => {
  const { convert, calls } = await setup(t, { stored: true });
  assert.equal(await convert(hwp), base + name(hwp));
  assert.deepEqual(calls.office, []);
  assert.deepEqual(calls.uploads, []);
});

test('a conversion without readable Korean text is not stored', async (t) => {
  // 확장이 없으면 깨진 글자 수천 쪽이, 글꼴이 없으면 한글이 빠진 쪽이 나온다.
  for (const parsed of [
    {
      pageCount: 3,
      pages: [{ text: 'ĐĎ#ŕˇ±#á' }, { text: '(59 ) : 2026. 12. 11.' }, { text: '' }],
    },
    { pageCount: 4, pages: [{ text: '모집공고' }, { text: '' }, { text: '1' }, { text: '2' }] },
    { pageCount: 0, pages: [] },
  ]) {
    const { convert, calls } = await setup(t, { parsed });
    await assert.rejects(convert(hwp), /한글/);
    assert.deepEqual(calls.uploads, []);
  }
});

test('a file that is not HWP is never handed to the office', async (t) => {
  const { convert, calls } = await setup(t);
  await assert.rejects(convert(Buffer.from('<html>login</html>')), /HWP/);
  assert.deepEqual(calls.office, []);
});
