import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { EventEmitter } from "node:events";
import {
  SEED_RELAY_NODES,
  SEED_ROUTE_PRESETS,
  getSeedNode,
} from "./geo";
import { generatePublicId, verifyStampSignature } from "./hmac";
import type {
  NodeCode,
  RelayExecutionMode,
  RelayNode,
  RoutePreset,
  Trip,
  TripStamp,
  TripStatus,
  TripStreamEvent,
  TripVisibility,
  UserProfile,
} from "./types";

interface PersistedState {
  profiles: UserProfile[];
  trips: Trip[];
  stamps: TripStamp[];
  nextStampId: number;
}

interface RateLimitBucket {
  timestamps: number[];
}

interface GlobalStoreContainer {
  state: PersistedState;
  loaded: boolean;
  emitter: EventEmitter;
  rateLimits: Map<string, RateLimitBucket>;
  nodeHeartbeats: Map<NodeCode, string>;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "packet-passport.json");
const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour

const globalForStore = globalThis as unknown as {
  __packetPassportStore?: GlobalStoreContainer;
};

function getContainer(): GlobalStoreContainer {
  if (!globalForStore.__packetPassportStore) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalForStore.__packetPassportStore = {
      state: {
        profiles: [],
        trips: [],
        stamps: [],
        nextStampId: 1,
      },
      loaded: false,
      emitter,
      rateLimits: new Map(),
      nodeHeartbeats: new Map(),
    };
  }
  const container = globalForStore.__packetPassportStore;
  if (!container.loaded) {
    container.loaded = true;
    loadFromDisk(container);
  }
  return container;
}

// shortcut: JSON file persistence in .data/packet-passport.json; upgrade to PostgreSQL + Drizzle ORM when DATABASE_URL is configured
function loadFromDisk(container: GlobalStoreContainer): void {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (Array.isArray(parsed.profiles)) container.state.profiles = parsed.profiles;
    if (Array.isArray(parsed.trips)) container.state.trips = parsed.trips;
    if (Array.isArray(parsed.stamps)) container.state.stamps = parsed.stamps;
    if (typeof parsed.nextStampId === "number") {
      container.state.nextStampId = parsed.nextStampId;
    }
  } catch {
    // Keep clean in-memory state if local file is missing or unreadable
  }
}

function saveToDisk(container: GlobalStoreContainer): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(container.state, null, 2), "utf8");
    fs.renameSync(tmpFile, DATA_FILE);
  } catch {
    // Graceful no-op on read-only serverless filesystems
  }
}

export function listRoutePresets(): RoutePreset[] {
  return SEED_ROUTE_PRESETS.map((p) => ({ ...p, nodeCodes: [...p.nodeCodes] }));
}

export function listRelayNodes(): RelayNode[] {
  const { nodeHeartbeats } = getContainer();
  const nowIso = new Date().toISOString();
  return SEED_RELAY_NODES.map((node) => ({
    ...node,
    lastHeartbeatAt: nodeHeartbeats.get(node.code) ?? nowIso,
  }));
}

export function touchNodeHeartbeat(code: NodeCode, iso?: string): void {
  const { nodeHeartbeats } = getContainer();
  nodeHeartbeats.set(code, iso ?? new Date().toISOString());
}

export function upsertUserProfile(
  email: string,
  displayName: string
): UserProfile {
  const container = getContainer();
  const normalizedEmail = email.trim().toLowerCase();
  const existing = container.state.profiles.find(
    (p) => p.email === normalizedEmail
  );
  if (existing) {
    existing.displayName = displayName;
    saveToDisk(container);
    return { ...existing };
  }

  const created: UserProfile = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    displayName,
    role: "user",
    createdAt: new Date().toISOString(),
  };
  container.state.profiles.push(created);
  saveToDisk(container);
  return { ...created };
}

export function checkAndConsumeRateLimit(
  key: string,
  limitPerHour: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const { rateLimits } = getContainer();
  const now = Date.now();
  const bucket = rateLimits.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < RATE_WINDOW_MS);

  if (bucket.timestamps.length >= limitPerHour) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)
    );
    rateLimits.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  bucket.timestamps.push(now);
  rateLimits.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, limitPerHour - bucket.timestamps.length),
    retryAfterSec: 0,
  };
}

export function createTrip(input: {
  userId: string | null;
  presetId: number | null;
  senderLabel: string;
  messageText: string;
  culturalSouvenir: boolean;
  plannedRoute: NodeCode[];
  relayMode: RelayExecutionMode;
}): Trip {
  const container = getContainer();
  const trip: Trip = {
    id: crypto.randomUUID(),
    publicId: generatePublicId(),
    userId: input.userId,
    presetId: input.presetId,
    senderLabel: input.senderLabel || "Anonymous",
    messageText: input.messageText,
    culturalSouvenir: input.culturalSouvenir,
    plannedRoute: [...input.plannedRoute],
    status: "in_transit",
    visibility: "unlisted",
    relayMode: input.relayMode,
    totalDistanceKm: 0,
    totalLatencyMs: 0,
    dispatchedAt: new Date().toISOString(),
    completedAt: null,
  };

  container.state.trips.unshift(trip);
  saveToDisk(container);
  return { ...trip };
}

export function getTripByPublicId(publicId: string): Trip | null {
  const { state } = getContainer();
  const found = state.trips.find((t) => t.publicId === publicId);
  return found ? { ...found, plannedRoute: [...found.plannedRoute] } : null;
}

export function getTripById(tripId: string): Trip | null {
  const { state } = getContainer();
  const found = state.trips.find((t) => t.id === tripId);
  return found ? { ...found, plannedRoute: [...found.plannedRoute] } : null;
}

export function getStampsForTrip(tripId: string): TripStamp[] {
  const { state } = getContainer();
  return state.stamps
    .filter((s) => s.tripId === tripId)
    .sort((a, b) => a.hopIndex - b.hopIndex)
    .map((s) => ({
      ...s,
      verified: verifyStampSignature(
        {
          tripId: s.tripId,
          hopIndex: s.hopIndex,
          nodeCode: s.nodeCode,
          arrivedAt: s.arrivedAt,
          hopLatencyMs: s.hopLatencyMs,
        },
        s.hmacSignature
      ),
    }));
}

export function recordTripStamp(
  input: Omit<TripStamp, "id" | "verified">
): { stamp: TripStamp; trip: Trip; isFinalHop: boolean; duplicate: boolean } | null {
  const container = getContainer();
  const trip = container.state.trips.find((t) => t.id === input.tripId);
  if (!trip) return null;

  // Enforce UNIQUE (trip_id, hop_index) per PRD §3.7
  const existing = container.state.stamps.find(
    (s) => s.tripId === input.tripId && s.hopIndex === input.hopIndex
  );
  if (existing) {
    const isFinal = input.hopIndex >= trip.plannedRoute.length;
    return {
      stamp: { ...existing, verified: true },
      trip: { ...trip },
      isFinalHop: isFinal,
      duplicate: true,
    };
  }

  const stamp: TripStamp = {
    ...input,
    id: container.state.nextStampId++,
  };
  container.state.stamps.push(stamp);
  touchNodeHeartbeat(stamp.nodeCode, stamp.arrivedAt);

  const allTripStamps = container.state.stamps.filter(
    (s) => s.tripId === trip.id
  );
  trip.totalDistanceKm = allTripStamps.reduce(
    (sum, s) => sum + s.segmentDistanceKm,
    0
  );
  trip.totalLatencyMs = allTripStamps.reduce(
    (sum, s) => sum + s.hopLatencyMs,
    0
  );

  const isFinalHop = stamp.hopIndex >= trip.plannedRoute.length;
  if (isFinalHop && trip.status === "in_transit") {
    trip.status = "completed";
    trip.completedAt = stamp.arrivedAt;
  }

  saveToDisk(container);

  const verifiedStamp: TripStamp = { ...stamp, verified: true };
  emitTripEvent(trip.publicId, {
    type: "stamp_received",
    stamp: verifiedStamp,
    totalDistanceKm: trip.totalDistanceKm,
    totalLatencyMs: trip.totalLatencyMs,
  });

  if (isFinalHop) {
    emitTripEvent(trip.publicId, {
      type: "trip_completed",
      status: trip.status,
      totalDistanceKm: trip.totalDistanceKm,
      totalLatencyMs: trip.totalLatencyMs,
      completedAt: trip.completedAt ?? new Date().toISOString(),
    });
  }

  return {
    stamp: verifiedStamp,
    trip: { ...trip },
    isFinalHop,
    duplicate: false,
  };
}

export function finalizeTripStatus(
  tripId: string,
  status: TripStatus
): Trip | null {
  const container = getContainer();
  const trip = container.state.trips.find((t) => t.id === tripId);
  if (!trip) return null;

  trip.status = status;
  trip.completedAt = new Date().toISOString();
  saveToDisk(container);

  emitTripEvent(trip.publicId, {
    type: "trip_completed",
    status: trip.status,
    totalDistanceKm: trip.totalDistanceKm,
    totalLatencyMs: trip.totalLatencyMs,
    completedAt: trip.completedAt,
  });

  return { ...trip };
}

export function updateTripVisibility(
  publicId: string,
  ownerUserId: string,
  visibility: TripVisibility
): Trip | "forbidden" | null {
  const container = getContainer();
  const trip = container.state.trips.find((t) => t.publicId === publicId);
  if (!trip) return null;
  if (!trip.userId || trip.userId !== ownerUserId) return "forbidden";

  trip.visibility = visibility;
  saveToDisk(container);
  return { ...trip };
}

export function deleteTripByOwner(
  publicId: string,
  ownerUserId: string
): "deleted" | "forbidden" | "not_found" {
  const container = getContainer();
  const idx = container.state.trips.findIndex((t) => t.publicId === publicId);
  if (idx === -1) return "not_found";
  const trip = container.state.trips[idx];
  if (!trip.userId || trip.userId !== ownerUserId) return "forbidden";

  container.state.trips.splice(idx, 1);
  // Cascade delete stamps per PRD §3.6
  container.state.stamps = container.state.stamps.filter(
    (s) => s.tripId !== trip.id
  );
  saveToDisk(container);
  return "deleted";
}

export function listTripsByUser(
  userId: string,
  limit = 20,
  offset = 0
): {
  trips: Array<Trip & { stampCount: number }>;
  stats: { totalKm: number; countriesVisited: number; totalTrips: number };
} {
  const { state } = getContainer();
  const owned = state.trips
    .filter((t) => t.userId === userId)
    .sort(
      (a, b) =>
        new Date(b.dispatchedAt).getTime() - new Date(a.dispatchedAt).getTime()
    );

  const countrySet = new Set<string>();
  let totalKm = 0;

  for (const trip of owned) {
    totalKm += trip.totalDistanceKm;
    const stamps = state.stamps.filter((s) => s.tripId === trip.id);
    for (const s of stamps) {
      countrySet.add(getSeedNode(s.nodeCode).countryCode);
    }
  }

  const sliced = owned.slice(offset, offset + limit).map((trip) => ({
    ...trip,
    plannedRoute: [...trip.plannedRoute],
    stampCount: state.stamps.filter((s) => s.tripId === trip.id).length,
  }));

  return {
    trips: sliced,
    stats: {
      totalKm,
      countriesVisited: countrySet.size,
      totalTrips: owned.length,
    },
  };
}

export function emitTripEvent(publicId: string, event: TripStreamEvent): void {
  const { emitter } = getContainer();
  emitter.emit(`trip:${publicId}`, event);
}

export function subscribeTripEvents(
  publicId: string,
  listener: (event: TripStreamEvent) => void
): () => void {
  const { emitter } = getContainer();
  const channel = `trip:${publicId}`;
  emitter.on(channel, listener);
  return () => {
    emitter.off(channel, listener);
  };
}
