import Link from 'next/link';
import { Check } from 'lucide-react';
import { buttonClass } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'Pricing' };

const plans = [
  {
    name: 'Personal',
    price: 'Free',
    summary: 'For one person learning the shape of a Hub.',
    features: [
      'Up to 3 Hubs you own',
      'Persistent text chat',
      'Voice rooms when media is configured',
      'Session and privacy controls',
      'Data export',
    ],
    cta: { href: '/sign-up', label: 'Create account' },
    tone: 'secondary' as const,
  },
  {
    name: 'Community',
    price: 'Free while in launch',
    summary: 'For a real community that needs roles and moderation.',
    features: [
      'Unlimited Hubs you own',
      'Roles and room permission overrides',
      'Invites with expiry and use limits',
      'Moderation history and audit log',
      'Direct messages',
      'Reports and resolution',
    ],
    cta: { href: '/sign-up', label: 'Start a community' },
    tone: 'primary' as const,
    featured: true,
  },
  {
    name: 'Hosted',
    price: 'Contact us',
    summary: 'For organisations that need their own media and mail.',
    features: [
      'Self-managed LiveKit deployment',
      'SMTP or provider email delivery',
      'Redis-backed multi-instance gateway',
      'Operational health endpoints',
      'Guided migration and seeding',
    ],
    cta: { href: '/help#contact', label: 'Read deployment help' },
    tone: 'secondary' as const,
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
      <div className="max-w-2xl">
        <Badge tone="accent">Honest pricing</Badge>
        <h1 className="mt-3 text-hero font-semibold tracking-tight">Free where it should be</h1>
        <p className="mt-3 text-body text-ink-secondary">
          Astrivo is in launch. Core community features are free, and no plan claims a capability
          that this deployment cannot deliver. Paid tiers are a flagged future feature, not a
          checkout button that fails.
        </p>
      </div>

      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {plans.map((plan) => (
          <section
            key={plan.name}
            aria-labelledby={`plan-${plan.name}`}
            className={`flex flex-col gap-5 rounded-lg border p-6 ${
              plan.featured
                ? 'border-accent/50 bg-raised/35 shadow-raised'
                : 'border-line/35 bg-surface'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id={`plan-${plan.name}`} className="text-section font-semibold">
                {plan.name}
              </h2>
              {plan.featured ? <Badge tone="accent">Recommended</Badge> : null}
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-page font-semibold">{plan.price}</p>
              <p className="text-meta text-muted">{plan.summary}</p>
            </div>
            <ul className="flex flex-1 flex-col gap-2">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-meta text-ink-secondary">
                  <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            <Link href={plan.cta.href} className={buttonClass(plan.tone, 'md', 'w-full')}>
              {plan.cta.label}
            </Link>
          </section>
        ))}
      </div>

      <p className="mt-8 text-caption text-muted">
        Astrivo does not currently process payments. If paid plans are enabled later, the
        FEATURE_PAID_PLANS flag and a payment provider will gate the interface explicitly.
      </p>
    </div>
  );
}
