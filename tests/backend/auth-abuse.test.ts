import { describe, expect, it } from "vitest";
import { isDisposableEmail } from "../../src/lib/disposable-emails";
import { generateRawToken, hashToken } from "../../src/lib/email";
import { getEntitlements, isProActive } from "../../src/lib/entitlements";

describe("Disposable Email Blocking", () => {
  it("blocks known disposable email domains and subdomains", () => {
    expect(isDisposableEmail("test@mailinator.com")).toBe(true);
    expect(isDisposableEmail("user@sub.yopmail.com")).toBe(true);
    expect(isDisposableEmail("foo@10minutemail.com")).toBe(true);
  });

  it("allows legitimate email domains", () => {
    expect(isDisposableEmail("student@gmail.com")).toBe(false);
    expect(isDisposableEmail("alex@mit.edu")).toBe(false);
  });
});

describe("Token Hashing", () => {
  it("hashes raw tokens deterministically with SHA-256", () => {
    const raw = generateRawToken();
    expect(raw.length).toBeGreaterThanOrEqual(32);
    const h1 = hashToken(raw);
    const h2 = hashToken(raw);
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(raw);
  });
});

describe("Pro Override Entitlements", () => {
  it("treats future proOverrideUntil as PRO", () => {
    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    expect(isProActive("FREE", future)).toBe(true);
    const ent = getEntitlements("STUDENT", "FREE", future);
    expect(ent.tier).toBe("PRO");
    expect(ent.dailyPracticeLimit).toBeNull();
  });

  it("treats expired proOverrideUntil as FREE", () => {
    const past = new Date(Date.now() - 1000);
    expect(isProActive("FREE", past)).toBe(false);
    const ent = getEntitlements("STUDENT", "FREE", past);
    expect(ent.tier).toBe("FREE");
    expect(ent.dailyPracticeLimit).toBe(15);
  });
});
