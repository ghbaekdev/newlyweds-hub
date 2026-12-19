import Skeleton from '@/shared/ui/Skeleton';

type Props = {
  /** 없으면 문장을 불러오는 중이다 */
  title?: string;
};

/** 첫 화면 맨 위에서 지금 상황을 한 문장으로 말한다. */
export default function HomeHeadline({ title }: Props) {
  return (
    <header className="grid gap-1.5 px-1 pt-1 pb-2 sm:gap-2 sm:pb-3">
      {title ? (
        <h1 className="hub-page-heading">{title}</h1>
      ) : (
        <>
          <h1 className="sr-only">주택 공고 소식</h1>
          <Skeleton className="bg-hub-line h-8.5 w-4/5 max-w-[30rem] rounded-lg sm:h-11.5" />
        </>
      )}
      <p className="text-hub-muted text-[0.9375rem] sm:text-[1.0625rem]">
        수도권 임대·전국 분양 기준
      </p>
    </header>
  );
}
