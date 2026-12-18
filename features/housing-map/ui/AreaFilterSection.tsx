import { AREA_PRESETS, areaLabel, areaValue, MapFilterSection } from '../lib/mapFilterOptions';
import type { MapFilters } from '../lib/mapSearchParams';
import ChoiceGrid from './ChoiceGrid';
import FilterSection from './FilterSection';

type Props = { draft: MapFilters; onChange: (values: Partial<MapFilters>) => void };

export default function AreaFilterSection({ draft, onChange }: Props) {
  const area = areaValue(draft);
  const presets: { value: string; label: string; sub?: string }[] = AREA_PRESETS.map(
    ({ value, label, pyeong }) => ({ value, label, sub: pyeong }),
  );
  const options = [
    { value: '', label: '전체' },
    ...(!area || AREA_PRESETS.some(({ value }) => value === area)
      ? []
      : [{ value: area, label: areaLabel(area) }]),
    ...presets,
  ];

  return (
    <FilterSection id={MapFilterSection.AREA} title="전용면적" hint="주택형 하나라도 맞으면 보여요">
      <ChoiceGrid
        columns={options.length > 5 ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-5'}
        options={options}
        isPressed={(value) => value === area}
        onPress={(value) => {
          const [min, max] = value.split('-');
          onChange({
            areaMin: min ? Number(min) : null,
            areaMax: max ? Number(max) : null,
          });
        }}
      />
    </FilterSection>
  );
}
