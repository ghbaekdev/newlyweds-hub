import Skeleton from '@/shared/ui/Skeleton';

import { loginDescription } from './LoginView';

/** LoginView와 같은 가운데 단. 제목과 안내는 그대로 두고 버튼 자리만 비운다. */
export default function LoginLoading() {
  return (
    <main className="hub-page" aria-busy="true">
      <div className="hub-container hub-page-content">
        <section className="mx-auto max-w-xl sm:mt-8">
          <h1 className="hub-page-heading">로그인</h1>
          <p className="text-hub-muted mt-3 text-sm leading-relaxed">{loginDescription}</p>
          <p role="status" className="sr-only">
            로그인 정보를 확인하는 중이에요.
          </p>
          <Skeleton className="mt-6 h-12 w-full rounded-lg" />
          <div className="mt-3 flex min-h-11 items-center">
            <Skeleton className="bg-hub-soft h-4 w-48" />
          </div>
        </section>
      </div>
    </main>
  );
}
