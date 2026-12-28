import { eq } from 'drizzle-orm';
import {
  userPreferences,
  userProfiles,
  users,
  type Database,
} from '@astrivo/database';

export interface ProfileUpdate {
  displayName?: string;
  bio?: string;
  pronouns?: string;
  location?: string;
  links?: string[];
}

export async function updateProfile(
  db: Database,
  userId: string,
  input: ProfileUpdate,
): Promise<void> {
  await db.transaction(async (tx) => {
    if (input.displayName !== undefined) {
      await tx
        .update(users)
        .set({ displayName: input.displayName.trim(), updatedAt: new Date() })
        .where(eq(users.id, userId));
    }
    await tx
      .insert(userProfiles)
      .values({
        userId,
        bio: input.bio?.trim() || null,
        pronouns: input.pronouns?.trim() || null,
        location: input.location?.trim() || null,
        links: input.links?.slice(0, 4) ?? [],
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          ...(input.bio !== undefined ? { bio: input.bio.trim() || null } : {}),
          ...(input.pronouns !== undefined ? { pronouns: input.pronouns.trim() || null } : {}),
          ...(input.location !== undefined ? { location: input.location.trim() || null } : {}),
          ...(input.links !== undefined ? { links: input.links.slice(0, 4) } : {}),
          updatedAt: new Date(),
        },
      });
  });
}

export interface PreferencesUpdate {
  theme?: 'dark' | 'light' | 'system';
  reducedMotion?: boolean;
  messageDensity?: 'comfortable' | 'compact';
}

export async function updatePreferences(
  db: Database,
  userId: string,
  input: PreferencesUpdate,
): Promise<void> {
  const values = {
    ...(input.theme !== undefined ? { theme: input.theme } : {}),
    ...(input.reducedMotion !== undefined ? { reducedMotion: input.reducedMotion } : {}),
    ...(input.messageDensity !== undefined ? { messageDensity: input.messageDensity } : {}),
    updatedAt: new Date(),
  };

  await db
    .insert(userPreferences)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: userPreferences.userId, set: values });
}
