import type { NodeCode, RelayNode, RoutePreset } from "./types";

export const FIBER_LIGHT_SPEED_KM_S = 200_000;
export const EARTH_EQUATOR_KM = 40_075;
export const SUBMARINE_CABLE_DETOUR_FACTOR = 1.25;

export const VALID_NODE_CODES: readonly NodeCode[] = [
  "SIN",
  "FRA",
  "GRU",
  "NRT",
  "IAD",
  "SYD",
] as const;

export const SEED_RELAY_NODES: readonly RelayNode[] = [
  {
    code: "SIN",
    city: "Singapore",
    countryCode: "SG",
    countryName: "Singapura",
    continent: "Asia",
    timezone: "Asia/Singapore",
    latitude: 1.3521,
    longitude: 103.8198,
    endpointUrl: process.env.RELAY_URL_SIN ?? null,
    renewableEnergyPct: 8,
    isActive: true,
    lastHeartbeatAt: null,
  },
  {
    code: "FRA",
    city: "Frankfurt",
    countryCode: "DE",
    countryName: "Jerman",
    continent: "Eropa",
    timezone: "Europe/Berlin",
    latitude: 50.1109,
    longitude: 8.6821,
    endpointUrl: process.env.RELAY_URL_FRA ?? null,
    renewableEnergyPct: 58,
    isActive: true,
    lastHeartbeatAt: null,
  },
  {
    code: "GRU",
    city: "Sao Paulo",
    countryCode: "BR",
    countryName: "Brasil",
    continent: "Amerika Selatan",
    timezone: "America/Sao_Paulo",
    latitude: -23.5505,
    longitude: -46.6333,
    endpointUrl: process.env.RELAY_URL_GRU ?? null,
    renewableEnergyPct: 84,
    isActive: true,
    lastHeartbeatAt: null,
  },
  {
    code: "NRT",
    city: "Tokyo",
    countryCode: "JP",
    countryName: "Jepang",
    continent: "Asia",
    timezone: "Asia/Tokyo",
    latitude: 35.6762,
    longitude: 139.6503,
    endpointUrl: process.env.RELAY_URL_NRT ?? null,
    renewableEnergyPct: 26,
    isActive: true,
    lastHeartbeatAt: null,
  },
  {
    code: "IAD",
    city: "Ashburn",
    countryCode: "US",
    countryName: "Amerika Serikat",
    continent: "Amerika Utara",
    timezone: "America/New_York",
    latitude: 39.0438,
    longitude: -77.4874,
    endpointUrl: process.env.RELAY_URL_IAD ?? null,
    renewableEnergyPct: 31,
    isActive: true,
    lastHeartbeatAt: null,
  },
  {
    code: "SYD",
    city: "Sydney",
    countryCode: "AU",
    countryName: "Australia",
    continent: "Oseania",
    timezone: "Australia/Sydney",
    latitude: -33.8688,
    longitude: 151.2093,
    endpointUrl: process.env.RELAY_URL_SYD ?? null,
    renewableEnergyPct: 39,
    isActive: true,
    lastHeartbeatAt: null,
  },
];

const NODE_BY_CODE = new Map<NodeCode, RelayNode>(
  SEED_RELAY_NODES.map((node) => [node.code, node])
);

export function getSeedNode(code: NodeCode): RelayNode {
  const node = NODE_BY_CODE.get(code);
  if (!node) {
    throw new Error(`Unknown relay node: ${code}`);
  }
  return node;
}

export function isNodeCode(value: string): value is NodeCode {
  return NODE_BY_CODE.has(value as NodeCode);
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c;
}

export function cableSegmentKm(from: NodeCode, to: NodeCode): number {
  if (from === to) return 0;
  const a = getSeedNode(from);
  const b = getSeedNode(to);
  return Math.round(
    haversineKm(a.latitude, a.longitude, b.latitude, b.longitude) *
      SUBMARINE_CABLE_DETOUR_FACTOR
  );
}

export function estimateRouteKm(nodeCodes: NodeCode[]): number {
  let total = 0;
  for (let i = 1; i < nodeCodes.length; i += 1) {
    total += cableSegmentKm(nodeCodes[i - 1], nodeCodes[i]);
  }
  return total;
}

const CABLE_PAIR_MAP: Record<string, string> = {
  "FRA-SIN": "SEA-ME-WE 6",
  "GRU-SIN": "SACS / SEA-ME-WE 5",
  "NRT-SIN": "SJC2 / APG",
  "IAD-SIN": "MAREA + SEA-ME-WE 6",
  "SIN-SYD": "Indigo-West / ASC",
  "FRA-GRU": "EllaLink",
  "FRA-NRT": "SEA-ME-WE 6 + SJC",
  "FRA-IAD": "MAREA / Dunant",
  "FRA-SYD": "SEA-ME-WE 6 + Indigo",
  "GRU-NRT": "Curie + Jupiter",
  "GRU-IAD": "Monet / Seabras-1",
  "GRU-SYD": "Southern Cross + SAm-1",
  "IAD-NRT": "FASTER / Jupiter",
  "NRT-SYD": "JGA-South / AJC",
  "IAD-SYD": "Southern Cross NEXT",
};

export function getCableNameForSegment(
  from: NodeCode,
  to: NodeCode
): string | null {
  if (from === to) return null;
  const key = [from, to].sort().join("-");
  return CABLE_PAIR_MAP[key] ?? "Trans-Oceanic Fiber Trunk";
}

export const SEED_ROUTE_PRESETS: readonly RoutePreset[] = [
  {
    id: 1,
    slug: "ring-of-fire",
    title: "Tur Lingkar Api Pasifik",
    description:
      "Menyusuri kabel bawah laut Asia Timur, melintasi Samudra Pasifik, Amerika, lalu mendarat di Sydney.",
    nodeCodes: ["SIN", "NRT", "IAD", "GRU", "SYD"],
    estimatedKm: estimateRouteKm(["SIN", "NRT", "IAD", "GRU", "SYD"]),
    isFeatured: true,
  },
  {
    id: 2,
    slug: "trans-atlantic",
    title: "Ekspedisi Trans-Atlantik",
    description:
      "Lintasan cepat melewati kabel MAREA dan EllaLink dari pesisir Timur AS menuju Eropa, Brasil, dan Singapura.",
    nodeCodes: ["IAD", "FRA", "GRU", "SIN"],
    estimatedKm: estimateRouteKm(["IAD", "FRA", "GRU", "SIN"]),
    isFeatured: true,
  },
  {
    id: 3,
    slug: "eurasia-pacific",
    title: "Koridor Eurasia ke Pasifik",
    description:
      "Dari pusat pertukaran data Frankfurt menyusuri Laut Merah lewat SEA-ME-WE 6 menuju Singapura, Tokyo, dan Sydney.",
    nodeCodes: ["FRA", "SIN", "NRT", "SYD"],
    estimatedKm: estimateRouteKm(["FRA", "SIN", "NRT", "SYD"]),
    isFeatured: true,
  },
];

export interface LightPhysicsStats {
  totalDistanceKm: number;
  totalLatencyMs: number;
  effectiveSpeedKmPerSec: number;
  fiberLightPercent: number;
  equatorMultiples: number;
  summaryText: string;
}

export function computeLightPhysics(
  totalDistanceKm: number,
  totalLatencyMs: number
): LightPhysicsStats {
  const safeLatencySec = Math.max(totalLatencyMs / 1000, 0.001);
  const effectiveSpeedKmPerSec =
    totalDistanceKm > 0 ? Math.round(totalDistanceKm / safeLatencySec) : 0;
  const rawPercent = (effectiveSpeedKmPerSec / FIBER_LIGHT_SPEED_KM_S) * 100;
  const fiberLightPercent = Math.min(99.9, Math.round(rawPercent * 10) / 10);
  const equatorMultiples =
    Math.round((totalDistanceKm / EARTH_EQUATOR_KM) * 100) / 100;

  const formattedKm = totalDistanceKm.toLocaleString("id-ID");
  const formattedSec = (totalLatencyMs / 1000).toFixed(2).replace(".", ",");
  const formattedEq = equatorMultiples.toFixed(2).replace(".", ",");

  const summaryText =
    totalDistanceKm > 0
      ? `Pesanmu menempuh ${formattedKm} km dalam ${formattedSec} detik, setara ${formattedEq}x keliling Khatulistiwa Bumi.`
      : "Data jarak tempuh belum tersedia untuk perjalanan ini.";

  return {
    totalDistanceKm,
    totalLatencyMs,
    effectiveSpeedKmPerSec,
    fiberLightPercent,
    equatorMultiples,
    summaryText,
  };
}

export function formatLocalTimeIso(date: Date, timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("sv-SE", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
    return parts.replace(" ", "T");
  } catch {
    return date.toISOString();
  }
}

export function generateSouvenirNote(
  node: RelayNode,
  tempC: number | null,
  weatherCondition: string | null,
  localTimeIso: string
): string {
  const hourMatch = localTimeIso.match(/T(\d{2}):/);
  const hour = hourMatch ? Number(hourMatch[1]) : 12;

  let period = "siang";
  if (hour < 5) period = "dini hari";
  else if (hour < 11) period = "pagi";
  else if (hour < 15) period = "siang";
  else if (hour < 19) period = "sore";
  else period = "malam";

  if (tempC !== null && weatherCondition) {
    const roundedTemp = Math.round(tempC);
    return `Melintasi ${period} ${weatherCondition.toLowerCase()} ${roundedTemp}°C di ${node.city}.`;
  }
  return `Singgah pada waktu ${period} di stasiun pendaratan ${node.city}.`;
}

/**
 * Generates great-circle line segments split across the antimeridian (±180 deg)
 * so WebGL and SVG maps render clean trans-Pacific arcs without horizontal wraps.
 */
export function interpolateGreatCircleSegments(
  from: [number, number],
  to: [number, number],
  steps = 48
): [number, number][][] {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;

  const lon1 = toRad(from[0]);
  const lat1 = toRad(from[1]);
  const lon2 = toRad(to[0]);
  const lat2 = toRad(to[1]);

  const x1 = Math.cos(lat1) * Math.cos(lon1);
  const y1 = Math.cos(lat1) * Math.sin(lon1);
  const z1 = Math.sin(lat1);

  const x2 = Math.cos(lat2) * Math.cos(lon2);
  const y2 = Math.cos(lat2) * Math.sin(lon2);
  const z2 = Math.sin(lat2);

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);

  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    if (omega < 1e-6) {
      points.push([from[0], from[1]]);
      continue;
    }
    const sinO = Math.sin(omega);
    const a = Math.sin((1 - t) * omega) / sinO;
    const b = Math.sin(t * omega) / sinO;
    const x = a * x1 + b * x2;
    const y = a * y1 + b * y2;
    const z = a * z1 + b * z2;

    const lat = toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)));
    const lon = toDeg(Math.atan2(y, x));
    points.push([Math.round(lon * 100) / 100, Math.round(lat * 100) / 100]);
  }

  const segments: [number, number][][] = [[]];
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    const current = segments[segments.length - 1];
    if (current.length > 0 && Math.abs(pt[0] - current[current.length - 1][0]) > 180) {
      segments.push([pt]);
    } else {
      current.push(pt);
    }
  }
  return segments.filter((s) => s.length >= 2);
}

export function getStampRegionStyle(code: NodeCode): {
  inkHex: string;
  shape: "seal" | "schengen" | "octagon" | "oval";
  regionLabel: string;
} {
  switch (code) {
    case "SIN":
    case "NRT":
      return { inkHex: "#B91C1C", shape: "seal", regionLabel: "ASIA-PASIFIK" };
    case "SYD":
      return { inkHex: "#B91C1C", shape: "oval", regionLabel: "OSEANIA" };
    case "FRA":
      return { inkHex: "#3730A3", shape: "schengen", regionLabel: "EROPA" };
    case "GRU":
    case "IAD":
      return { inkHex: "#0F766E", shape: "octagon", regionLabel: "AMERIKA" };
  }
}

export function deterministicStampRotation(
  publicId: string,
  hopIndex: number
): number {
  let hash = hopIndex * 31;
  for (let i = 0; i < publicId.length; i += 1) {
    hash = (hash * 37 + publicId.charCodeAt(i)) % 997;
  }
  // Range: -6deg to +6deg
  return Math.round(((hash % 121) / 10 - 6) * 10) / 10;
}
