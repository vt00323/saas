export const SOCIAL_REGISTRATION_KEY = "social_registration_user";

export type SocialProviders = { google: boolean; apple: boolean };

/** Public provider availability; no private provider credentials are requested. */
export async function fetchSocialProviders(): Promise<SocialProviders> {
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
  });
  if (!response.ok) throw new Error("Unable to check sign-in providers");
  const settings = await response.json();
  return { google: settings.external?.google === true, apple: settings.external?.apple === true };
}

export function getSafeLoginRedirect(value: string | null): string | null {
  return value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : null;
}

/** New OAuth accounts must finish all existing registration fields. */
export function isNewSocialAccount(createdAt: string, startedAt: number): boolean {
  const created = Date.parse(createdAt);
  return Number.isFinite(startedAt) && startedAt > 0 && Number.isFinite(created) && created >= startedAt - 1000;
}
