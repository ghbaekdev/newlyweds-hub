import type { MyhomeKind } from '@/entities/housing-notices/model/types';

export type SavedHousingNotice = {
  notice_slug: string;
  title: string;
  kind: MyhomeKind;
  location: string;
  official_url?: string | null;
  official_snapshot?: SavedHousingSnapshot | null;
  saved_at?: string;
};

export type SavedHousingSnapshot = {
  recruitment: string;
  version: string;
  revision?: string;
  selection?: { route: string; option?: string; version: string };
  values: { scope: string; label: string; value: string }[];
};
