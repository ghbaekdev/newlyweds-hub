export const ApplicationStatus = {
  OPEN: '접수 중',
  UPCOMING: '접수 예정',
  CLOSED: '접수 종료',
  UNKNOWN: '접수 일정 확인 필요',
} as const;
export type ApplicationStatus = (typeof ApplicationStatus)[keyof typeof ApplicationStatus];
