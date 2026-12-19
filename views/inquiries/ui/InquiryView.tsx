import InquiryForm from '@/features/inquiry-forms/ui/InquiryForm';

import PageHeading from '@/shared/ui/PageHeading';

export default function InquiryView() {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <div className="mx-auto max-w-[36rem]">
          <PageHeading
            title="문의하기"
            description="공고 정보 오류, 이용 중 불편한 점, 제안을 보내 주세요."
          />
          <div className="hub-card hub-card-body">
            <InquiryForm />
          </div>
        </div>
      </div>
    </main>
  );
}
