import { ArrowUpRight } from 'lucide-react';

import { brand } from '@/shared/lib/brand';
import Button from '@/shared/ui/Button';
import ChannelSymbol from '@/shared/ui/ChannelSymbol';

/** 알림을 켠 직후에 함께 권하는 소식 채널 */
export const [followChannel] = brand.channels;

type Props = { onClick?: () => void };

/** 알림을 켠 직후, 첫 소식 채널로 가는 버튼 */
export default function ChannelFollowLink({ onClick }: Props) {
  return (
    <Button asChild variant="secondary">
      <a
        href={followChannel.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold"
      >
        <ChannelSymbol channelId={followChannel.id} />
        {followChannel.name} {followChannel.action}
        <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
      </a>
    </Button>
  );
}
