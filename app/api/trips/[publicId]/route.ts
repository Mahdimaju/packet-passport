import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import {
  deleteTripByOwner,
  getStampsForTrip,
  getTripByPublicId,
  updateTripVisibility,
} from "@/lib/store";

const patchSchema = z.object({
  visibility: z.enum(["public", "unlisted"]),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  const { publicId } = await context.params;
  const trip = getTripByPublicId(publicId);
  if (!trip) {
    return NextResponse.json(
      { error: "Paspor tidak ditemukan." },
      { status: 404 }
    );
  }

  const stamps = getStampsForTrip(trip.id);
  const hmacAllValid =
    stamps.length > 0 && stamps.every((s) => s.verified === true);

  return NextResponse.json({
    trip,
    stamps,
    hmacAllValid,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Masuk akun terlebih dahulu untuk mengubah privasi paspor." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Nilai privasi harus 'public' atau 'unlisted'." },
      { status: 400 }
    );
  }

  const { publicId } = await context.params;
  const updated = updateTripVisibility(
    publicId,
    session.id,
    parsed.data.visibility
  );

  if (updated === null) {
    return NextResponse.json({ error: "Paspor tidak ditemukan." }, { status: 404 });
  }
  if (updated === "forbidden") {
    return NextResponse.json(
      { error: "Kamu tidak memiliki izin mengubah paspor ini." },
      { status: 403 }
    );
  }

  return NextResponse.json({
    publicId: updated.publicId,
    visibility: updated.visibility,
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Masuk akun terlebih dahulu untuk menghapus paspor." },
      { status: 401 }
    );
  }

  const { publicId } = await context.params;
  const result = deleteTripByOwner(publicId, session.id);

  if (result === "not_found") {
    return NextResponse.json({ error: "Paspor tidak ditemukan." }, { status: 404 });
  }
  if (result === "forbidden") {
    return NextResponse.json(
      { error: "Kamu tidak memiliki izin menghapus paspor ini." },
      { status: 403 }
    );
  }

  return NextResponse.json({ deleted: true, publicId });
}
