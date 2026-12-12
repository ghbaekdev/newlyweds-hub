/** 마이그레이션을 적용하기 전의 DB에서 나는 오류인지 확인한다. */
export function missingTable(error: { code: string } | null) {
  return error?.code === '42P01' || error?.code === 'PGRST205';
}
