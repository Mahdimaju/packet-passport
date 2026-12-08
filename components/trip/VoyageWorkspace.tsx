"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CableMap } from "@/components/map/CableMap";
import { TicketForm } from "@/components/trip/TicketForm";
import { getSeedNode } from "@/lib/geo";
import type {
  NodeCode,
  RelayExecutionMode,
  RoutePreset,
  TripStamp,
  TripStatus,
  TripStreamEvent,
} from "@/lib/types";

interface VoyageWorkspaceProps {
  initialPresets: RoutePreset[];
}

interface ActiveVoyage {
  publicId: string;
  status: TripStatus;
  relayMode: RelayExecutionMode;
  plannedRoute: NodeCode[];
  stamps: TripStamp[];
  totalDistanceKm: number;
  totalLatencyMs: number;
  streamError: string | null;
}

export function VoyageWorkspace({ initialPresets }: VoyageWorkspaceProps) {
  const defaultPreset = initialPresets[0];
  const [selectedPresetId, setSelectedPresetId] = useState<number | null>(
    defaultPreset?.id ?? null
  );
  const [customMode, setCustomMode] = useState(false);
  const [plannedRoute, setPlannedRoute] = useState<NodeCode[]>(
    defaultPreset?.nodeCodes ?? ["SIN", "NRT", "IAD", "GRU", "SYD"]
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isFormCompact, setIsFormCompact] = useState(false);
  const [voyage, setVoyage] = useState<ActiveVoyage | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  function handleSelectPreset(preset: RoutePreset) {
    setCustomMode(false);
    setSelectedPresetId(preset.id);
    setPlannedRoute([...preset.nodeCodes]);
    setFormError(null);
  }

  function handleEnableCustomMode() {
    setCustomMode(true);
    setSelectedPresetId(null);
    setFormError(null);
  }

  function handleToggleCustomNode(code: NodeCode) {
    setFormError(null);
    setPlannedRoute((prev) => {
      if (prev.includes(code)) {
        return prev.filter((item) => item !== code);
      }
      if (prev.length >= 6) {
        setFormError("Maksimal 6 titik singgah per perjalanan.");
        return prev;
      }
      return [...prev, code];
    });
  }

  function handleResetCustomRoute() {
    setPlannedRoute([]);
  }

  function startStream(publicId: string) {
    eventSourceRef.current?.close();
    const es = new EventSource(`/api/trips/${publicId}/stream`);
    eventSourceRef.current = es;

    const handleStamp = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as Extract<
          TripStreamEvent,
          { type: "stamp_received" }
        >;
        setVoyage((prev) => {
          if (!prev || prev.publicId !== publicId) return prev;
          const exists = prev.stamps.some(
            (s) => s.hopIndex === data.stamp.hopIndex
          );
          const nextStamps = exists
            ? prev.stamps
            : [...prev.stamps, data.stamp].sort(
                (a, b) => a.hopIndex - b.hopIndex
              );
          return {
            ...prev,
            stamps: nextStamps,
            totalDistanceKm: data.totalDistanceKm,
            totalLatencyMs: data.totalLatencyMs,
          };
        });
      } catch {
        // Ignore malformed SSE frames
      }
    };

    const handleComplete = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as Extract<
          TripStreamEvent,
          { type: "trip_completed" }
        >;
        setVoyage((prev) => {
          if (!prev || prev.publicId !== publicId) return prev;
          return {
            ...prev,
            status: data.status,
            totalDistanceKm: data.totalDistanceKm,
            totalLatencyMs: data.totalLatencyMs,
          };
        });
      } finally {
        es.close();
      }
    };

    const handleTimeout = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as Extract<
          TripStreamEvent,
          { type: "trip_timeout" }
        >;
        setVoyage((prev) =>
          prev && prev.publicId === publicId
            ? { ...prev, streamError: data.reason }
            : prev
        );
      } catch {
        // Ignore parse error
      }
    };

    es.addEventListener("stamp_received", handleStamp);
    es.addEventListener("trip_completed", handleComplete);
    es.addEventListener("trip_timeout", handleTimeout);

    es.onerror = () => {
      es.close();
      // Sync final state from REST endpoint if SSE closed prematurely
      fetch(`/api/trips/${publicId}`)
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            res: {
              trip?: {
                status: TripStatus;
                totalDistanceKm: number;
                totalLatencyMs: number;
              };
              stamps?: TripStamp[];
            } | null
          ) => {
            if (!res?.trip) return;
            setVoyage((prev) =>
              prev && prev.publicId === publicId
                ? {
                    ...prev,
                    status: res.trip!.status,
                    stamps: res.stamps ?? prev.stamps,
                    totalDistanceKm: res.trip!.totalDistanceKm,
                    totalLatencyMs: res.trip!.totalLatencyMs,
                    streamError:
                      res.trip!.status === "in_transit"
                        ? "Koneksi live terputus. Buka paspor untuk melihat status terbaru."
                        : null,
                  }
                : prev
            );
          }
        )
        .catch(() => {});
    };
  }

  async function handleDispatch(input: {
    messageText: string;
    senderLabel: string;
    culturalSouvenir: boolean;
  }) {
    setIsSubmitting(true);
    setFormError(null);

    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageText: input.messageText,
          senderLabel: input.senderLabel,
          nodeCodes: plannedRoute,
          presetId: customMode ? null : selectedPresetId,
          culturalSouvenir: input.culturalSouvenir,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        publicId?: string;
        status?: TripStatus;
        relayMode?: RelayExecutionMode;
      };

      if (!res.ok || !data.publicId) {
        setFormError(
          data.error ?? "Gagal memberangkatkan paket. Coba lagi sesaat lagi."
        );
        return;
      }

      // Collapse form panel so user can focus on the cable map (design.md §4.1 & §6)
      setIsFormCompact(true);
      setVoyage({
        publicId: data.publicId,
        status: data.status ?? "in_transit",
        relayMode: data.relayMode ?? "local_relay",
        plannedRoute: [...plannedRoute],
        stamps: [],
        totalDistanceKm: 0,
        totalLatencyMs: 0,
        streamError: null,
      });

      startStream(data.publicId);
    } catch {
      setFormError("Tidak dapat terhubung ke Hub API. Periksa koneksi kamu.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleResetVoyage() {
    eventSourceRef.current?.close();
    setVoyage(null);
    setIsFormCompact(false);
  }

  const activeRoute = voyage ? voyage.plannedRoute : plannedRoute;
  const statusLabel =
    voyage?.status === "completed"
      ? "Selesai"
      : voyage?.status === "partial_failed"
        ? "Parsial"
        : "Dalam Perjalanan";

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative flex flex-col md:block md:h-[calc(100dvh-3.5rem)] md:min-h-[640px] bg-[var(--bg-abyss)] md:overflow-hidden"
    >
      {/* Full-bleed submarine cable map: 52dvh on mobile, absolute inset-0 full canvas on md+ */}
      <div className="relative w-full h-[52dvh] min-h-[300px] md:absolute md:inset-0 md:h-auto">
        <CableMap
          plannedRoute={activeRoute}
          stamps={voyage?.stamps ?? []}
          tripStatus={voyage?.status ?? null}
          customMode={customMode && !voyage}
          onToggleCustomNode={handleToggleCustomNode}
        />
      </div>

      {/* Loket Keberangkatan: bottom-stacked sheet on mobile, floating left glass panel on md+ */}
      <div className="relative z-20 px-3 py-3 md:p-0 md:absolute md:top-4 md:left-4 md:w-[348px] lg:w-[392px]">
        <TicketForm
          presets={initialPresets}
          selectedPresetId={selectedPresetId}
          customMode={customMode}
          plannedRoute={plannedRoute}
          isSubmitting={isSubmitting}
          isCompact={isFormCompact}
          errorMessage={formError}
          onSelectPreset={handleSelectPreset}
          onEnableCustomMode={handleEnableCustomMode}
          onToggleCustomNode={handleToggleCustomNode}
          onResetCustomRoute={handleResetCustomRoute}
          onToggleCompact={() => setIsFormCompact((prev) => !prev)}
          onSubmit={handleDispatch}
        />
      </div>

      {/* Live Telemetry panel (only rendered when a packet has been dispatched) */}
      {voyage && (
        <aside
          aria-live="polite"
          aria-label="Telemetri langsung estafet paket"
          className="relative z-20 mx-3 mb-4 md:m-0 md:absolute md:bottom-4 md:right-4 md:w-[360px] lg:w-[410px] abyss-glass rounded-xl overflow-hidden shadow-[0_18px_42px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border-subtle)]">
            <div className="min-w-0">
              <p className="telemetry-label text-[var(--signal-cyan)]">
                LIVE TELEMETRY
              </p>
              <p className="font-mono text-xs text-[var(--text-secondary)] truncate">
                #{voyage.publicId.toUpperCase()} ·{" "}
                {voyage.relayMode === "live_relay"
                  ? "Relay Multi-Region"
                  : "Estafet Lokal (Simulasi Latensi Fisik)"}
              </p>
            </div>
            <span
              className={[
                "shrink-0 px-2.5 py-1 rounded font-mono text-xs font-semibold border",
                voyage.status === "completed"
                  ? "bg-[var(--signal-emerald)]/15 border-[var(--signal-emerald)]/60 text-[var(--signal-emerald)]"
                  : voyage.status === "partial_failed"
                    ? "bg-[var(--signal-coral)]/15 border-[var(--signal-coral)]/60 text-[var(--signal-coral)]"
                    : "bg-[var(--signal-amber)]/15 border-[var(--signal-amber)]/60 text-[var(--signal-amber)]",
              ].join(" ")}
            >
              {statusLabel}
            </span>
          </div>

          <div className="p-4 space-y-2.5 max-h-[42dvh] overflow-y-auto">
            {voyage.stamps.length === 0 && voyage.status === "in_transit" && (
              <p className="text-sm text-[var(--text-secondary)] font-mono">
                Menghubungi simpul pertama ({voyage.plannedRoute[0]})...
              </p>
            )}

            {voyage.stamps.map((stamp) => {
              const node = getSeedNode(stamp.nodeCode);
              return (
                <div
                  key={stamp.hopIndex}
                  className="animate-stamp-impact rounded-lg bg-[#070D1C]/90 border border-[var(--border-subtle)] px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                      Hop {stamp.hopIndex}: {stamp.nodeCode} ({node.city})
                    </span>
                    <span className="font-mono text-xs text-[var(--signal-emerald)]">
                      {stamp.hopLatencyMs} ms
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-[var(--text-secondary)] font-mono">
                    <span>
                      {stamp.localTempC !== null
                        ? `${Math.round(stamp.localTempC)}°C ${stamp.weatherCondition ?? ""}`
                        : "Cuaca tidak tersedia"}
                    </span>
                    {stamp.cableName && <span>Kabel: {stamp.cableName}</span>}
                  </div>
                  {stamp.souvenirNote && (
                    <p className="text-xs text-[var(--text-primary)]/90 mt-1">
                      {stamp.souvenirNote}
                    </p>
                  )}
                </div>
              );
            })}

            {voyage.streamError && (
              <p
                role="alert"
                className="text-xs text-[var(--signal-coral)] bg-[var(--signal-coral)]/10 border border-[var(--signal-coral)]/40 rounded-md px-3 py-2"
              >
                {voyage.streamError}
              </p>
            )}
          </div>

          {/* Cumulative footer & reveal CTA */}
          <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[#070D1C]/70 space-y-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[var(--text-secondary)]">
                Singgahan: {voyage.stamps.length}/{voyage.plannedRoute.length}
              </span>
              <span className="text-[var(--text-primary)]">
                {voyage.totalDistanceKm.toLocaleString("id-ID")} km ·{" "}
                {voyage.totalLatencyMs} ms
              </span>
            </div>

            {voyage.status !== "in_transit" && (
              <div className="animate-passport-reveal flex flex-wrap gap-2">
                <Link
                  href={`/passport/${voyage.publicId}`}
                  className="flex-1 inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg font-display font-bold text-sm bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8] transition-colors"
                >
                  Buka Paspor Digital
                </Link>
                <button
                  type="button"
                  onClick={handleResetVoyage}
                  className="min-h-[44px] px-3 rounded-lg text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--signal-cyan)] transition-colors"
                >
                  Kirim Lagi
                </button>
              </div>
            )}
          </div>
        </aside>
      )}
    </main>
  );
}
