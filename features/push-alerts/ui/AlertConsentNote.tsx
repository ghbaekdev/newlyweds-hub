import Link from 'next/link';

/** 켜기 버튼 옆에 두는 동의 안내 */
export default function AlertConsentNote() {
  return (
    <p className="text-hub-muted text-xs leading-relaxed">
      켜면 관심 공고 일정과 조건에 맞는 새 공고 알림을 받는 데 동의해요. 언제든 끌 수 있어요.{' '}
      <Link href="/privacy" className="underline underline-offset-2">
        개인정보처리방침
      </Link>
    </p>
  );
}
