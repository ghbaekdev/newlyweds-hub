import { MapPinned } from 'lucide-react';
import Link from 'next/link';

import Button from '@/shared/ui/Button';

type Props = { href: string };

/** 공고 상세 머리의 "지도에서 보기". 지도 화면이 이 공고를 보여줄 때만 둔다. */
export default function NoticeMapLink({ href }: Props) {
  return (
    <Button
      asChild
      variant="secondary"
      className="inline-flex min-h-13 items-center justify-center gap-1.5 rounded-[0.875rem] px-4 font-semibold"
    >
      <Link href={href}>
        <MapPinned aria-hidden="true" className="size-4" />
        지도에서 보기
      </Link>
    </Button>
  );
}
