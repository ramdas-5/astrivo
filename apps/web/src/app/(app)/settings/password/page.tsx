import { PasswordForm } from './password-form';

export const metadata = {
  title: 'Update Password · Astrivo',
};

export default function SettingsPasswordPage() {
  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Change Password</h2>
        <p className="text-meta text-muted">
          Ensure your account stays secure by choosing a strong, unique passphrase with at least 10 characters.
        </p>
      </div>

      <PasswordForm />
    </div>
  );
}
