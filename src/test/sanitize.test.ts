import { describe, it, expect } from "vitest";
import {
  stripHtml,
  sanitizeString,
  sanitizeEmail,
  sanitizePhone,
  isValidUUID,
  whitelistFields,
  sanitizeObject,
} from "@/lib/sanitize";

describe("stripHtml", () => {
  it("removes script tags", () => {
    expect(stripHtml('<script>alert("xss")</script>hello')).toBe("hello");
  });
  it("removes style tags", () => {
    expect(stripHtml("<style>body{}</style>text")).toBe("text");
  });
  it("removes all HTML tags", () => {
    expect(stripHtml("<b>bold</b> <i>italic</i>")).toBe("bold italic");
  });
  it("removes javascript: protocol", () => {
    expect(stripHtml('javascript:alert(1)')).toBe("alert(1)");
  });
  it("handles non-string input", () => {
    expect(stripHtml(null as any)).toBe("");
    expect(stripHtml(123 as any)).toBe("");
  });
});

describe("sanitizeString", () => {
  it("trims and strips HTML", () => {
    expect(sanitizeString("  <b>hi</b>  ")).toBe("hi");
  });
  it("enforces max length", () => {
    const long = "a".repeat(600);
    expect(sanitizeString(long, 100).length).toBe(100);
  });
  it("returns empty for non-string", () => {
    expect(sanitizeString(42)).toBe("");
    expect(sanitizeString(undefined)).toBe("");
  });
});

describe("sanitizeEmail", () => {
  it("validates proper email", () => {
    expect(sanitizeEmail("Test@Example.COM")).toBe("test@example.com");
  });
  it("rejects invalid email", () => {
    expect(sanitizeEmail("not-an-email")).toBe("");
    expect(sanitizeEmail("@missing.com")).toBe("");
  });
  it("returns empty for non-string", () => {
    expect(sanitizeEmail(null)).toBe("");
  });
});

describe("sanitizePhone", () => {
  it("extracts digits from phone", () => {
    expect(sanitizePhone("(11) 99999-8888")).toBe("11999998888");
  });
  it("rejects too short", () => {
    expect(sanitizePhone("123")).toBe("");
  });
  it("rejects too long", () => {
    expect(sanitizePhone("1".repeat(16))).toBe("");
  });
});

describe("isValidUUID", () => {
  it("accepts valid UUID", () => {
    expect(isValidUUID("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
  });
  it("rejects invalid strings", () => {
    expect(isValidUUID("not-a-uuid")).toBe(false);
    expect(isValidUUID(123)).toBe(false);
  });
});

describe("whitelistFields", () => {
  it("keeps only allowed fields", () => {
    const obj = { name: "John", secret: "key123", age: 30 };
    const result = whitelistFields(obj, ["name", "age"]);
    expect(result).toEqual({ name: "John", age: 30 });
    expect(result).not.toHaveProperty("secret");
  });
});

describe("sanitizeObject", () => {
  it("sanitizes nested string values", () => {
    const obj = { name: "<b>Test</b>", meta: { desc: "<script>x</script>ok" } };
    const result = sanitizeObject(obj);
    expect(result.name).toBe("Test");
    expect((result.meta as any).desc).toBe("ok");
  });
});
