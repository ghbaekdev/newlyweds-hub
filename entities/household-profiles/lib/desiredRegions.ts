import regions from '../../../data/regions.json' with { type: 'json' };

const regionMap: Record<string, readonly string[]> = regions;

/** 자치구는 공고가 딱 맞게 적히는 일이 드물어 희망 지역으로 고르지 않는다. */
const isAutonomousDistrict = (district: string) => district.endsWith('구');

/** 희망 지역으로 고를 수 있는 시·군. 서울처럼 구로만 나뉘는 시·도는 비어 있다. */
export function desiredDistricts(province: string): string[] {
  const districts = Object.hasOwn(regionMap, province) ? regionMap[province] : [];
  return districts.filter((district) => !isAutonomousDistrict(district));
}

/** 희망 지역은 시·도 또는 "시·도|시·군"으로 쓴다. 예전에 저장한 "시·도|구"는 시·도로 읽는다. */
export function toDesiredRegions(values: string[]): string[] {
  return [
    ...new Set(
      values.map((value) => {
        const [province, district] = value.split('|');
        return district && !isAutonomousDistrict(district) ? value : province;
      }),
    ),
  ];
}
