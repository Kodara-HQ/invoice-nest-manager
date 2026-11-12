import { afterEach, describe, expect, it, vi } from "vitest";
import { isOwnerEmail, ownerEmail } from "./owner";

describe("owner allowlist", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows only the configured owner email", () => {
    vi.stubEnv("VITE_OWNER_EMAIL", "Owner@Example.com");
    expect(ownerEmail()).toBe("owner@example.com");
    expect(isOwnerEmail(" owner@example.com ")).toBe(true);
    expect(isOwnerEmail("other@example.com")).toBe(false);
    expect(isOwnerEmail(null)).toBe(false);
  });

  it("falls back to the default owner when no env email is set", () => {
    vi.stubEnv("VITE_OWNER_EMAIL", "");
    expect(ownerEmail()).toBe("mycodedspace@gmail.com");
    expect(isOwnerEmail("mycodedspace@gmail.com")).toBe(true);
  });
});
