"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { RelayNode } from "@/lib/types";

interface NodesBoardProps {
  initialNodes: RelayNode[];
}

export function NodesBoard({ initialNodes }: NodesBoardProps) {
  const [nodes, setNodes] = useState<RelayNode[]>(initialNodes);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const fetchLiveNodes = useCallback(async (showSpinner = true) => {
    if (showSpinner) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await fetch("/api/nodes", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { nodes?: RelayNode[] };
      if (!Array.isArray(data.nodes)) {
        throw new Error("Respons status node tidak valid.");
      }
      setNodes(data.nodes);
      setError(null);
      setLastUpdated(
        new Intl.DateTimeFormat("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }).format(new Date())
      );
    } catch {
      setError(
        "Gagal memperbarui data cuaca dan status relay node. Periksa koneksi lalu coba segarkan kembali."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/nodes", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{ nodes?: RelayNode[] }>;
      })
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.nodes)) {
          setNodes(data.nodes);
          setLastUpdated(
            new Intl.DateTimeFormat("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            }).format(new Date())
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setError(
          "Gagal memperbarui data cuaca dan status relay node. Periksa koneksi lalu coba segarkan kembali."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeCount = nodes.filter((n) => n.isActive).length;
  const externalCount = nodes.filter((n) => Boolean(n.endpointUrl)).length;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 mx-auto w-full max-w-[1200px] px-4 sm:px-6 py-8 space-y-8"
    >
      {/* Header row tailored to network monitoring job */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-2 max-w-2xl">
          <p className="telemetry-label text-[var(--signal-cyan)]">
            PAPAN STATUS JARINGAN GLOBAL
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-[var(--text-primary)]">
            6 Stasiun Relay Kabel Bawah Laut
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Kondisi cuaca kota data center diambil langsung dari Open-Meteo
            (cache 15 menit). Persentase energi terbarukan adalah estimasi grid
            regional masing-masing lokasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center min-h-[44px] px-3.5 rounded-lg bg-[var(--bg-trench)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)]">
            Aktif: {activeCount}/{nodes.length} ·{" "}
            {externalCount > 0
              ? `${externalCount} Relay Eksternal`
              : "Mode Estafet Lokal"}
          </span>

          <button
            type="button"
            onClick={() => void fetchLiveNodes()}
            disabled={loading}
            className="min-h-[44px] px-4 rounded-lg font-display font-bold text-sm bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8] disabled:opacity-50 transition-colors"
          >
            {loading ? "Memperbarui..." : "Segarkan Status"}
          </button>
        </div>
      </header>

      {/* Error state (R-27) */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--signal-coral)]/70 bg-[var(--signal-coral)]/12 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-[var(--text-primary)]">{error}</p>
          <button
            type="button"
            onClick={() => void fetchLiveNodes()}
            className="min-h-[44px] px-4 rounded-lg border border-[var(--signal-coral)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--signal-coral)]/20 transition-colors"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Empty state (R-27) */}
      {!loading && nodes.length === 0 ? (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-trench)] p-8 text-center space-y-3">
          <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
            Belum Ada Relay Node Terdaftar
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Daftar simpul regional belum tersedia saat ini. Muat ulang halaman
            untuk mengecek kembali.
          </p>
        </section>
      ) : (
        /* Three-state responsive grid: 1-col phone -> 2-col tablet -> 3-col desktop */
        <section
          aria-label="Daftar stasiun relay regional"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
        >
          {nodes.map((node) => {
            const latLabel = `${Math.abs(node.latitude).toFixed(2)}° ${
              node.latitude >= 0 ? "LU" : "LS"
            }`;
            const lonLabel = `${Math.abs(node.longitude).toFixed(2)}° ${
              node.longitude >= 0 ? "BT" : "BB"
            }`;
            const hasWeather =
              typeof node.localTempC === "number" && Boolean(node.weatherCondition);

            return (
              <article
                key={node.code}
                className="rounded-xl bg-[var(--bg-trench)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-[var(--text-secondary)]">
                        {node.continent} · {node.countryCode}
                      </p>
                      <h2 className="font-display font-bold text-xl text-[var(--text-primary)] mt-0.5">
                        <span className="font-mono text-[var(--signal-cyan)] mr-2">
                          {node.code}
                        </span>
                        {node.city}
                      </h2>
                    </div>

                    <span
                      className={[
                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-mono text-xs font-semibold border",
                        node.isActive
                          ? "bg-[var(--signal-emerald)]/12 border-[var(--signal-emerald)]/55 text-[var(--signal-emerald)]"
                          : "bg-[var(--signal-coral)]/12 border-[var(--signal-coral)]/55 text-[var(--signal-coral)]",
                      ].join(" ")}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          node.isActive
                            ? "bg-[var(--signal-emerald)]"
                            : "bg-[var(--signal-coral)]"
                        }`}
                        aria-hidden="true"
                      />
                      {node.isActive ? "Online" : "Offline"}
                    </span>
                  </div>

                  {/* Coordinate & live weather readout */}
                  <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--border-subtle)] font-mono text-xs">
                    <div>
                      <dt className="text-[var(--text-secondary)]">Koordinat</dt>
                      <dd className="text-[var(--text-primary)] mt-0.5">
                        {latLabel}, {lonLabel}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-secondary)]">
                        Cuaca Lokal
                      </dt>
                      <dd className="text-[var(--text-primary)] mt-0.5">
                        {loading && !hasWeather
                          ? "Mengambil Open-Meteo..."
                          : hasWeather
                            ? `${Math.round(node.localTempC!)}°C · ${node.weatherCondition}`
                            : "Tidak tersedia"}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Regional renewable energy estimate bar */}
                <div className="space-y-1.5 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="text-[var(--text-secondary)]">
                      Estimasi Energi Hijau Grid
                    </span>
                    <span className="text-[var(--signal-emerald)] font-semibold">
                      {node.renewableEnergyPct}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`Estimasi energi terbarukan ${node.city}`}
                    aria-valuenow={node.renewableEnergyPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2 w-full rounded bg-[#050914] overflow-hidden border border-[var(--border-subtle)]"
                  >
                    <div
                      className="h-full bg-[var(--signal-emerald)]"
                      style={{ width: `${node.renewableEnergyPct}%` }}
                    />
                  </div>
                  <p className="font-mono text-[11px] text-[var(--text-secondary)] pt-1">
                    Endpoint:{" "}
                    {node.endpointUrl
                      ? "Go Relay Eksternal aktif"
                      : "Estafet lokal (belum diikat ke server Fly.io)"}
                  </p>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)] text-xs font-mono text-[var(--text-secondary)]">
        <span>
          {lastUpdated
            ? `Pembaruan cuaca terakhir: ${lastUpdated} WIB/Lokal`
            : "Memuat pembaruan cuaca langsung dari Open-Meteo..."}
        </span>
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] text-[var(--signal-cyan)] hover:underline underline-offset-4"
        >
          Kembali ke Peta &amp; Kirim Paket
        </Link>
      </footer>
    </main>
  );
}
