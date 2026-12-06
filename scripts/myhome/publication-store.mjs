import { createClient } from '@supabase/supabase-js';

import { publicationVersion } from './publish-detail.mjs';

export function createPublicationClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Supabase URL과 적재용 키가 필요합니다.');
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function recordDetailWork(client, id, slug, phase, record) {
  const { error } = await client.from('myhome_detail_work').upsert({
    work_id: id,
    slug,
    phase,
    record,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(`공고 상세 운영 기록 저장 실패: ${error.message}`);
}

export async function publicationStatus(client, today) {
  const { data, error } = await client.rpc('myhome_publication_status', { as_of: today });
  if (error) throw new Error(`공고 상세 게시 현황 조회 실패: ${error.message}`);
  return data;
}

export async function publishDetail(client, slug, detail, options = {}) {
  const {
    documentRevision,
    pdfAnnexPending,
    held = [],
    review = {},
    initialImport = false,
    lease,
  } = options;
  const sources = new Map(
    [{ pdfUrl: detail.pdfUrl, pdfHash: detail.pdfHash }, ...detail.annexes].map(
      ({ pdfUrl, pdfHash }) => [pdfUrl.split('#')[0], pdfHash],
    ),
  );
  const sections = Object.fromEntries(
    Object.entries(detail.sections).map(([key, section]) => [
      key,
      {
        ...section,
        rows: section.rows.map((row) => ({
          ...row,
          source: {
            ...row.source,
            documentHash: row.source.documentHash ?? sources.get(row.source.href.split('#')[0]),
          },
        })),
      },
    ]),
  );
  const version = publicationVersion({ ...detail, documentRevision, pdfAnnexPending });
  const approved = { ...detail, sections };
  const { data, error } = lease
    ? await client.rpc('publish_myhome_worker_detail', {
        target: slug,
        token: lease,
        expected_version: version,
        approved_detail: approved,
        review_record: review,
      })
    : await client.rpc('publish_myhome_detail', {
        notice_slug: slug,
        expected_version: version,
        approved_detail: approved,
        held_sections: held,
        review_record: review,
        initial_import: initialImport,
      });
  if (error) throw new Error(`공고 상세 게시 실패: ${error.message}`);
  return data;
}
