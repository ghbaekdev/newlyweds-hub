import type { NextRequest } from 'next/server';

import { startSocialLogin } from '@/features/account-sessions/model/startSocialLogin';

import { AuthProvider } from '@/entities/accounts/model/types';

export function POST(request: NextRequest) {
  return startSocialLogin(request, AuthProvider.KAKAO);
}
