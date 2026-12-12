/**
 * Normalize a phone number to a conservative E.164-like format.
 * - Strips spaces, dashes, parentheses.
 * - Converts leading 00 to +.
 * - If number starts with 0 and a default country code is provided, replaces leading 0.
 * - Keeps leading + and digits only.
 *
 * This is intentionally strict/simple (no external lib) to avoid bad deps in scaffold.
 * Nigerian numbers are the primary target (default country code 234).
 */
export function normalizePhone(input: string, defaultCountryCode = "234"): string {
  let raw = input.trim().replace(/[\s\-().]/g, "");
  if (!raw) return "";

  if (raw.startsWith("00")) raw = `+${raw.slice(2)}`;

  if (raw.startsWith("+")) {
    const digits = raw.slice(1).replace(/\D/g, "");
    return digits ? `+${digits}` : "";
  }

  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";

  // Local Nigerian format: 080... => +23480...
  if (digits.startsWith("0") && defaultCountryCode) {
    return `+${defaultCountryCode}${digits.slice(1)}`;
  }

  // Already includes country code without plus (e.g., 23480...)
  if (defaultCountryCode && digits.startsWith(defaultCountryCode)) {
    return `+${digits}`;
  }

  // Fallback: assume country code provided or default.
  return `+${digits}`;
}

export function isLikelyE164(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone);
}
