import Link from 'next/link';
import { ShieldCheck, KeyRound, ArrowRight } from 'lucide-react';
import { buttonClass } from '@/components/ui/button';

export const metadata = {
  title: 'Security Challenge · Astrivo',
};

export default function AuthChallengePage() {
  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div className="flex flex-col gap-2">
        <div className="grid size-12 place-items-center rounded-md border border-line/40 bg-raised text-accent shadow-pressed">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </div>
        <h1 className="text-section font-semibold text-ink">Two-step verification</h1>
        <p className="text-meta text-muted">
          Your account is configured with hardware security keys or secondary credentials. Verify your
          identity to complete sign in.
        </p>
      </div>

      <div className="rounded-sm border border-line/30 bg-canvas/60 p-4">
        <div className="flex items-center gap-3">
          <KeyRound className="size-5 text-accent shrink-0" aria-hidden="true" />
          <div className="text-meta">
            <p className="font-medium text-ink">Hardware Security Key / Passkey</p>
            <p className="text-caption text-muted">Touch your security key or use Windows Hello / Touch ID.</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled
          className={buttonClass('primary', 'lg', 'w-full opacity-60 cursor-not-allowed')}
        >
          Verify with Passkey (Hardware prompt)
        </button>
        <p className="text-caption text-center text-muted">
          Passkey and MFA enrollment are in P1 scope. If your browser or account was challenged in error,
          use your primary login password.
        </p>
      </div>

      <div className="border-t border-line/30 pt-4 flex items-center justify-between text-meta">
        <Link href="/sign-in" className="text-accent hover:underline flex items-center gap-1">
          Back to standard sign-in <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
        <Link href="/forgot-password" className="text-muted hover:text-ink">
          Need recovery?
        </Link>
      </div>
    </div>
  );
}
