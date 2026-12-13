import { mapLimit } from '../../housing-notices/lib/mapLimit.ts';
import {
  GEOCODE_MAX_ATTEMPTS,
  type GeocodedAddress,
  type GeocodeResult,
  GeocodeStatus,
} from '../model/types.ts';
import { normalizeAddress } from './normalizeAddress.ts';

type GeocodeTarget = { address: string; name?: string };

/** 카카오 로컬 API가 한꺼번에 몰리면 429를 준다. */
const CONCURRENT_LOOKUPS = 2;

function needsLookup(known: GeocodedAddress | undefined) {
  if (!known) return true;
  return known.status === GeocodeStatus.NOT_FOUND && known.attempts < GEOCODE_MAX_ATTEMPTS;
}

/**
 * 사전에 없는 주소와 다시 볼 `not_found` 주소만 조회해 저장할 행을 만든다.
 * 조회가 던지면(HTTP 오류·쿼터) 행을 만들지 않고 `failed`에 넣어 다음 실행에 다시 본다.
 */
export async function geocodeAddresses(input: {
  targets: GeocodeTarget[];
  known: GeocodedAddress[];
  geocode: (target: GeocodeTarget) => Promise<GeocodeResult>;
  now: number;
  limit?: number;
}): Promise<{ rows: GeocodedAddress[]; failed: string[] }> {
  const known = new Map(input.known.map((row) => [normalizeAddress(row.address), row]));
  const targets = new Map<string, GeocodeTarget>();
  for (const target of input.targets) {
    const address = normalizeAddress(target.address);
    if (!address || targets.has(address) || !needsLookup(known.get(address))) continue;
    const name = target.name?.trim();
    targets.set(address, name ? { address, name } : { address });
  }
  const queue = [...targets.values()].slice(0, input.limit ?? Infinity);
  const updatedAt = new Date(input.now).toISOString();

  const failed: string[] = [];
  const results = await mapLimit(queue, CONCURRENT_LOOKUPS, async (target) => {
    try {
      const result = await input.geocode(target);
      const attempts = (known.get(target.address)?.attempts ?? 0) + 1;
      return { ...result, address: target.address, attempts, updatedAt };
    } catch {
      failed.push(target.address);
      return null;
    }
  });
  const rows = results.filter((row): row is GeocodedAddress => row !== null);
  return { rows, failed: queue.map(({ address }) => address).filter((a) => failed.includes(a)) };
}
