/** 희망 지역은 시·도 단위로 쓴다. 예전에 저장한 "시·도|시·군·구"는 시·도로 읽는다. */
export function toDesiredProvinces(regions: string[]): string[] {
  return [...new Set(regions.map((region) => region.split('|')[0]))];
}
