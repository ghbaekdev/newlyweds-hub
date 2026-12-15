import AppScreen from '@/shared/ui/AppScreen';
import Skeleton from '@/shared/ui/Skeleton';

import { loginHeadline, loginPerks } from './LoginView';

/** LoginView와 같은 틀. 문구는 그대로 두고 버튼 자리만 비운다. */
export default function LoginLoading() {
  return (
    <AppScreen>
      <div aria-busy="true" className="contents">
        <div className="h-14" />
        <section className="mx-auto w-full max-w-md px-1 pt-2">
          <Skeleton className="bg-hub-filter-blue-surface size-14 rounded-2xl" />
          <h1 className="mt-6 text-[1.75rem] leading-snug font-bold tracking-tight">
            {loginHeadline.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h1>
          <ul className="mt-9 grid gap-5">
            {loginPerks.map(({ title, description }) => (
              <li key={title} className="grid grid-cols-[2.5rem_1fr] items-center gap-3.5">
                <Skeleton className="bg-hub-soft size-6 justify-self-center rounded-md" />
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="text-hub-muted block text-sm">{description}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <p role="status" className="sr-only">
          로그인 정보를 확인하는 중이에요.
        </p>
        <div className="mx-auto mt-auto grid w-full max-w-md gap-1.5 px-1 pt-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Skeleton className="h-[3.375rem] w-full rounded-xl" />
          <Skeleton className="h-[3.375rem] w-full rounded-xl" />
          <div className="flex min-h-11 items-center justify-center">
            <Skeleton className="bg-hub-soft h-4 w-32" />
          </div>
        </div>
      </div>
    </AppScreen>
  );
}
