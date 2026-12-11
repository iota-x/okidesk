export function isGuest(user: { email?: string | null; user_metadata?: Record<string, unknown> }) {
  return user.user_metadata?.guest === true || Boolean(user.email?.endsWith("@guest.okidesk.app"));
}
