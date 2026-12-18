/** 로그인 전에 담아 둔 조건을 계정에 저장할지 묻는 화면. `next`는 답한 뒤 갈 주소 */
export function guestImportPath(next: string) {
  return `/my-page/conditions/import?${new URLSearchParams({ next })}`;
}
