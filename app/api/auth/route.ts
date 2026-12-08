import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  encodeSessionCookie,
  getCurrentSession,
} from "@/lib/auth";
import { sanitizeUserText } from "@/lib/hmac";
import { upsertUserProfile } from "@/lib/store";

const loginSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
  displayName: z
    .string()
    .trim()
    .min(2, "Nama tampilan minimal 2 karakter.")
    .max(60, "Nama tampilan maksimal 60 karakter."),
});

export async function GET() {
  const session = await getCurrentSession();
  return NextResponse.json({ user: session });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data masuk tidak valid." },
      { status: 400 }
    );
  }

  const cleanName = sanitizeUserText(parsed.data.displayName, 60) || "Traveler";
  const profile = upsertUserProfile(parsed.data.email, cleanName);
  const token = encodeSessionCookie(profile);

  const response = NextResponse.json({
    user: {
      id: profile.id,
      email: profile.email,
      displayName: profile.displayName,
      role: profile.role,
    },
  });

  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";

  response.cookies.set({
    ...buildSessionCookieOptions(isHttps),
    value: token,
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ signedOut: true });
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
