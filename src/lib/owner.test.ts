import { afterEach, describe, expect, it, vi } from "vitest";
import { isOwnerEmail, ownerEmail, ownerEmails } from "./owner";

describe("owner allowlist", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows only the configured emails", () => {
    vi.stubEnv("VITE_OWNER_EMAIL", "Owner@Example.com, second@example.com");
    expect(ownerEmails()).toEqual(["owner@example.com", "second@example.com"]);
    expect(ownerEmail()).toBe("owner@example.com");
    expect(isOwnerEmail(" owner@example.com ")).toBe(true);
    expect(isOwnerEmail("SECOND@example.com")).toBe(true);
    expect(isOwnerEmail("other@example.com")).toBe(false);
    expect(isOwnerEmail(null)).toBe(false);
    expect(isOwnerEmail("")).toBe(false);
  });

  it("falls back to the default emails when no env value is set", () => {
    vi.stubEnv("VITE_OWNER_EMAIL", "");
    expect(ownerEmail()).toBe("mycodedspace@gmail.com");
    expect(isOwnerEmail("mycodedspace@gmail.com")).toBe(true);
    expect(isOwnerEmail("lamadekue@gmail.com")).toBe(true);
    expect(isOwnerEmail("someone@gmail.com")).toBe(false);
  });
});
