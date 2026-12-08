import { NextRequest } from "next/server";
import {
  getStampsForTrip,
  getTripByPublicId,
  subscribeTripEvents,
} from "@/lib/store";
import type { TripStreamEvent } from "@/lib/types";

function formatSseMessage(event: TripStreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  const { publicId } = await context.params;
  const trip = getTripByPublicId(publicId);

  if (!trip) {
    return new Response(JSON.stringify({ error: "Paspor tidak ditemukan." }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const safeClose = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      };

      // Replay any stamps already persisted before this SSE client connected
      const existingStamps = getStampsForTrip(trip.id);
      let runningKm = 0;
      let runningMs = 0;
      for (const stamp of existingStamps) {
        runningKm += stamp.segmentDistanceKm;
        runningMs += stamp.hopLatencyMs;
        safeEnqueue(
          formatSseMessage({
            type: "stamp_received",
            stamp,
            totalDistanceKm: runningKm,
            totalLatencyMs: runningMs,
          })
        );
      }

      if (trip.status !== "in_transit") {
        safeEnqueue(
          formatSseMessage({
            type: "trip_completed",
            status: trip.status,
            totalDistanceKm: trip.totalDistanceKm,
            totalLatencyMs: trip.totalLatencyMs,
            completedAt: trip.completedAt ?? new Date().toISOString(),
          })
        );
        safeClose();
        return;
      }

      const seenHops = new Set<number>(existingStamps.map((s) => s.hopIndex));

      const unsubscribe = subscribeTripEvents(publicId, (event) => {
        if (event.type === "stamp_received") {
          if (seenHops.has(event.stamp.hopIndex)) return;
          seenHops.add(event.stamp.hopIndex);
        }
        safeEnqueue(formatSseMessage(event));
        if (event.type === "trip_completed") {
          cleanup();
          safeClose();
        }
      });

      const keepAlive = setInterval(() => {
        safeEnqueue(": ping\n\n");
      }, 15_000);

      const cleanup = () => {
        clearInterval(keepAlive);
        unsubscribe();
      };

      request.signal.addEventListener("abort", () => {
        cleanup();
        safeClose();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
