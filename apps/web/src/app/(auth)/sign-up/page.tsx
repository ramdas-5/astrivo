import { redirect } from 'next/navigation';
import { optionalSession } from '@/lib/session';
import { SignUpForm } from '@/components/auth/sign-up-form';

export const metadata = { title: 'Create account' };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await optionalSession();
  if (session) redirect('/home');
  const params = await searchParams;
  const next = typeof params.next === 'string' && params.next.startsWith('/') ? params.next : undefined;
  return <SignUpForm next={next} />;
}
