import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { listTripsByUser } from "@/lib/store";

export async function GET(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: "Masuk akun terlebih dahulu untuk melihat koleksi paspor." },
      { status: 401 }
    );
  }

  const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "20");
  const offsetParam = Number(request.nextUrl.searchParams.get("offset") ?? "0");
  const limit = Number.isFinite(limitParam)
    ? Math.min(50, Math.max(1, Math.floor(limitParam)))
    : 20;
  const offset = Number.isFinite(offsetParam)
    ? Math.max(0, Math.floor(offsetParam))
    : 0;

  const data = listTripsByUser(session.id, limit, offset);
  return NextResponse.json(data);
}
