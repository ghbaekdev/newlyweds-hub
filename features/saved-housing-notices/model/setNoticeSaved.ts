'use server';

import { revalidatePath } from 'next/cache';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getMyhomeNotice } from '@/entities/housing-notices/api/getMyhomeNotice';
import { MyhomeKind } from '@/entities/housing-notices/model/types';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';
import { applyhomeLinks } from '@/entities/sale-notices/lib/applyhomeLinks';
import {
  parseSaleSaveKey,
  saleSaveKey,
  savedSaleKeys,
} from '@/entities/sale-notices/lib/saleSaveKey';
import { removeSavedHousingNotice } from '@/entities/saved-housing-notices/api/removeSavedHousingNotice';
import { saveHousingNotice } from '@/entities/saved-housing-notices/api/saveHousingNotice';
import { housingNoticeSnapshot } from '@/entities/saved-housing-notices/lib/housingNoticeSnapshot';

import { NoticeSaveIntent } from './noticeSaveIntent';

export async function setNoticeSaved(_: string, form: FormData): Promise<string> {
  const slug = form.get('slug');
  const intent = form.get('intent');
  if (
    typeof slug !== 'string' ||
    !/^((rent|sale|sh|gh|lh|gh-apply-[0-9]+)-[0-9]+|applyhome-[0-9]+)$/.test(slug)
  )
    return '공고를 확인할 수 없어요.';
  const applyhomeId = parseSaleSaveKey(slug);
  try {
    const account = await getCurrentAccount();
    if (!account) return '다시 로그인해 주세요.';
    switch (intent) {
      case NoticeSaveIntent.REMOVE: {
        // 공고 목록을 못 읽어도 저장은 해제할 수 있게 한다.
        const [snapshot, catalog] = await Promise.all([
          getSaleSnapshot().catch(() => null),
          getMyhomeCatalog().catch(() => null),
        ]);
        const links =
          snapshot && catalog
            ? applyhomeLinks(snapshot.notices, catalog.notices)
            : new Map<string, string>();
        if (applyhomeId !== null) {
          await removeSavedHousingNotice(account.id, savedSaleKeys(applyhomeId, links));
          break;
        }
        const result = await getMyhomeNotice(slug).catch(() => null);
        const slugs = result?.relatedSlugs ?? [slug];
        // 청약홈 공고에 묶인 카탈로그 공고면 청약홈 쪽 저장도 함께 푼다.
        const linkedId = links.get(slug);
        await removeSavedHousingNotice(
          account.id,
          linkedId === undefined
            ? slugs
            : [...new Set([...slugs, ...savedSaleKeys(linkedId, links)])],
        );
        break;
      }
      case NoticeSaveIntent.SAVE: {
        if (applyhomeId !== null) {
          const snapshot = await getSaleSnapshot();
          const notice = snapshot?.notices.find(({ id }) => id === applyhomeId);
          if (!notice) return '공고를 확인할 수 없어요.';
          await saveHousingNotice(account.id, {
            notice_slug: saleSaveKey(applyhomeId),
            title: notice.title,
            kind: MyhomeKind.SALE,
            location: notice.location,
            official_url: notice.url || null,
          });
          break;
        }
        const result = await getMyhomeNotice(slug);
        if (!result) return '공고를 확인할 수 없어요.';
        const { notice, verified } = result;
        await saveHousingNotice(account.id, {
          notice_slug: (verified && notice.recruitmentId) || notice.slug,
          title: notice.title,
          kind: notice.kind,
          location: notice.regions.join(', ') || '지역 미제공',
          official_url: notice.resolvedOfficialUrl ?? notice.officialUrl,
          official_snapshot: verified ? housingNoticeSnapshot(notice) : undefined,
        });
        break;
      }
      default:
        return '요청을 확인할 수 없어요.';
    }
  } catch {
    return '관심 공고를 변경하지 못했어요. 다시 시도해 주세요.';
  }
  revalidatePath('/housing');
  revalidatePath(`/housing/${slug}`);
  revalidatePath('/my-page');
  revalidatePath('/housing/sales');
  revalidatePath('/map');
  revalidatePath('/calendar');
  if (applyhomeId !== null) revalidatePath(`/housing/sales/${applyhomeId}`);
  return '';
}
