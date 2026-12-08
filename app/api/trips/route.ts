import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { VALID_NODE_CODES } from "@/lib/geo";
import { sanitizeUserText } from "@/lib/hmac";
import { detectRelayMode, startTripRelay } from "@/lib/relay";
import { checkAndConsumeRateLimit, createTrip } from "@/lib/store";
import type { NodeCode } from "@/lib/types";

const nodeCodeEnum = z.enum(
  VALID_NODE_CODES as [NodeCode, ...NodeCode[]]
);

const createTripSchema = z.object({
  messageText: z
    .string()
    .trim()
    .min(1, "Pesan wajib diisi sebelum paket diberangkatkan.")
    .max(280, "Pesan maksimal 280 karakter."),
  senderLabel: z
    .string()
    .trim()
    .max(40, "Nama pengirim maksimal 40 karakter.")
    .optional()
    .default(""),
  nodeCodes: z
    .array(nodeCodeEnum)
    .min(2, "Pilih minimal 2 titik singgah untuk rute perjalanan.")
    .max(6, "Maksimal 6 titik singgah per perjalanan.")
    .refine(
      (codes) => codes.every((c, i) => i === 0 || c !== codes[i - 1]),
      "Dua titik singgah berurutan tidak boleh sama."
    ),
  presetId: z.number().int().positive().nullable().optional().default(null),
  culturalSouvenir: z.boolean().optional().default(true),
});

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") || "local";
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = createTripSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? "Input perjalanan tidak valid.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const session = await getCurrentSession();
  const rateKey = session
    ? `user:${session.id}`
    : `guest:${getClientIp(request)}`;
  const limitPerHour = session ? 20 : 5;

  const rate = checkAndConsumeRateLimit(rateKey, limitPerHour);
  if (!rate.allowed) {
    const waitMin = Math.ceil(rate.retryAfterSec / 60);
    return NextResponse.json(
      {
        error: `Batas pengiriman tercapai (${limitPerHour} paket/jam). Coba lagi dalam ${waitMin} menit${
          session ? "." : " atau masuk akun untuk kuota 20 paket/jam."
        }`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      }
    );
  }

  const sanitizedMessage = sanitizeUserText(parsed.data.messageText, 280);
  if (!sanitizedMessage) {
    return NextResponse.json(
      { error: "Pesan tidak boleh kosong setelah sanitasi teks." },
      { status: 400 }
    );
  }

  const sanitizedSender =
    sanitizeUserText(
      parsed.data.senderLabel || session?.displayName || "",
      40
    ) || "Anonymous";

  const relayMode = detectRelayMode(parsed.data.nodeCodes);
  const trip = createTrip({
    userId: session?.id ?? null,
    presetId: parsed.data.presetId ?? null,
    senderLabel: sanitizedSender,
    messageText: sanitizedMessage,
    culturalSouvenir: parsed.data.culturalSouvenir,
    plannedRoute: parsed.data.nodeCodes,
    relayMode,
  });

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;
  startTripRelay(trip, origin);

  return NextResponse.json(
    {
      tripId: trip.id,
      publicId: trip.publicId,
      status: trip.status,
      relayMode: trip.relayMode,
      streamUrl: `/api/trips/${trip.publicId}/stream`,
      rateLimitRemaining: rate.remaining,
    },
    { status: 201 }
  );
}
