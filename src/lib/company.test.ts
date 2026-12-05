import { describe, expect, it } from "vitest";
import { normalizeEmail, pickActiveCompany, type Membership } from "./company";

const m = (id: string): Membership => ({ company_id: id, role: "member", companies: { id, name: id } });

describe("pickActiveCompany", () => {
  it("keeps the remembered company when the user still belongs to it", () => {
    expect(pickActiveCompany([m("a"), m("b")], "b")?.company_id).toBe("b");
  });

  it("falls back to the first company when the remembered one is gone", () => {
    expect(pickActiveCompany([m("a"), m("b")], "gone")?.company_id).toBe("a");
    expect(pickActiveCompany([m("a")], null)?.company_id).toBe("a");
  });

  it("returns null when the user has no company", () => {
    expect(pickActiveCompany([], "a")).toBeNull();
  });
});

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Ama@Example.COM ")).toBe("ama@example.com");
    expect(normalizeEmail(null)).toBe("");
  });
});
