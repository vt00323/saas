/**
 * SECURITY LAYER 6: Global input sanitization utilities
 * Prevents XSS, validates types, and strips unexpected fields.
 */

/** Remove HTML tags and script content from a string */
export function stripHtml(input: string): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/data:\s*text\/html/gi, "")
    .trim();
}

/** Sanitize a string value: strip HTML, trim, enforce max length */
export function sanitizeString(input: unknown, maxLength = 500): string {
  if (typeof input !== "string") return "";
  return stripHtml(input).slice(0, maxLength);
}

/** Sanitize an email */
export function sanitizeEmail(input: unknown): string {
  if (typeof input !== "string") return "";
  const cleaned = input.toLowerCase().trim().slice(0, 254);
  // Basic email pattern check
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return "";
  return cleaned;
}

/** Sanitize an Instagram handle or link */
export function sanitizeInstagram(input: string): string {
  if (!input) return "";
  return input.replace(/@/g, "").replace(/https?:\/\/(www\.)?instagram\.com\//i, "").split("/")[0].trim();
}


/** Sanitize a phone number (only digits, 10-15 chars) */
export function sanitizePhone(input: unknown): string {
  if (typeof input !== "string") return "";
  const digits = input.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return "";
  return digits;
}

/** Whitelist only allowed fields from an object */
export function whitelistFields<T extends Record<string, unknown>>(
  obj: T,
  allowedFields: string[]
): Partial<T> {
  const result: Partial<T> = {};
  for (const field of allowedFields) {
    if (field in obj) {
      (result as Record<string, unknown>)[field] = obj[field];
    }
  }
  return result;
}

/** Validate that a value is a valid UUID */
export function isValidUUID(input: unknown): boolean {
  if (typeof input !== "string") return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input);
}

/** Sanitize all string values in an object recursively */
export function sanitizeObject<T extends Record<string, unknown>>(obj: T): T {
  const result = { ...obj };
  for (const key of Object.keys(result)) {
    const val = result[key as keyof T];
    if (typeof val === "string") {
      (result as Record<string, unknown>)[key] = sanitizeString(val);
    } else if (val && typeof val === "object" && !Array.isArray(val)) {
      (result as Record<string, unknown>)[key] = sanitizeObject(val as Record<string, unknown>);
    }
  }
  return result;
}
