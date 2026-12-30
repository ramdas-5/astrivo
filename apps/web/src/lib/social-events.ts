/** Requests the app shell to refetch friend request and unread counters. */
export const SOCIAL_CHANGED_EVENT = 'astrivo:social-changed';

export function notifySocialChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SOCIAL_CHANGED_EVENT));
  }
}
