import { cookies } from "next/headers";
import { signToken, verifyToken } from "./hmac";
import type { UserProfile } from "./types";

export const SESSION_COOKIE_NAME = "pp_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 days

interface SessionPayload {
  id: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
}

// shortcut: signed HTTP-only cookie session for local MVP; upgrade to Supabase Auth when env keys are configured
export function encodeSessionCookie(profile: UserProfile): string {
  const payload: SessionPayload = {
    id: profile.id,
    email: profile.email,
    displayName: profile.displayName,
    role: profile.role,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signToken(encoded);
  return `${encoded}.${sig}`;
}

export function decodeSessionCookie(
  rawCookie: string | undefined
): SessionPayload | null {
  if (!rawCookie) return null;
  const dotIdx = rawCookie.indexOf(".");
  if (dotIdx <= 0) return null;

  const encoded = rawCookie.slice(0, dotIdx);
  const sig = rawCookie.slice(dotIdx + 1);
  if (!verifyToken(encoded, sig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as Partial<SessionPayload>;
    if (
      typeof parsed.id === "string" &&
      typeof parsed.email === "string" &&
      typeof parsed.displayName === "string" &&
      (parsed.role === "user" || parsed.role === "admin")
    ) {
      return {
        id: parsed.id,
        email: parsed.email,
        displayName: parsed.displayName,
        role: parsed.role,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return decodeSessionCookie(store.get(SESSION_COOKIE_NAME)?.value);
}

export function buildSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  };
}
