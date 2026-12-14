import 'server-only';

import { geocodeAddress } from '../lib/geocodeAddress';
import { geocodeAddresses } from '../lib/geocodeAddresses';
import { normalizeAddress } from '../lib/normalizeAddress';
import { findGeocodedAddresses } from './findGeocodedAddresses';
import { saveGeocodedAddresses } from './saveGeocodedAddresses';

type Target = { address: string; name?: string };

/**
 * 사전에 없는 주소를 조회해 저장한다. 카카오 키가 없거나 주소가 없으면 하지 않고 null을 돌려준다.
 * 저장한 건수와 조회하지 못한 건수를 돌려준다.
 */
export async function geocodeAndSaveAddresses(
  targets: Target[],
  limit: number,
): Promise<{ saved: number; failed: number } | null> {
  const kakaoKey = process.env.KAKAO_RESTAPI_KEY;
  if (!kakaoKey || !targets.length) return null;
  const known = await findGeocodedAddresses([
    ...new Set(targets.map(({ address }) => normalizeAddress(address))),
  ]);
  const deps = { kakaoKey, vworldKey: process.env.VWORLD_API_KEY };
  const { rows, failed } = await geocodeAddresses({
    targets,
    known,
    geocode: (target) => geocodeAddress(target, deps),
    now: Date.now(),
    limit,
  });
  await saveGeocodedAddresses(rows);
  return { saved: rows.length, failed: failed.length };
}
