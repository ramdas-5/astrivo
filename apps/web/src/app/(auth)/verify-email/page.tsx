import { redirect } from 'next/navigation';

export const metadata = { title: 'Verify email' };

export default function VerifyEmailPage() {
  redirect('/home');
}
