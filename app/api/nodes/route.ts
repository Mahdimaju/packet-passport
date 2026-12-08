import { NextResponse } from "next/server";
import { listRelayNodes } from "@/lib/store";
import { getNodeWeather } from "@/lib/weather";

export async function GET() {
  const baseNodes = listRelayNodes();
  const nowIso = new Date().toISOString();
  const enriched = await Promise.all(
    baseNodes.map(async (node) => {
      const weather = await getNodeWeather(node.code);
      return {
        ...node,
        lastHeartbeatAt: node.lastHeartbeatAt ?? nowIso,
        localTempC: weather.tempC,
        weatherCondition: weather.condition,
        weatherSource: weather.source,
      };
    })
  );

  return NextResponse.json({ nodes: enriched });
}
