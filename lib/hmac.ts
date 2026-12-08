import crypto from "node:crypto";
import type { NodeCode } from "./types";

// shortcut: fallback dev secret when RELAY_SHARED_SECRET is unset; require explicit secret in production
const DEV_FALLBACK_SECRET = "dev-packet-passport-secret-change-me";

export function getRelaySecret(): string {
  return process.env.RELAY_SHARED_SECRET || DEV_FALLBACK_SECRET;
}

export interface StampSignaturePayload {
  tripId: string;
  hopIndex: number;
  nodeCode: NodeCode;
  arrivedAt: string;
  hopLatencyMs: number;
}

export function buildStampSigningPayload(input: StampSignaturePayload): string {
  return [
    input.tripId,
    String(input.hopIndex),
    input.nodeCode,
    input.arrivedAt,
    String(input.hopLatencyMs),
  ].join("|");
}

export function signStamp(input: StampSignaturePayload): string {
  return crypto
    .createHmac("sha256", getRelaySecret())
    .update(buildStampSigningPayload(input))
    .digest("hex");
}

export function verifyStampSignature(
  input: StampSignaturePayload,
  signature: string
): boolean {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }
  const expected = signStamp(input);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signToken(value: string): string {
  return crypto
    .createHmac("sha256", getRelaySecret())
    .update(value)
    .digest("hex");
}

export function verifyToken(value: string, signature: string): boolean {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }
  const expected = signToken(value);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const PROFANITY_PATTERNS = [
  /\b(anjing|bangsat|kontol|memek|bajingan)\b/gi,
  /\b(fuck|shit|bitch|asshole)\b/gi,
];

export function sanitizeUserText(raw: string, maxLength: number): string {
  // Strip HTML angle brackets & non-printable control characters
  let cleaned = raw
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const pattern of PROFANITY_PATTERNS) {
    cleaned = cleaned.replace(pattern, (match) => "*".repeat(match.length));
  }

  return cleaned.slice(0, maxLength);
}

export function generatePublicId(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(8);
  let suffix = "";
  for (let i = 0; i < 8; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `pp_${suffix}`;
}
