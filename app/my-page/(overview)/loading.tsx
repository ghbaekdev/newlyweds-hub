import MyPageLoading from '@/views/my-pages/ui/MyPageLoading';

// 이 로딩은 마이페이지 본문에만 쓴다. 조건 입력·탈퇴 화면은 각자의 로딩을 쓴다.
export default function Loading() {
  return <MyPageLoading />;
}
