import DOMPurify from "dompurify";

/**
 * Strips all HTML tags from a string and removes dangerous protocols.
 */
export const stripHtml = (text: string | null | undefined): string => {
  if (typeof text !== "string") return "";
  
  // Use a temporary DOM element to extract text content, which handles tags with content like <script>
  // This is a common and effective way to strip HTML in a browser-like environment.
  // DOMPurify is still used for the heavy lifting.
  const doc = new DOMParser().parseFromString(text, "text/html");
  
  // Remove script and style elements entirely before extracting text
  const scripts = doc.querySelectorAll("script, style");
  scripts.forEach(s => s.remove());
  
  const content = doc.body.textContent || "";
  
  const sanitized = DOMPurify.sanitize(content, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  });

  return sanitized.replace(/javascript:/gi, "").trim();
};




/**
 * Sanitizes a string, trimming it and stripping HTML.
 */
export const sanitizeString = (
  text: any,
  maxLength: number = 500
): string => {
  if (typeof text !== "string") return "";
  const cleaned = stripHtml(text);
  return cleaned.length > maxLength ? cleaned.substring(0, maxLength) : cleaned;
};

/**
 * Sanitizes a text specifically for branding fields.
 */
export const sanitizeText = (text: string | null | undefined): string => {
  return sanitizeString(text);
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
  return handle.trim().replace(/^@/, "").replace(/[^a-zA-Z0-9._]/g, "");
};

/**
 * Basic email validator/sanitizer.
 */
export const sanitizeEmail = (email: any): string => {
  if (typeof email !== "string") return "";
  const cleaned = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(cleaned) ? cleaned : "";
};

/**
 * Basic phone sanitizer (keeps only digits).
 */
export const sanitizePhone = (phone: any): string => {
  if (typeof phone !== "string") return "";
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 ? digits : "";
};

/**
 * UUID validator.
 */
export const isValidUUID = (uuid: any): boolean => {
  if (typeof uuid !== "string") return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};

/**
 * Whitelist specific fields in an object.
 */
export const whitelistFields = <T extends object>(obj: T, allowed: (keyof T)[]): Partial<T> => {
  const result: Partial<T> = {};
  allowed.forEach((key) => {
    if (key in obj) result[key] = obj[key];
  });
  return result;
};

/**
 * Deep sanitizes an object's string properties.
 */
export const sanitizeObject = (obj: any): any => {
  if (!obj || typeof obj !== "object") return obj;
  const result: any = Array.isArray(obj) ? [] : {};
  for (const key in obj) {
    const value = obj[key];
    if (typeof value === "string") {
      result[key] = stripHtml(value);
    } else if (typeof value === "object") {
      result[key] = sanitizeObject(value);
    } else {
      result[key] = value;
    }
  }
  return result;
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

