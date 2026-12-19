'use client';

import Link from 'next/link';
import { Switch } from 'radix-ui';
import { useOptimistic, useState, useTransition } from 'react';

import type { AlertSettings } from '@/entities/push-alerts/model/types';
import { AlertKind } from '@/entities/push-alerts/model/types';

import Button from '@/shared/ui/Button';
import Skeleton from '@/shared/ui/Skeleton';
import { useToast } from '@/shared/ui/ToastProvider';

import { PushEnvironment } from '../lib/pushEnvironment';
import { changeAlertKind } from '../model/alertActions';
import { usePushDevice } from '../model/usePushDevice';
import AlertConsentNote from './AlertConsentNote';
import ChannelFollowLink, { followChannel } from './ChannelFollowLink';
import PushEnvironmentGuide from './PushEnvironmentGuide';

const kinds = [
  { kind: AlertKind.OPENS, label: '접수 시작', description: '관심 공고의 접수가 시작되는 날' },
  { kind: AlertKind.CLOSES, label: '마감 임박', description: '관심 공고의 마감 3일 전' },
  { kind: AlertKind.WINNERS, label: '당첨자 발표', description: '관심 분양 공고의 발표일' },
  {
    kind: AlertKind.MATCHES,
    label: '조건에 맞는 새 공고',
    description: '희망 지역에 새 공고가 올라온 날',
  },
];

type Props = {
  /** 켠 적이 없으면 null, 불러오지 못했으면 undefined */
  settings: AlertSettings | null | undefined;
  /** 내 조건에 희망 지역이 있는지 */
  hasRegions: boolean;
  publicKey: string | null;
};

export default function AlertSettingsPanel({ settings, hasRegions, publicKey }: Props) {
  const toast = useToast();
  const device = usePushDevice(publicKey);
  const [, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(settings);
  /** 이 화면에서 방금 알림을 켰는지. 켠 직후에만 소식 채널을 권한다. */
  const [justEnabled, setJustEnabled] = useState(false);

  async function toggleDevice() {
    const enabling = !device.subscribed;
    const error = await (enabling ? device.enable() : device.disable());
    setJustEnabled(enabling && !error);
    toast(
      error
        ? { tone: 'error', message: error }
        : {
            tone: 'success',
            message: device.subscribed ? '이 기기의 알림을 껐어요.' : '이 기기에서 알림을 켰어요.',
          },
    );
  }

  function toggleKind(kind: AlertKind, enabled: boolean) {
    startTransition(async () => {
      if (shown) setShown({ ...shown, [kind]: enabled });
      const error = await changeAlertKind(kind, enabled).catch(
        () => '알림 설정을 바꾸지 못했어요. 다시 시도해 주세요.',
      );
      if (error) toast({ tone: 'error', message: error });
    });
  }

  return (
    <div className="grid gap-3 sm:gap-4">
      <section aria-labelledby="alert-device" className="hub-card p-5 sm:p-7">
        <h2 id="alert-device" className="text-lg font-bold">
          {device.subscribed ? '이 기기에서 알림을 받고 있어요' : '마감 전에 알려드려요'}
        </h2>
        <p className="text-hub-muted mt-1 text-sm leading-relaxed">
          관심 공고의 일정과 조건에 맞는 새 공고를 하루에 종류별로 한 번만 보내요.
        </p>
        <div className="mt-4" aria-live="polite">
          {device.environment === null ? (
            <Skeleton className="h-12 rounded-xl" />
          ) : device.subscribed || device.environment === PushEnvironment.READY ? (
            <div className="grid gap-3">
              <Button
                type="button"
                variant={device.subscribed ? 'secondary' : 'primary'}
                pending={device.pending}
                onClick={toggleDevice}
                className="min-h-13 cursor-pointer rounded-[0.875rem] px-4 font-bold"
              >
                {device.subscribed ? '이 기기에서 끄기' : '알림 켜기'}
              </Button>
              {!device.subscribed && <AlertConsentNote />}
              {device.subscribed && justEnabled && (
                <div className="border-hub-canvas mt-1 grid gap-3 border-t pt-4">
                  <p className="text-hub-muted text-sm leading-relaxed">
                    새 공고 소식은 {followChannel.name}에서도 받아볼 수 있어요.
                  </p>
                  <ChannelFollowLink />
                </div>
              )}
            </div>
          ) : (
            <PushEnvironmentGuide environment={device.environment} />
          )}
        </div>
      </section>

      {shown === undefined && (
        <p role="status" className="hub-card text-hub-muted p-5 text-sm sm:px-7">
          알림 설정을 불러오지 못했어요. 새로고침해 주세요.
        </p>
      )}
      {shown && (
        <section aria-labelledby="alert-kinds" className="hub-card p-5 sm:p-7">
          <h2 id="alert-kinds" className="mb-1 text-lg font-bold">
            받을 알림
          </h2>
          <ul className="divide-hub-canvas divide-y">
            {kinds.map(({ kind, label, description }) => {
              const locked = kind === AlertKind.MATCHES && !hasRegions;
              const checked = shown[kind] && !locked;
              return (
                <li key={kind} className="flex min-h-16 items-center justify-between gap-4 py-3">
                  <div>
                    <label htmlFor={`alert-${kind}`} className="font-semibold">
                      {label}
                    </label>
                    <p className="text-hub-muted mt-0.5 text-sm">
                      {locked ? (
                        <Link
                          href="/my-page/conditions"
                          className="text-hub-accent font-semibold underline underline-offset-2"
                        >
                          희망 지역을 입력하면 켤 수 있어요
                        </Link>
                      ) : (
                        description
                      )}
                    </p>
                  </div>
                  <Switch.Root
                    id={`alert-${kind}`}
                    checked={checked}
                    disabled={locked}
                    onCheckedChange={(next) => toggleKind(kind, next)}
                    className="bg-hub-control data-[state=checked]:bg-primary focus-visible:outline-ring relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full before:absolute before:-inset-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-safe:transition-colors"
                  >
                    <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.2)] data-[state=checked]:translate-x-[1.125rem] motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out" />
                  </Switch.Root>
                </li>
              );
            })}
          </ul>
          <p className="text-hub-muted mt-3 text-xs leading-relaxed">
            임대 공고는 발표일이 공고마다 달라 당첨자 발표를 알려드리지 못해요. 알림이 늦거나 오지
            않을 수 있으니 마감은 공식 공고에서도 확인해 주세요.
          </p>
        </section>
      )}
    </div>
  );
}
