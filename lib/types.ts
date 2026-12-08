export type NodeCode = "SIN" | "FRA" | "GRU" | "NRT" | "IAD" | "SYD";

export type TripStatus = "in_transit" | "completed" | "partial_failed";
export type TripVisibility = "public" | "unlisted";
export type RelayExecutionMode = "live_relay" | "local_relay";

export interface RelayNode {
  code: NodeCode;
  city: string;
  countryCode: string;
  countryName: string;
  continent: string;
  timezone: string;
  latitude: number;
  longitude: number;
  endpointUrl: string | null;
  renewableEnergyPct: number;
  isActive: boolean;
  lastHeartbeatAt: string | null;
  localTempC?: number | null;
  weatherCondition?: string | null;
  weatherSource?: "open-meteo" | "unavailable";
}

export interface RoutePreset {
  id: number;
  slug: string;
  title: string;
  description: string;
  nodeCodes: NodeCode[];
  estimatedKm: number;
  isFeatured: boolean;
}

export interface Trip {
  id: string;
  publicId: string;
  userId: string | null;
  presetId: number | null;
  senderLabel: string;
  messageText: string;
  culturalSouvenir: boolean;
  plannedRoute: NodeCode[];
  status: TripStatus;
  visibility: TripVisibility;
  relayMode: RelayExecutionMode;
  totalDistanceKm: number;
  totalLatencyMs: number;
  dispatchedAt: string;
  completedAt: string | null;
}

export interface TripStamp {
  id: number;
  tripId: string;
  hopIndex: number;
  nodeCode: NodeCode;
  arrivedAt: string;
  hopLatencyMs: number;
  segmentDistanceKm: number;
  cableName: string | null;
  localTempC: number | null;
  weatherCondition: string | null;
  localTimeIso: string;
  souvenirNote: string | null;
  hmacSignature: string;
  verified?: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
  createdAt: string;
}

export interface TripDetailResponse {
  trip: Trip;
  stamps: TripStamp[];
  hmacAllValid: boolean;
}

export type TripStreamEvent =
  | {
      type: "stamp_received";
      stamp: TripStamp;
      totalDistanceKm: number;
      totalLatencyMs: number;
    }
  | {
      type: "trip_completed";
      status: TripStatus;
      totalDistanceKm: number;
      totalLatencyMs: number;
      completedAt: string;
    }
  | {
      type: "trip_timeout";
      nodeCode: NodeCode;
      hopIndex: number;
      reason: string;
    };
