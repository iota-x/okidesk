import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export const MAX_ICS_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 5000;

export class IcsFetchError extends Error {}

/** webcal:// is just https:// for calendar apps. */
export function normalizeCalendarUrl(input: string): string {
  const t = input.trim().replace(/^webcal:\/\//i, "https://");
  return t;
}

function isPrivateIp(ip: string) {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v.startsWith("::ffff:10.") || v.startsWith("::ffff:192.168.");
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

async function assertPublicHttps(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new IcsFetchError("That doesn't look like a link. Paste the full address, starting with https://.");
  }
  if (u.protocol !== "https:") throw new IcsFetchError("Only https:// links work. Copy the address from Google Calendar again, or use https:// instead of http://.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new IcsFetchError("That address points to a private network. Use the public calendar link.");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new IcsFetchError(`We couldn't find ${host}. Check the address for typos.`);
  if (addrs.some((a) => isPrivateIp(a.address))) throw new IcsFetchError("That address points to a private network. Use the public calendar link.");
  return u;
}

/**
 * Download an .ics feed. https only, public hosts only, 5 second timeout,
 * 2 MB cap, up to 3 redirects (each one is checked again).
 */
export async function fetchIcsText(input: string): Promise<string> {
  let url = (await assertPublicHttps(normalizeCalendarUrl(input))).toString();
  for (let hop = 0; hop < 4; hop++) {
    let res: Response;
    try {
      res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "text/calendar, text/plain;q=0.8, */*;q=0.5", "user-agent": "Okidesk/1.0 (calendar import)" } });
    } catch (e) {
      const timedOut = (e as Error)?.name === "TimeoutError" || (e as Error)?.name === "AbortError";
      throw new IcsFetchError(timedOut ? "The calendar took too long to answer (over 5 seconds). Try again in a minute." : "We couldn't reach that address. Check the link and your connection.");
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = (await assertPublicHttps(new URL(res.headers.get("location")!, url).toString())).toString();
      continue;
    }
    if (res.status === 404 || res.status === 403 || res.status === 401)
      throw new IcsFetchError("Google said this link isn't valid any more. Open Calendar settings, copy the Secret address in iCal format again, and paste the new one.");
    if (!res.ok) throw new IcsFetchError(`The calendar server answered with an error (${res.status}). Try again later.`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_ICS_BYTES) throw new IcsFetchError("That calendar file is bigger than 2 MB. Export a shorter date range and import that file instead.");
    const reader = res.body?.getReader();
    if (!reader) throw new IcsFetchError("The calendar was empty.");
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_ICS_BYTES) {
        await reader.cancel();
        throw new IcsFetchError("That calendar file is bigger than 2 MB. Export a shorter date range and import that file instead.");
      }
      chunks.push(value);
    }
    const text = Buffer.concat(chunks).toString("utf8");
    if (!/BEGIN:VCALENDAR/i.test(text)) throw new IcsFetchError("That link didn't return a calendar. It should be the Secret address in iCal format, ending in .ics.");
    return text;
  }
  throw new IcsFetchError("The link redirected too many times. Copy it again from the calendar settings.");
}
