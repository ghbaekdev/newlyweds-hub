'use client';

import { PushEnvironment } from '../lib/pushEnvironment';
import { usePushDevice } from '../model/usePushDevice';
import PushEnvironmentGuide from './PushEnvironmentGuide';

/** 아이폰·아이패드 브라우저에서만 홈 화면에 추가하는 법을 보여준다. 설치한 앱에서는 숨긴다. */
export default function InstallGuide() {
  const { environment } = usePushDevice(null);
  if (environment !== PushEnvironment.NEEDS_INSTALL) return null;
  return (
    <div className="bg-hub-filter-surface rounded-2xl p-5">
      <PushEnvironmentGuide environment={environment} />
    </div>
  );
}
