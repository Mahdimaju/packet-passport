"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type * as maplibregl from "maplibre-gl";
import {
  SEED_RELAY_NODES,
  getSeedNode,
  interpolateGreatCircleSegments,
} from "@/lib/geo";
import type { NodeCode, TripStamp, TripStatus } from "@/lib/types";

interface CableMapProps {
  plannedRoute: NodeCode[];
  stamps: TripStamp[];
  tripStatus: TripStatus | null;
  customMode: boolean;
  onToggleCustomNode: (code: NodeCode) => void;
}

function buildGraticuleGeoJson() {
  const features: Array<{
    type: "Feature";
    properties: Record<string, never>;
    geometry: { type: "LineString"; coordinates: [number, number][] };
  }> = [];

  for (let lon = -150; lon <= 180; lon += 30) {
    features.push({
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: [
          [lon, -75],
          [lon, 80],
        ],
      },
    });
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    features.push({
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: [
          [-180, lat],
          [180, lat],
        ],
      },
    });
  }

  return { type: "FeatureCollection" as const, features };
}

function buildRouteGeoJson(codes: NodeCode[]) {
  const features: Array<{
    type: "Feature";
    properties: { segmentIndex: number };
    geometry: { type: "LineString"; coordinates: [number, number][] };
  }> = [];

  for (let i = 1; i < codes.length; i += 1) {
    const a = getSeedNode(codes[i - 1]);
    const b = getSeedNode(codes[i]);
    const segments = interpolateGreatCircleSegments(
      [a.longitude, a.latitude],
      [b.longitude, b.latitude],
      44
    );
    for (const coords of segments) {
      features.push({
        type: "Feature",
        properties: { segmentIndex: i },
        geometry: { type: "LineString", coordinates: coords },
      });
    }
  }
  return { type: "FeatureCollection" as const, features };
}

function projectSvg([lon, lat]: [number, number]): [number, number] {
  const x = ((lon + 180) / 360) * 1000;
  const y = ((82 - lat) / 145) * 500;
  return [x, Math.max(12, Math.min(488, y))];
}

export function CableMap({
  plannedRoute,
  stamps,
  tripStatus,
  customMode,
  onToggleCustomNode,
}: CableMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<NodeCode, HTMLButtonElement>>(new Map());
  const onToggleRef = useRef(onToggleCustomNode);
  const customModeRef = useRef(customMode);

  const [mapReady, setMapReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    onToggleRef.current = onToggleCustomNode;
    customModeRef.current = customMode;
  }, [onToggleCustomNode, customMode]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const reachedCodes = useMemo(
    () => stamps.map((s) => s.nodeCode),
    [stamps]
  );

  const nextTargetCode = useMemo<NodeCode | null>(() => {
    if (tripStatus !== "in_transit") return null;
    return plannedRoute[stamps.length] ?? null;
  }, [plannedRoute, stamps.length, tripStatus]);

  // Initialize MapLibre GL JS once with self-contained dark maritime style
  useEffect(() => {
    let cancelled = false;
    let mapInstance: maplibregl.Map | null = null;
    const createdMarkers: maplibregl.Marker[] = [];
    const markerMap = markersRef.current;

    async function initMap() {
      if (!containerRef.current) return;
      try {
        const ml = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;

        mapInstance = new ml.Map({
          container: containerRef.current,
          center: [35, 14],
          zoom: 1.45,
          minZoom: 1,
          maxZoom: 6.5,
          attributionControl: false,
          renderWorldCopies: true,
          style: {
            version: 8,
            sources: {
              graticule: {
                type: "geojson",
                data: buildGraticuleGeoJson(),
              },
              land: {
                type: "geojson",
                data: "/data/world-land.geojson",
              },
              cables: {
                type: "geojson",
                data: "/data/submarine-cables.geojson",
              },
              "planned-route": {
                type: "geojson",
                data: { type: "FeatureCollection", features: [] },
              },
              "active-route": {
                type: "geojson",
                data: { type: "FeatureCollection", features: [] },
              },
              "pulse-head": {
                type: "geojson",
                data: { type: "FeatureCollection", features: [] },
              },
            },
            layers: [
              {
                id: "ocean-bg",
                type: "background",
                paint: { "background-color": "#050914" },
              },
              {
                id: "graticule-lines",
                type: "line",
                source: "graticule",
                paint: {
                  "line-color": "#94A3B8",
                  "line-opacity": 0.08,
                  "line-width": 0.75,
                },
              },
              {
                id: "land-fill",
                type: "fill",
                source: "land",
                paint: { "fill-color": "#0B1221" },
              },
              {
                id: "land-coast",
                type: "line",
                source: "land",
                paint: {
                  "line-color": "#1E293B",
                  "line-width": 1,
                },
              },
              {
                id: "submarine-cables",
                type: "line",
                source: "cables",
                paint: {
                  "line-color": "#38BDF8",
                  "line-width": 1,
                  "line-opacity": 0.16,
                },
              },
              {
                id: "planned-route-line",
                type: "line",
                source: "planned-route",
                paint: {
                  "line-color": "#22D3EE",
                  "line-width": 1.75,
                  "line-opacity": 0.4,
                  "line-dasharray": [3, 3],
                },
              },
              {
                id: "active-route-glow",
                type: "line",
                source: "active-route",
                paint: {
                  "line-color": "#22D3EE",
                  "line-width": 7,
                  "line-opacity": 0.22,
                  "line-blur": 4,
                },
              },
              {
                id: "active-route-core",
                type: "line",
                source: "active-route",
                paint: {
                  "line-color": "#22D3EE",
                  "line-width": 2.5,
                  "line-opacity": 0.96,
                },
              },
              {
                id: "pulse-head-halo",
                type: "circle",
                source: "pulse-head",
                paint: {
                  "circle-radius": 10,
                  "circle-color": "#22D3EE",
                  "circle-opacity": 0.3,
                  "circle-blur": 0.6,
                },
              },
              {
                id: "pulse-head-core",
                type: "circle",
                source: "pulse-head",
                paint: {
                  "circle-radius": 4.5,
                  "circle-color": "#F8FAFC",
                  "circle-stroke-width": 2,
                  "circle-stroke-color": "#22D3EE",
                },
              },
            ],
          },
        });

        mapInstance.addControl(
          new ml.NavigationControl({ showCompass: false }),
          "top-right"
        );
        mapInstance.addControl(
          new ml.AttributionControl({
            compact: true,
            customAttribution: "TeleGeography Submarine Cable Map & Natural Earth",
          }),
          "bottom-right"
        );

        mapInstance.on("error", (err: { error?: { message?: string } }) => {
          // Only fall back if WebGL context itself fails
          if (err?.error?.message?.toLowerCase().includes("webgl")) {
            setWebglFailed(true);
          }
        });

        mapInstance.on("load", () => {
          if (cancelled || !mapInstance) return;
          mapRef.current = mapInstance;

          for (const node of SEED_RELAY_NODES) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "pp-map-node-marker";
            btn.dataset.nodeCode = node.code;
            btn.setAttribute(
              "aria-label",
              `${node.code} ${node.city}, ${node.countryName}`
            );
            btn.style.cssText =
              "display:inline-flex;align-items:center;gap:6px;padding:4px 8px;min-height:32px;border-radius:6px;background:rgba(11,18,33,0.92);border:1px solid rgba(148,163,184,0.38);color:#F8FAFC;font-family:var(--font-mono),monospace;font-size:11px;font-weight:700;cursor:pointer;transition:transform 150ms ease,border-color 150ms ease,background-color 150ms ease;";
            btn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              if (customModeRef.current) {
                onToggleRef.current(node.code);
              }
            });

            const marker = new ml.Marker({ element: btn, anchor: "center" })
              .setLngLat([node.longitude, node.latitude])
              .addTo(mapInstance);
            createdMarkers.push(marker);
            markerMap.set(node.code, btn);
          }

          setMapReady(true);
        });
      } catch {
        if (!cancelled) setWebglFailed(true);
      }
    }

    void initMap();

    return () => {
      cancelled = true;
      for (const m of createdMarkers) m.remove();
      markerMap.clear();
      mapRef.current = null;
      if (mapInstance) mapInstance.remove();
    };
  }, []);

  // Update route lines & marker appearance when route or stamps change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const plannedSrc = map.getSource("planned-route") as
      | maplibregl.GeoJSONSource
      | undefined;
    if (plannedSrc) {
      plannedSrc.setData(buildRouteGeoJson(plannedRoute));
    }

    const activeSrc = map.getSource("active-route") as
      | maplibregl.GeoJSONSource
      | undefined;
    if (activeSrc) {
      const activeCodes =
        reachedCodes.length >= 2
          ? reachedCodes
          : tripStatus === null
            ? plannedRoute
            : [];
      activeSrc.setData(buildRouteGeoJson(activeCodes));
    }

    // Update marker badges and accessible labels
    for (const node of SEED_RELAY_NODES) {
      const btn = markersRef.current.get(node.code);
      if (!btn) continue;

      const orderIdx = plannedRoute.indexOf(node.code);
      const isReached = reachedCodes.includes(node.code);
      const isNext = nextTargetCode === node.code;

      let dotColor = "#64748B";
      let borderColor = "rgba(148,163,184,0.35)";
      let bgColor = "rgba(11,18,33,0.92)";

      if (isReached) {
        dotColor = "#10B981";
        borderColor = "#10B981";
      } else if (isNext) {
        dotColor = "#F59E0B";
        borderColor = "#F59E0B";
      } else if (orderIdx >= 0) {
        dotColor = "#22D3EE";
        borderColor = "#22D3EE";
        bgColor = "rgba(11,18,33,0.96)";
      }

      btn.style.borderColor = borderColor;
      btn.style.backgroundColor = bgColor;
      btn.style.cursor = customMode ? "pointer" : "default";
      btn.title = customMode
        ? `Klik untuk tambah/hapus ${node.city} (${node.code})`
        : `${node.city} (${node.code})`;

      const badgeHtml =
        orderIdx >= 0
          ? `<span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:4px;background:${dotColor};color:#050914;font-size:10px;font-weight:700;">${orderIdx + 1}</span>`
          : `<span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:${dotColor};"></span>`;

      btn.innerHTML = `${badgeHtml}<span>${node.code}</span>`;
    }
  }, [plannedRoute, reachedCodes, nextTargetCode, tripStatus, customMode, mapReady]);

  // Fit bounds when dispatch begins (skipped under prefers-reduced-motion)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || reducedMotion || tripStatus !== "in_transit") return;
    if (plannedRoute.length < 2) return;

    let minLng = 180;
    let maxLng = -180;
    let minLat = 90;
    let maxLat = -90;
    for (const code of plannedRoute) {
      const n = getSeedNode(code);
      minLng = Math.min(minLng, n.longitude);
      maxLng = Math.max(maxLng, n.longitude);
      minLat = Math.min(minLat, n.latitude);
      maxLat = Math.max(maxLat, n.latitude);
    }

    if (maxLng - minLng > 200) {
      map.easeTo({ center: [25, 12], zoom: 1.35, duration: 500 });
    } else {
      map.fitBounds(
        [
          [minLng, minLat],
          [maxLng, maxLat],
        ],
        { padding: { top: 80, right: 60, bottom: 90, left: 60 }, duration: 500, maxZoom: 3.5 }
      );
    }
  }, [tripStatus, plannedRoute, mapReady, reducedMotion]);

  // Animate light pulse head strictly while in_transit and not paused/reduced-motion
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const pulseSrc = map.getSource("pulse-head") as
      | maplibregl.GeoJSONSource
      | undefined;
    if (!pulseSrc) return;

    if (
      tripStatus !== "in_transit" ||
      motionPaused ||
      reducedMotion ||
      plannedRoute.length < 2
    ) {
      pulseSrc.setData({ type: "FeatureCollection", features: [] });
      return;
    }

    const fromIndex = Math.max(0, stamps.length - 1);
    const toIndex = Math.min(plannedRoute.length - 1, fromIndex + 1);
    const fromNode = getSeedNode(plannedRoute[fromIndex]);
    const toNode = getSeedNode(plannedRoute[toIndex]);
    const segments = interpolateGreatCircleSegments(
      [fromNode.longitude, fromNode.latitude],
      [toNode.longitude, toNode.latitude],
      60
    );
    const flatPoints = segments.flat();
    if (flatPoints.length < 2) return;

    let rafId = 0;
    const startTs = performance.now();
    const cycleMs = 950;

    const tick = (now: number) => {
      const progress = ((now - startTs) % cycleMs) / cycleMs;
      const ptIdx = Math.min(
        flatPoints.length - 1,
        Math.floor(progress * (flatPoints.length - 1))
      );
      const pt = flatPoints[ptIdx];
      pulseSrc.setData({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {},
            geometry: { type: "Point", coordinates: pt },
          },
        ],
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      pulseSrc.setData({ type: "FeatureCollection", features: [] });
    };
  }, [tripStatus, stamps.length, plannedRoute, motionPaused, reducedMotion, mapReady]);

  // Accessible SVG fallback when WebGL is unavailable
  if (webglFailed) {
    const fallbackRouteLines = buildRouteGeoJson(
      reachedCodes.length >= 2 ? reachedCodes : plannedRoute
    ).features;

    return (
      <div
        className="relative w-full h-full bg-[var(--bg-abyss)] overflow-hidden select-none"
        role="region"
        aria-label="Peta kabel bawah laut global"
      >
        <svg
          viewBox="0 0 1000 500"
          className="w-full h-full object-cover"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label="Visualisasi jalur kabel bawah laut antar 6 relay node global"
        >
          <rect width="1000" height="500" fill="#050914" />
          {[100, 200, 300, 400].map((y) => (
            <line
              key={`lat-${y}`}
              x1="0"
              y1={y}
              x2="1000"
              y2={y}
              stroke="#94A3B8"
              strokeOpacity="0.08"
              strokeWidth="1"
            />
          ))}
          {[166, 333, 500, 666, 833].map((x) => (
            <line
              key={`lon-${x}`}
              x1={x}
              y1="0"
              x2={x}
              y2="500"
              stroke="#94A3B8"
              strokeOpacity="0.08"
              strokeWidth="1"
            />
          ))}
          {fallbackRouteLines.map((feat, idx) => {
            const pts = feat.geometry.coordinates
              .map((c) => projectSvg(c).join(","))
              .join(" ");
            return (
              <polyline
                key={`seg-${idx}`}
                points={pts}
                fill="none"
                stroke="#22D3EE"
                strokeWidth="2.5"
              />
            );
          })}
          {SEED_RELAY_NODES.map((node) => {
            const [cx, cy] = projectSvg([node.longitude, node.latitude]);
            const idx = plannedRoute.indexOf(node.code);
            return (
              <g key={node.code}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={idx >= 0 ? 7 : 5}
                  fill={idx >= 0 ? "#22D3EE" : "#64748B"}
                />
                <text
                  x={cx + 10}
                  y={cy + 4}
                  fill="#F8FAFC"
                  fontSize="12"
                  fontFamily="monospace"
                >
                  {node.code}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="absolute bottom-3 left-3 text-xs font-mono text-[var(--text-secondary)] bg-[var(--bg-trench)]/90 px-2.5 py-1 rounded border border-[var(--border-subtle)]">
          Mode peta vektor SVG (WebGL tidak aktif di peramban ini)
        </p>
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full bg-[var(--bg-abyss)]"
      role="region"
      aria-label="Peta kabel bawah laut global interaktif"
    >
      <div ref={containerRef} className="w-full h-full" />

      {!mapReady && (
        <div
          aria-live="polite"
          className="absolute inset-0 flex items-center justify-center bg-[var(--bg-abyss)] text-[var(--text-secondary)] font-mono text-xs"
        >
          Memuat layer 734 kabel bawah laut dunia...
        </div>
      )}

      {tripStatus === "in_transit" && !reducedMotion && (
        <button
          type="button"
          onClick={() => setMotionPaused((prev) => !prev)}
          className="absolute top-3 right-14 z-10 min-h-[44px] px-3 rounded-md bg-[var(--bg-trench)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--signal-cyan)] transition-colors"
        >
          {motionPaused ? "Lanjut Animasi Peta" : "Jeda Animasi Peta"}
        </button>
      )}
    </div>
  );
}
