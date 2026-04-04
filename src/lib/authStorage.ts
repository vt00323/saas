const shouldClearAuthKey = (key: string) =>
  key.startsWith("sb-") && key.includes("-auth-token");

const clearMatchingKeys = (storage: Storage | null | undefined) => {
  if (!storage) return;

  for (const key of Object.keys(storage)) {
    if (shouldClearAuthKey(key)) {
      storage.removeItem(key);
    }
  }
};

export const clearSupabaseAuthStorage = () => {
  if (typeof window === "undefined") return;

  clearMatchingKeys(window.localStorage);
  clearMatchingKeys(window.sessionStorage);
};