import Link from 'next/link';
import { Sparkles, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';

export const metadata = { title: 'Nova · Astrivo' };

export default function NovaPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center p-6 text-center">
      <div className="w-full rounded-md border border-line/30 bg-surface p-8 sm:p-12 shadow-raised flex flex-col items-center gap-4">
        <div className="grid size-16 place-items-center rounded-full bg-raised border border-line/40 text-accent shadow-pressed">
          <Sparkles className="size-8" aria-hidden="true" />
        </div>

        <div className="flex items-center gap-2">
          <h1 className="text-section font-bold text-ink">Nova Assistant</h1>
          <Badge tone="accent">Roadmap P2</Badge>
        </div>

        <p className="max-w-md text-meta text-muted">
          Nova is Astrivo&apos;s upcoming permission-scoped community assistant. Unlike platform bots that read
          all conversations, Nova only processes messages when explicitly invoked in authorized rooms, with
          zero retention for model training.
        </p>

        <div className="my-2 rounded-sm border border-line/25 bg-canvas/60 p-4 text-caption text-muted text-left max-w-md">
          <p className="font-semibold text-ink mb-1">Architecture Boundary Notice:</p>
          <p>
            Feature flag <code>FEATURE_AI=false</code>. Core Astrivo messaging and media never depend on
            third-party AI provider availability.
          </p>
        </div>

        <Link href="/home" className={buttonClass('primary', 'md')}>
          Return to Hubs <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
