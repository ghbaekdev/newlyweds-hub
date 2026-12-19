'use client';

import { BellRing, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { NOTICE_SAVED_EVENT } from '@/shared/lib/noticeSavedEvent';
import Button from '@/shared/ui/Button';
import { useToast } from '@/shared/ui/ToastProvider';

import { PushEnvironment } from '../lib/pushEnvironment';
import { getAlertOffer } from '../model/alertActions';
import { usePushDevice } from '../model/usePushDevice';
import AlertConsentNote from './AlertConsentNote';
import ChannelFollowLink, { followChannel } from './ChannelFollowLink';
import PushEnvironmentGuide from './PushEnvironmentGuide';

const ANSWERED_KEY = 'zipalim:alert-offer-answered';

/** 저장소를 막아 둔 브라우저에서는 이번 방문 동안만 기억한다. */
let answered = false;

function hasAnswered() {
  try {
    return answered || localStorage.getItem(ANSWERED_KEY) !== null;
  } catch {
    return answered;
  }
}

function rememberAnswer() {
  answered = true;
  try {
    localStorage.setItem(ANSWERED_KEY, '1');
  } catch {
    // 저장하지 못해도 이번 방문에는 다시 묻지 않는다.
  }
}

/** 공고를 저장하면 알림을 켠 적이 없는 사람에게 한 번 권한다. */
export default function AlertOffer() {
  const [offer, setOffer] = useState<{ publicKey: string | null } | null>(null);

  useEffect(() => {
    async function propose() {
      if (hasAnswered()) return;
      setOffer(await getAlertOffer().catch(() => null));
    }
    window.addEventListener(NOTICE_SAVED_EVENT, propose);
    return () => window.removeEventListener(NOTICE_SAVED_EVENT, propose);
  }, []);

  function close() {
    rememberAnswer();
    setOffer(null);
  }

  return offer && <OfferCard publicKey={offer.publicKey} onClose={close} />;
}

type OfferCardProps = { publicKey: string | null; onClose: () => void };

function OfferCard({ publicKey, onClose }: OfferCardProps) {
  const toast = useToast();
  const { environment, pending, enable } = usePushDevice(publicKey);
  const [guided, setGuided] = useState(false);
  const [enabled, setEnabled] = useState(false);

  async function accept() {
    if (environment !== PushEnvironment.READY) {
      setGuided(true);
      return;
    }
    const error = await enable();
    if (error) {
      toast({ tone: 'error', message: error });
      return;
    }
    rememberAnswer();
    setEnabled(true);
  }

  return (
    <section
      aria-labelledby="alert-offer-title"
      className="border-hub-line text-hub-ink fixed inset-x-4 bottom-[calc(1rem+var(--hub-tab-bar))] z-40 mx-auto max-w-sm rounded-3xl border bg-white p-5 shadow-[0_8px_32px_rgb(25_31_40/0.16)] sm:right-4 sm:left-auto sm:mx-0 sm:w-96"
    >
      <Button
        type="button"
        aria-label="알림 권유 닫기"
        onClick={onClose}
        className="text-hub-muted hover:bg-hub-row-hover absolute top-2 right-2 grid size-11 cursor-pointer place-items-center rounded-full"
      >
        <X aria-hidden="true" className="size-5" />
      </Button>
      <div role="status">
        <h2 id="alert-offer-title" className="flex items-center gap-2 pr-10 text-lg font-bold">
          <BellRing aria-hidden="true" className="text-hub-accent size-5 shrink-0" />
          {enabled ? '이 기기에서 알림을 켰어요' : '마감 전에 알려드릴까요?'}
        </h2>
        {enabled ? (
          <p className="text-hub-muted mt-1 text-sm leading-relaxed">
            새 공고 소식은 {followChannel.name}에서도 받아볼 수 있어요.
          </p>
        ) : (
          !guided && (
            <p className="text-hub-muted mt-1 text-sm leading-relaxed">
              저장한 공고의 접수 시작과 마감 3일 전에 알림을 보내요.
            </p>
          )
        )}
      </div>
      {enabled ? (
        <div className="mt-4 grid">
          <ChannelFollowLink onClick={onClose} />
        </div>
      ) : guided && environment && environment !== PushEnvironment.READY ? (
        <div className="mt-4">
          <PushEnvironmentGuide environment={environment} />
        </div>
      ) : (
        <div className="mt-4 grid gap-3">
          <Button
            type="button"
            variant="primary"
            pending={pending}
            disabled={environment === null}
            onClick={accept}
            className="min-h-12 cursor-pointer rounded-xl px-4"
          >
            알림 켜기
          </Button>
          <AlertConsentNote />
        </div>
      )}
    </section>
  );
}
