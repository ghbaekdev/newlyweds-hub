/** 사전 키로 쓰는 주소. 앞뒤 공백을 떼고 연속 공백을 하나로 줄인다. */
export function normalizeAddress(address: string): string {
  return address.trim().replace(/\s+/g, ' ');
}
