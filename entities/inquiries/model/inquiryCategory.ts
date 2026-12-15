export const InquiryCategory = {
  NOTICE_ERROR: 'notice_error',
  SERVICE_ISSUE: 'service_issue',
  SUGGESTION: 'suggestion',
  OTHER: 'other',
} as const;

export type InquiryCategory = (typeof InquiryCategory)[keyof typeof InquiryCategory];

export const InquiryCategoryLabel: Record<InquiryCategory, string> = {
  [InquiryCategory.NOTICE_ERROR]: '공고 정보 오류',
  [InquiryCategory.SERVICE_ISSUE]: '이용 중 문제',
  [InquiryCategory.SUGGESTION]: '제안',
  [InquiryCategory.OTHER]: '기타',
};

export const InquiryCategoryOptions = Object.values(InquiryCategory).map((value) => ({
  value,
  label: InquiryCategoryLabel[value],
}));
