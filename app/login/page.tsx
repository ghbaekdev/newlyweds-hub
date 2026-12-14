import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import LoginView from '@/views/logins/ui/LoginView';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';

import { AuthIssue } from '@/shared/lib/auth/loginPath';
import { accountPath, getReturnPath } from '@/shared/lib/auth/returnPath';

export const metadata: Metadata = { title: '로그인', robots: { index: false } };

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return <LoginContent searchParams={searchParams} />;
}

async function LoginContent({ searchParams }: Pick<PageProps<'/login'>, 'searchParams'>) {
  const { next: requested, error } = await searchParams;
  if (error !== AuthIssue.SIGN_OUT_FAILED && (await getCurrentAccount())) redirect(accountPath);

  return <LoginView next={getReturnPath(requested)} issue={error} />;
}
