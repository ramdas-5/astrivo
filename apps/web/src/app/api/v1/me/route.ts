import { updatePreferencesSchema, updateProfileSchema } from '@astrivo/contracts';
import { getMe, updatePreferences, updateProfile } from '@astrivo/core';
import { db, defineProtectedRoute, defineRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineRoute(async (_request, { user }) => {
  if (!user) return { me: null };
  return getMe(db(), user.user.id);
});

const patchSchema = updateProfileSchema.extend({
  preferences: updatePreferencesSchema.optional(),
});

export const PATCH = defineProtectedRoute(async (request, { user }) => {
  const input = await readJson(request, patchSchema);
  const { preferences, ...profile } = input;
  await updateProfile(db(), user.id, profile);
  if (preferences) await updatePreferences(db(), user.id, preferences);
  return getMe(db(), user.id);
});
