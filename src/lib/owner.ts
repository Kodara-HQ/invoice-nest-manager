const DEFAULT_OWNER_EMAILS = ["mycodedspace@gmail.com", "lamadekue@gmail.com"];

/** Emails allowed to sign in. Override with VITE_OWNER_EMAIL (comma-separated) when publishing. */
export function ownerEmails(): string[] {
  const fromEnv = String(import.meta.env["VITE_OWNER_EMAIL"] ?? "");
  const list = fromEnv.trim() ? fromEnv.split(",") : DEFAULT_OWNER_EMAILS;
  return list.map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** The main owner: where password resets go when no allowed email was typed. */
export function ownerEmail(): string {
  return ownerEmails()[0] ?? "";
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  const e = (email ?? "").trim().toLowerCase();
  return e !== "" && ownerEmails().includes(e);
}

export const OWNER_ONLY_MESSAGE = "This app is private. Only approved accounts can sign in.";

/** Supabase only accepts this address. Localhost is not on the project's redirect list. */
export const PASSWORD_RESET_REDIRECT = "https://invoice-nest-manager.lovable.app/";
