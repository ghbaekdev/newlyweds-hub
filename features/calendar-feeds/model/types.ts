/** 구독 피드의 종일 일정 한 건. on은 YYYY-MM-DD */
export type FeedEvent = {
  uid: string;
  on: string;
  summary: string;
  description: string;
  url: string;
};
