'use client';

import LoadError from '@/shared/ui/LoadError';

type Props = { retry: () => void };

export default function Error({ retry }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <LoadError message="주택 공고를 불러오지 못했어요." onRetry={retry} />
      </div>
    </main>
  );
}
