'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button, buttonClass } from '@/components/ui/button';
import { Field, SelectField, TextAreaField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';

export function ReportForm({
  hubId,
  initialTargetId,
  initialTargetType,
}: {
  hubId: string;
  initialTargetId: string;
  initialTargetType: 'message' | 'user';
}) {
  const router = useRouter();
  const toast = useToast();

  const [targetType, setTargetType] = useState<'message' | 'user'>(initialTargetType);
  const [targetId, setTargetId] = useState(initialTargetId);
  const [reason, setReason] = useState('Harassment or abusive behavior');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetId.trim()) {
      toast.error('Target identifier is required.');
      return;
    }

    setLoading(true);
    try {
      await apiFetch('/api/v1/reports', {
        method: 'POST',
        body: JSON.stringify({
          hubId,
          targetType,
          targetId: targetId.trim(),
          reason,
          details: details.trim() || undefined,
        }),
      });

      toast.success('Report submitted. A Hub moderator will review this promptly.');
      router.push(`/h/${hubId}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-5 rounded-md border border-line/30 bg-surface p-6 shadow-raised"
    >
      <SelectField
        label="Report Category"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        options={[
          { value: 'Harassment or abusive behavior', label: 'Harassment or abusive behavior' },
          { value: 'Spam, bot, or unwanted promotion', label: 'Spam, bot, or unwanted promotion' },
          { value: 'Inappropriate or harmful media', label: 'Inappropriate or harmful media' },
          { value: 'Doxxing or personal data leak', label: 'Doxxing or personal data leak' },
          { value: 'Other policy violation', label: 'Other policy violation' },
        ]}
      />

      <SelectField
        label="Target Type"
        value={targetType}
        onChange={(e) => setTargetType(e.target.value as 'message' | 'user')}
        options={[
          { value: 'user', label: 'Member / User Account' },
          { value: 'message', label: 'Specific Chat Message' },
        ]}
      />

      <Field
        label="Target ID"
        value={targetId}
        onChange={(e) => setTargetId(e.target.value)}
        required
        hint="The UUID of the member or message being reported."
      />

      <TextAreaField
        label="Additional Details (Optional)"
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        rows={4}
        placeholder="Provide any context that will help the moderation team investigate…"
      />

      <div className="flex items-center justify-between gap-3 pt-3 border-t border-line/25">
        <Link href={`/h/${hubId}`} className={buttonClass('quiet', 'md')}>
          Cancel
        </Link>
        <Button variant="destructive" size="md" type="submit" loading={loading}>
          <ShieldAlert className="size-4" aria-hidden="true" />
          Submit Confidential Report
        </Button>
      </div>
    </form>
  );
}
