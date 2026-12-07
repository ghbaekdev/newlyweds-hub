import { io } from 'next/cache';
import 'server-only';

import { createServerSupabase } from '@/shared/lib/supabase/serverClient';

import {
  getPublishedHousingDetail,
  type PublishedHousingDetail,
} from '../lib/getPublishedHousingDetail';
import type { MyhomeCatalogItem } from '../model/myhomeCatalog';

export async function readPublishedHousingDetail(notice: MyhomeCatalogItem | undefined) {
  if (!notice) return undefined;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    return getPublishedHousingDetail(notice);

  await io();
  const { data, error } = await createServerSupabase().rpc('read_myhome_detail', {
    notice_slug: notice.slug,
    expected_version: {
      pdf: notice.pdfHash,
      annexes: [...new Set(notice.pdfAnnexes?.map(({ pdfHash }) => pdfHash))].sort(),
      revision: notice.documentRevision ?? null,
      ...(notice.pdfAnnexPending && { annexPending: true }),
    },
  });

  if (error || !data) return undefined;
  const detail = data as unknown as PublishedHousingDetail;
  const urls = new Map(notice.pdfAnnexes?.map(({ pdfHash, pdfUrl }) => [pdfHash, pdfUrl]));
  if (notice.pdfHash && notice.pdfUrl) urls.set(notice.pdfHash, notice.pdfUrl);
  const sections = Object.fromEntries(
    Object.entries(detail.sections).map(([key, section]) => [
      key,
      {
        ...section,
        rows: section.rows.map((row) => {
          const current = row.source.documentHash && urls.get(row.source.documentHash);
          if (!current || !URL.canParse(current)) return row;
          const url = new URL(current);
          if (url.protocol !== 'https:' || url.username || url.password) return row;
          url.hash = new URL(row.source.href).hash;
          return { ...row, source: { ...row.source, href: url.href } };
        }),
      },
    ]),
  );
  return { ...detail, sections };
}
