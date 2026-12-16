'use client';

import { brand } from '@/shared/lib/brand';
import Button from '@/shared/ui/Button';
import { useToast } from '@/shared/ui/ToastProvider';

import { PushEnvironment } from '../lib/pushEnvironment';

const installSteps = [
  '브라우저의 공유 버튼을 눌러요.',
  '‘홈 화면에 추가’를 골라요.',
  `홈 화면에 생긴 ${brand.name} 앱을 열어요.`,
  '앱에서 한 번 더 로그인해요. 브라우저의 로그인은 이어지지 않아요.',
  '마이페이지의 알림에서 알림을 켜요.',
];

type Props = { environment: Exclude<PushEnvironment, typeof PushEnvironment.READY> };

/** 이 브라우저에서 바로 켤 수 없을 때 무엇을 해야 하는지 알려준다. */
export default function PushEnvironmentGuide({ environment }: Props) {
  const toast = useToast();

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({ tone: 'success', message: '주소를 복사했어요.' });
    } catch {
      toast({ tone: 'error', message: '주소를 복사하지 못했어요. 다시 시도해 주세요.' });
    }
  }

  switch (environment) {
    case PushEnvironment.NEEDS_INSTALL:
      return (
        <div>
          <p className="font-semibold">
            아이폰·아이패드는 홈 화면에 추가하면 알림을 받을 수 있어요
          </p>
          <ol className="mt-3 grid gap-2">
            {installSteps.map((step, index) => (
              <li key={step} className="grid grid-cols-[1.25rem_1fr] gap-2 text-sm leading-relaxed">
                <span className="text-hub-accent font-bold tabular-nums">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      );
    case PushEnvironment.IN_APP_BROWSER:
      return (
        <div>
          <p className="font-semibold">Safari나 Chrome에서 열어 주세요</p>
          <p className="text-hub-muted mt-1 text-sm leading-relaxed">
            다른 앱 안에서 연 화면에서는 알림을 켤 수 없어요.
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={copyAddress}
            className="mt-3 min-h-11 cursor-pointer rounded-xl px-4 text-sm font-semibold"
          >
            주소 복사
          </Button>
        </div>
      );
    case PushEnvironment.BLOCKED:
      return (
        <div>
          <p className="font-semibold">이 브라우저에서 알림이 차단되어 있어요</p>
          <p className="text-hub-muted mt-1 text-sm leading-relaxed">
            브라우저나 휴대폰 설정의 알림에서 {brand.name}을 허용한 뒤 이 화면을 새로고침해 주세요.
          </p>
        </div>
      );
    case PushEnvironment.UNSUPPORTED:
      return (
        <div>
          <p className="font-semibold">이 브라우저는 알림을 지원하지 않아요</p>
          <p className="text-hub-muted mt-1 text-sm leading-relaxed">
            최신 Chrome, Safari, Edge, Firefox에서 켤 수 있어요.
          </p>
        </div>
      );
  }
}
