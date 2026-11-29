import { BenefitGroup } from '@/entities/benefits/model/personalizedBenefits';

export const personalizedBenefitsPath = '/benefits/personalized';

export function personalizedBenefitsUrl(group: string, region: string) {
  const params = new URLSearchParams();
  if (group === BenefitGroup.HOUSING || group === BenefitGroup.LIFE) params.set('group', group);
  if (region) params.set('moveTo', region);
  return params.size ? `${personalizedBenefitsPath}?${params}` : personalizedBenefitsPath;
}
