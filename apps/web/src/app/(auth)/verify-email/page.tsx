import { VerifyEmailPanel } from '@/components/auth/verify-email-panel';

export const metadata = { title: 'Verify email' };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === 'string' ? params.token : null;
  return <VerifyEmailPanel token={token} />;
}
