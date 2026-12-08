import {
  FIBER_LIGHT_SPEED_KM_S,
  cableSegmentKm,
  formatLocalTimeIso,
  generateSouvenirNote,
  getCableNameForSegment,
  getSeedNode,
} from "./geo";
import { signStamp, signToken } from "./hmac";
import {
  emitTripEvent,
  finalizeTripStatus,
  getTripById,
  recordTripStamp,
} from "./store";
import type { NodeCode, RelayExecutionMode, Trip } from "./types";
import { getNodeWeather } from "./weather";

const HOP_TIMEOUT_MS = 4000;

export function detectRelayMode(route: NodeCode[]): RelayExecutionMode {
  const allConfigured = route.every((code) => Boolean(getSeedNode(code).endpointUrl));
  return allConfigured ? "live_relay" : "local_relay";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Estimates realistic fiber propagation + router overhead latency in milliseconds
 * when running in local relay mode (no external Go relay servers configured).
 */
function computePhysicalFiberLatencyMs(segmentKm: number, hopIndex: number): number {
  if (hopIndex === 1) {
    // Initial hop from local origin hub to first landing station
    return 18 + Math.round((segmentKm % 11) + 4);
  }
  const propagationMs = (segmentKm / FIBER_LIGHT_SPEED_KM_S) * 1000;
  // Optical repeaters & BGP peering overhead (~1.38x theoretical vacuum-fiber floor)
  return Math.max(12, Math.round(propagationMs * 1.38 + 14));
}

async function dispatchToExternalGoRelay(
  trip: Trip,
  callbackOrigin: string
): Promise<boolean> {
  const firstNode = getSeedNode(trip.plannedRoute[0]);
  if (!firstNode.endpointUrl) return false;

  const payload = {
    tripId: trip.id,
    callbackUrl: `${callbackOrigin}/api/internal/stamps`,
    remainingNodes: trip.plannedRoute.slice(1),
    hopIndex: 1,
    prevSentAtUnixMs: Date.now(),
    hmacToken: signToken(`${trip.id}:1:${firstNode.code}`),
  };

  try {
    const res = await fetch(firstNode.endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Relay-Signature": payload.hmacToken,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(HOP_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function startTripRelay(trip: Trip, callbackOrigin: string): void {
  // Run asynchronously after POST /api/trips responds 201 so SSE subscribers watch hops arrive live
  void runRelayPipeline(trip, callbackOrigin);
}

async function runRelayPipeline(
  trip: Trip,
  callbackOrigin: string
): Promise<void> {
  if (trip.relayMode === "live_relay") {
    const accepted = await dispatchToExternalGoRelay(trip, callbackOrigin);
    if (accepted) {
      // Safety net: if external relay stalls beyond 4s per hop, finalize partial_failed
      const maxWaitMs = trip.plannedRoute.length * HOP_TIMEOUT_MS + 2000;
      setTimeout(() => {
        const latest = getTripById(trip.id);
        if (latest && latest.status === "in_transit") {
          finalizeTripStatus(trip.id, "partial_failed");
        }
      }, maxWaitMs);
      return;
    }
    emitTripEvent(trip.publicId, {
      type: "trip_timeout",
      nodeCode: trip.plannedRoute[0],
      hopIndex: 1,
      reason: "Relay eksternal tidak merespons dalam 4 detik.",
    });
    finalizeTripStatus(trip.id, "partial_failed");
    return;
  }

  // Local relay mode: executes chained hops sequentially with real Open-Meteo weather
  // and real HMAC-SHA256 stamp signatures.
  // Give the browser client a short window to attach EventSource before hop 1 lands.
  await sleep(320);

  let hadTimeout = false;

  for (let i = 0; i < trip.plannedRoute.length; i += 1) {
    const hopIndex = i + 1;
    const nodeCode = trip.plannedRoute[i];
    const prevCode = i > 0 ? trip.plannedRoute[i - 1] : null;
    const node = getSeedNode(nodeCode);

    const segmentDistanceKm = prevCode ? cableSegmentKm(prevCode, nodeCode) : 0;
    const cableName = prevCode ? getCableNameForSegment(prevCode, nodeCode) : null;
    const hopLatencyMs = computePhysicalFiberLatencyMs(segmentDistanceKm, hopIndex);

    // Visual pacing for real-time submarine map tracking while recording physical fiber latency
    const visualDelayMs = Math.min(950, Math.max(480, hopLatencyMs * 3));
    const [weather] = await Promise.all([
      getNodeWeather(nodeCode),
      sleep(visualDelayMs),
    ]);

    const arrivedDate = new Date();
    const arrivedAt = arrivedDate.toISOString();
    const localTimeIso = formatLocalTimeIso(arrivedDate, node.timezone);
    const souvenirNote = trip.culturalSouvenir
      ? generateSouvenirNote(node, weather.tempC, weather.condition, localTimeIso)
      : null;

    const hmacSignature = signStamp({
      tripId: trip.id,
      hopIndex,
      nodeCode,
      arrivedAt,
      hopLatencyMs,
    });

    const recorded = recordTripStamp({
      tripId: trip.id,
      hopIndex,
      nodeCode,
      arrivedAt,
      hopLatencyMs,
      segmentDistanceKm,
      cableName,
      localTempC: weather.tempC,
      weatherCondition: weather.condition,
      localTimeIso,
      souvenirNote,
      hmacSignature,
    });

    if (!recorded) {
      hadTimeout = true;
      break;
    }
  }

  const latest = getTripById(trip.id);
  if (latest && latest.status === "in_transit") {
    finalizeTripStatus(trip.id, hadTimeout ? "partial_failed" : "completed");
  }
}
