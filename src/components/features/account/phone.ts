export const COUNTRY_CODES = [
  { code: "+91", name: "India" },
  { code: "+1", name: "US / Canada" },
  { code: "+44", name: "United Kingdom" },
  { code: "+61", name: "Australia" },
  { code: "+65", name: "Singapore" },
  { code: "+971", name: "UAE" },
  { code: "+49", name: "Germany" },
  { code: "+33", name: "France" },
  { code: "+81", name: "Japan" },
  { code: "+86", name: "China" },
  { code: "+880", name: "Bangladesh" },
  { code: "+977", name: "Nepal" },
  { code: "+94", name: "Sri Lanka" },
  { code: "+92", name: "Pakistan" },
] as const;

/** Validates a national number for a country code and returns the stored form "+91 9876543210". */
export function normalisePhone(code: string, raw: string): { value: string } | { error: string } {
  const digits = raw.replace(/[\s\-().]/g, "");
  if (!digits) return { error: "Enter your phone number." };
  if (!/^\d+$/.test(digits)) return { error: "Use digits only, e.g. 98765 43210. Leave out the country code." };
  if (code === "+91") {
    if (digits.length !== 10 || !/^[6-9]/.test(digits)) return { error: "Indian mobile numbers have 10 digits and start with 6, 7, 8 or 9." };
  } else if (digits.length < 6 || digits.length > 14) {
    return { error: "That number looks too short or too long. Check the digits." };
  }
  return { value: `${code} ${digits}` };
}

/** Splits a stored phone back into country code + number for editing. */
export function splitPhone(phone: string | null | undefined): { code: string; number: string } {
  if (!phone) return { code: "+91", number: "" };
  const hit = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length).find((c) => phone.startsWith(c.code));
  if (!hit) return { code: "+91", number: phone.replace(/\D/g, "") };
  return { code: hit.code, number: phone.slice(hit.code.length).replace(/\D/g, "") };
}
