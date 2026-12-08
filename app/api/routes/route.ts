import { NextResponse } from "next/server";
import { listRoutePresets } from "@/lib/store";

export async function GET() {
  return NextResponse.json({ presets: listRoutePresets() });
}
