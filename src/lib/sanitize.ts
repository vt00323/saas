import DOMPurify from "dompurify";

/**
 * Sanitizes strings to prevent XSS attacks.
 */
export const sanitizeText = (text: string | null | undefined): string => {
  if (!text) return "";
  return DOMPurify.sanitize(text.trim(), {
    ALLOWED_TAGS: [], // No HTML allowed for branding fields
    ALLOWED_ATTR: [],
  });
};

/**
 * Validates and sanitizes a URL string.
 */
export const sanitizeUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  const sanitized = DOMPurify.sanitize(url.trim());
  try {
    const parsed = new URL(sanitized);
    if (["http:", "https:"].includes(parsed.protocol)) {
      return sanitized;
    }
    return null;
  } catch {
    return null;
  }
};

/**
 * Sanitizes Instagram handles.
 */
export const sanitizeInstagram = (handle: string | null | undefined): string => {
  if (!handle) return "";
  // Remove @ if present and any invalid characters
  return handle.trim().replace(/^@/, "").replace(/[^a-zA-Z0-9._]/g, "");
};

/**
 * Safe localStorage wrapper with try/catch.
 */
export const safeStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn(`Error reading from localStorage: ${key}`, e);
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn(`Error writing to localStorage: ${key}`, e);
    }
  },
};
