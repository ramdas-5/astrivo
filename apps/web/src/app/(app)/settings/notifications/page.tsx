import { NotificationsForm } from './notifications-form';

export const metadata = {
  title: 'Notification Preferences · Astrivo',
};

export default function SettingsNotificationsPage() {
  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Notifications</h2>
        <p className="text-meta text-muted">
          Configure how and when Astrivo notifies you of activity across your Hubs and direct messages.
        </p>
      </div>

      <NotificationsForm />
    </div>
  );
}
