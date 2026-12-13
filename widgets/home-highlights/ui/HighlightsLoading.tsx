import LoadingSkeleton from '@/shared/ui/LoadingSkeleton';
import Skeleton from '@/shared/ui/Skeleton';

const sections = [{ label: '주택 공고를 불러오는 중이에요.' }, { label: undefined }];

/** 공고 섹션 두 개 자리 */
export default function HighlightsLoading() {
  return sections.map(({ label }, index) => (
    <div key={index} className="min-w-0">
      <div className="hub-list-heading border-hub-line hub-row -mx-3 border-b">
        <Skeleton className="h-7 w-28" />
      </div>
      <LoadingSkeleton variant="preview" rows={3} label={label} />
    </div>
  ));
}
