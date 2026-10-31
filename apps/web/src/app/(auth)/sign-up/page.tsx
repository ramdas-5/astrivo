import { redirect } from 'next/navigation';
import { optionalSession } from '@/lib/session';
import { SignUpForm } from '@/components/auth/sign-up-form';

export const metadata = { title: 'Create account' };

export default async function SignUpPage() {
  const session = await optionalSession();
  if (session) redirect('/home');
  return <SignUpForm />;
}
