import assert from 'node:assert/strict';
import test from 'node:test';

import { discoverBoardPdf, documentProvider } from './provider-documents.mjs';

test('youth safe housing notices use the attached PDF from the official file address only', () => {
  const page = 'https://soco.seoul.go.kr/youth/bbs/BMSR00015/view.do?boardId=6945&menuNo=400008';
  const file = '/coHouse/cmmn/file/fileDown.do?atchFileId=11ae1832f83c&fileSn=1';
  const title = '민간_261217_상봉역_상봉동양엔파트_청년안심주택 추가모집공고문.pdf';
  const html = `<a href="${file}">${title}</a>
    <a href="javascript:void(0);" onclick="previewAjax('${file}','${title}')">바로보기</a>
    <a href="https://untrusted.example${file}">${title}</a>
    <a href="/youth/main/main.do">모집공고문.pdf</a>`;
  assert.equal(documentProvider(page), 'soco');
  assert.deepEqual(discoverBoardPdf(page, html, 'soco'), {
    pdfUrl: `https://soco.seoul.go.kr${file}`,
    annexes: [],
  });
});
