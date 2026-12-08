import { getSeedNode } from "./geo";
import type { NodeCode } from "./types";

export interface NodeWeather {
  tempC: number | null;
  condition: string | null;
  fetchedAt: string;
  source: "open-meteo" | "unavailable";
}

interface CacheEntry {
  data: NodeWeather;
  expiresAt: number;
}

const WEATHER_TTL_MS = 15 * 60 * 1000;
const weatherCache = new Map<NodeCode, CacheEntry>();

function describeWmoCode(code: number): string {
  if (code === 0) return "Cerah";
  if (code === 1) return "Cerah berawan";
  if (code === 2) return "Berawan sebagian";
  if (code === 3) return "Berawan";
  if (code === 45 || code === 48) return "Berkabut";
  if (code >= 51 && code <= 57) return "Gerimis";
  if (code >= 61 && code <= 63) return "Hujan ringan";
  if (code === 65 || code === 67) return "Hujan deras";
  if (code >= 71 && code <= 77) return "Salju";
  if (code >= 80 && code <= 82) return "Hujan lokal";
  if (code >= 85 && code <= 86) return "Salju lokal";
  if (code >= 95) return "Badai petir";
  return "Berawan";
}

export async function getNodeWeather(code: NodeCode): Promise<NodeWeather> {
  const now = Date.now();
  const cached = weatherCache.get(code);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const node = getSeedNode(code);
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${node.latitude}` +
    `&longitude=${node.longitude}&current=temperature_2m,weather_code&timezone=auto`;

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(3500),
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const body = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };

    const tempC =
      typeof body.current?.temperature_2m === "number"
        ? Math.round(body.current.temperature_2m * 10) / 10
        : null;
    const condition =
      typeof body.current?.weather_code === "number"
        ? describeWmoCode(body.current.weather_code)
        : null;

    const data: NodeWeather = {
      tempC,
      condition,
      fetchedAt: new Date(now).toISOString(),
      source: tempC !== null ? "open-meteo" : "unavailable",
    };

    weatherCache.set(code, { data, expiresAt: now + WEATHER_TTL_MS });
    return data;
  } catch {
    const fallback: NodeWeather = {
      tempC: null,
      condition: null,
      fetchedAt: new Date(now).toISOString(),
      source: "unavailable",
    };
    // Short cache (60s) on failure so transient outages recover quickly
    weatherCache.set(code, { data: fallback, expiresAt: now + 60_000 });
    return fallback;
  }
}
