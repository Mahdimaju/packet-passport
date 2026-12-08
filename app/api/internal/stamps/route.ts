import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  VALID_NODE_CODES,
  cableSegmentKm,
  generateSouvenirNote,
  getCableNameForSegment,
  getSeedNode,
} from "@/lib/geo";
import { verifyStampSignature } from "@/lib/hmac";
import { getTripById, recordTripStamp } from "@/lib/store";
import type { NodeCode } from "@/lib/types";

const nodeCodeEnum = z.enum(
  VALID_NODE_CODES as [NodeCode, ...NodeCode[]]
);

const internalStampSchema = z.object({
  tripId: z.string().min(1),
  hopIndex: z.number().int().min(1).max(6),
  nodeCode: nodeCodeEnum,
  arrivedAt: z.string().min(1),
  hopLatencyMs: z.number().int().min(0).max(60_000),
  localTempC: z.number().nullable().optional().default(null),
  weatherCondition: z.string().max(48).nullable().optional().default(null),
  localTimeIso: z.string().min(1).max(40),
  hmacSignature: z.string().length(64),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const parsed = internalStampSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Format payload stempel tidak valid.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const headerSig = request.headers.get("x-relay-signature");
  const signatureToVerify = headerSig || data.hmacSignature;

  const isValid = verifyStampSignature(
    {
      tripId: data.tripId,
      hopIndex: data.hopIndex,
      nodeCode: data.nodeCode,
      arrivedAt: data.arrivedAt,
      hopLatencyMs: data.hopLatencyMs,
    },
    signatureToVerify
  );

  if (!isValid) {
    return NextResponse.json(
      { error: "Tanda tangan HMAC stempel tidak valid." },
      { status: 401 }
    );
  }

  const trip = getTripById(data.tripId);
  if (!trip) {
    return NextResponse.json({ error: "Trip tidak ditemukan." }, { status: 404 });
  }

  const prevCode =
    data.hopIndex > 1 ? trip.plannedRoute[data.hopIndex - 2] ?? null : null;
  const segmentDistanceKm = prevCode ? cableSegmentKm(prevCode, data.nodeCode) : 0;
  const cableName = prevCode
    ? getCableNameForSegment(prevCode, data.nodeCode)
    : null;
  const node = getSeedNode(data.nodeCode);
  const souvenirNote = trip.culturalSouvenir
    ? generateSouvenirNote(
        node,
        data.localTempC,
        data.weatherCondition,
        data.localTimeIso
      )
    : null;

  const result = recordTripStamp({
    tripId: data.tripId,
    hopIndex: data.hopIndex,
    nodeCode: data.nodeCode,
    arrivedAt: data.arrivedAt,
    hopLatencyMs: data.hopLatencyMs,
    segmentDistanceKm,
    cableName,
    localTempC: data.localTempC,
    weatherCondition: data.weatherCondition,
    localTimeIso: data.localTimeIso,
    souvenirNote,
    hmacSignature: signatureToVerify,
  });

  if (!result) {
    return NextResponse.json({ error: "Trip tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    recorded: true,
    duplicate: result.duplicate,
    isFinalHop: result.isFinalHop,
  });
}
