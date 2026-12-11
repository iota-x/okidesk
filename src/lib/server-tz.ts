import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_TZ } from "./format";

/** The student's time zone (from the tz cookie the browser sets). */
export async function getTz() {
  const c = (await cookies()).get("tz")?.value;
  if (!c) return DEFAULT_TZ;
  try {
    const tz = decodeURIComponent(c);
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TZ;
  }
}
