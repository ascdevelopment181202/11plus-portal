/**
 * Parents sign in with their email address. Children sign in with a simple
 * username (no email needed). Behind the scenes a username is stored as an
 * address on a domain that can never receive post, so nothing is ever emailed to a child.
 */
const USERNAME_DOMAIN = "portal-login.invalid";

export function toLoginEmail(input: string): string {
  const value = input.trim().toLowerCase();
  if (value.includes("@")) return value;
  return `${value.replace(/\s+/g, ".")}@${USERNAME_DOMAIN}`;
}
