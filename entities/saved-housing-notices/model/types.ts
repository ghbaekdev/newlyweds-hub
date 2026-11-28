import type { MyhomeKind } from '@/entities/housing-notices/model/types';

export type SavedHousingNotice = {
  notice_slug: string;
  title: string;
  kind: MyhomeKind;
  location: string;
};
