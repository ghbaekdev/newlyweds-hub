// HWP로만 올라온 공고문을 LibreOffice(H2Orestart 확장)로 PDF로 바꿔 Supabase Storage에 둔다.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const OLE = Buffer.from('d0cf11e0a1b11ae1', 'hex');
const ZIP = Buffer.from('PK\x03\x04');

function hwpExtension(bytes) {
  if (bytes.subarray(0, OLE.length).equals(OLE)) return 'hwp';
  if (bytes.subarray(0, ZIP.length).equals(ZIP)) return 'hwpx';
  throw new Error('HWP 파일이 아닙니다.');
}

/** 절반 이상의 쪽에서 한글이 읽혀야 제대로 바뀐 것으로 본다. */
function readable({ pageCount, pages }) {
  const korean = pages.filter(({ text }) => /[가-힣]{2,}/u.test(text)).length;
  return pageCount > 0 && korean * 2 >= pageCount;
}

/** 공고문은 외부 파일이라 인증키가 든 환경 변수를 넘기지 않는다. */
function runOffice(source, folder) {
  return new Promise((resolve, reject) => {
    const { PATH, HOME, LANG, TMPDIR, JAVA_HOME } = process.env;
    const child = spawn(
      process.env.MYHOME_SOFFICE || 'soffice',
      ['--headless', '--convert-to', 'pdf', '--outdir', folder, source],
      {
        env: { PATH, HOME, LANG, TMPDIR, JAVA_HOME },
        signal: AbortSignal.timeout(180_000),
        stdio: 'ignore',
      },
    );
    child.once('error', (error) => reject(new Error(`LibreOffice 실행 실패: ${error.message}`)));
    child.once('close', (code) =>
      code === 0
        ? resolve(path.join(folder, `${path.parse(source).name}.pdf`))
        : reject(new Error(`LibreOffice 변환 실패 (종료 코드 ${code})`)),
    );
  });
}

/**
 * HWP 바이트를 받아 변환본 주소를 돌려준다. 변환본 이름은 HWP의 해시라서 같은 HWP는 한 번만 바꾸고,
 * 다시 실행해도 같은 PDF를 가리킨다(PDF는 바꿀 때마다 바이트가 달라진다).
 */
export function createHwpConverter({ base, directory, parse, upload, office = runOffice }) {
  return async function convert(bytes) {
    if (!base) throw new Error('변환본을 둘 Supabase 주소가 없습니다.');
    const extension = hwpExtension(bytes);
    const file = `${createHash('sha256').update(bytes).digest('hex')}.pdf`;
    const url = base + file;
    const stored = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(25_000) });
    if (stored.ok) return url;

    const folder = path.join(directory, 'hwp', path.parse(file).name);
    await mkdir(folder, { recursive: true });
    try {
      const source = path.join(folder, `source.${extension}`);
      await writeFile(source, bytes, { mode: 0o600 });
      const pdf = await readFile(await office(source, folder));
      if (!readable(await parse(pdf)))
        throw new Error('변환본에서 한글을 읽지 못했습니다. HWP 확장과 한글 글꼴을 확인하세요.');
      await upload(file, pdf);
      return url;
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  };
}
