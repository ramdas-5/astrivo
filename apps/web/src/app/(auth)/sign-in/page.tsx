import { redirect } from 'next/navigation';
import { optionalSession } from '@/lib/session';
import { SignInForm } from '@/components/auth/sign-in-form';

export const metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await optionalSession();
  if (session) redirect('/home');
  const params = await searchParams;
  const next = typeof params.next === 'string' && params.next.startsWith('/') ? params.next : undefined;
  return <SignInForm next={next} />;
}
