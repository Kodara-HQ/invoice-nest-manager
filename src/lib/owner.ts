const DEFAULT_OWNER_EMAIL = "mycodedspace@gmail.com";

/** Email allowed to sign in. Override with VITE_OWNER_EMAIL when publishing. */
export function ownerEmail(): string {
  const fromEnv = import.meta.env["VITE_OWNER_EMAIL"];
  return String(fromEnv || DEFAULT_OWNER_EMAIL).trim().toLowerCase();
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  const owner = ownerEmail();
  if (!owner) return false;
  return (email ?? "").trim().toLowerCase() === owner;
}

export const OWNER_ONLY_MESSAGE = "This app is private. Only the owner can sign in.";

/** Supabase only accepts this address. Localhost is not on the project's redirect list. */
export const PASSWORD_RESET_REDIRECT = "https://invoice-nest-manager.lovable.app/";
