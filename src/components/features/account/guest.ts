/**
 * Guest accounts are identified ONLY by their server-assigned email domain.
 * user_metadata is writable by the user from the browser, so it must never
 * gate the admin-powered guest upgrade.
 */
export function isGuest(user: { email?: string | null }) {
  return Boolean(user.email?.toLowerCase().endsWith("@guest.okidesk.app"));
}
