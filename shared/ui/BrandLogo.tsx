import Image from 'next/image';

import { brand } from '@/shared/lib/brand';
import { cn } from '@/shared/lib/cn';

type Props = {
  className?: string;
  preload?: boolean;
};

/** 확정 워드마크(public/brand/logo.svg). 높이만 정하면 원본 비율(386:100)을 따른다. */
export default function BrandLogo({ className, preload }: Props) {
  return (
    <Image
      src="/brand/logo.svg"
      alt={brand.name}
      width={386}
      height={100}
      preload={preload}
      className={cn('h-6 w-auto', className)}
    />
  );
}
