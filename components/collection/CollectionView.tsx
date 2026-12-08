"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Trip, TripVisibility } from "@/lib/types";

interface TripSummary extends Trip {
  stampCount: number;
}

interface CollectionPayload {
  trips: TripSummary[];
  stats: {
    totalKm: number;
    countriesVisited: number;
    totalTrips: number;
  };
}

export function CollectionView() {
  const [data, setData] = useState<CollectionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TripSummary | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const loadCollection = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauthorized(false);
    try {
      const res = await fetch("/api/me/trips?limit=30&offset=0", {
        cache: "no-store",
      });
      if (res.status === 401) {
        setUnauthorized(true);
        setData(null);
        return;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as CollectionPayload;
      setData(json);
    } catch {
      setError("Gagal memuat daftar koleksi paspor. Coba muat ulang.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/auth", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ user?: { id: string } | null }>) : null))
      .then(async (auth) => {
        if (!active) return;
        if (!auth?.user) {
          setUnauthorized(true);
          setData(null);
          return;
        }
        const res = await fetch("/api/me/trips?limit=30&offset=0", {
          cache: "no-store",
        });
        if (!active) return;
        if (res.status === 401) {
          setUnauthorized(true);
          setData(null);
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as CollectionPayload;
        if (active) {
          setUnauthorized(false);
          setError(null);
          setData(json);
        }
      })
      .catch(() => {
        if (active) {
          setError("Gagal memuat daftar koleksi paspor. Coba muat ulang.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingDelete && !dialog.open) {
      dialog.showModal();
    } else if (!pendingDelete && dialog.open) {
      dialog.close();
    }
  }, [pendingDelete]);

  async function handleToggleVisibility(trip: TripSummary) {
    const nextVisibility: TripVisibility =
      trip.visibility === "public" ? "unlisted" : "public";
    setBusyId(trip.publicId);
    setError(null);
    try {
      const res = await fetch(`/api/trips/${trip.publicId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Gagal mengubah privasi.");
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              trips: prev.trips.map((item) =>
                item.publicId === trip.publicId
                  ? { ...item, visibility: nextVisibility }
                  : item
              ),
            }
          : prev
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengubah privasi paspor."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setBusyId(target.publicId);
    setError(null);
    try {
      const res = await fetch(`/api/trips/${target.publicId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Gagal menghapus paspor.");
      }
      setPendingDelete(null);
      await loadCollection();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus paspor.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 mx-auto w-full max-w-[1100px] px-4 sm:px-6 py-8 space-y-8"
    >
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <p className="telemetry-label text-[var(--signal-cyan)]">
            BUKU KOLEKSI PRIBADI
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-[var(--text-primary)]">
            Koleksi Paspor Digital
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Kelola seluruh perjalanan pesanmu, atur visibilitas publik atau
            unlisted, dan buka kembali buku stempel kapan saja.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg font-display font-bold text-sm bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8] transition-colors shrink-0"
        >
          Berangkatkan Paket Baru
        </Link>
      </header>

      {/* Loading state (R-27) */}
      {loading && (
        <div
          aria-live="polite"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-trench)] p-8 text-center font-mono text-sm text-[var(--text-secondary)]"
        >
          Memuat riwayat paspor dari akunmu...
        </div>
      )}

      {/* Unauthenticated gate state */}
      {!loading && unauthorized && (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-trench)] p-6 sm:p-8 max-w-xl space-y-4">
          <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
            Masuk untuk Menyimpan Buku Koleksi
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Pengguna anonim tetap bisa mengirim paket dan mengunduh PNG paspor,
            tetapi riwayat koleksi lintas perangkat, pengaturan privasi, dan
            kuota 20 paket/jam tersedia setelah masuk akun.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-lg font-display font-bold text-sm bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8] transition-colors"
            >
              Masuk Akun
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--signal-cyan)] transition-colors"
            >
              Kembali ke Peta
            </Link>
          </div>
        </section>
      )}

      {/* Error state (R-27) */}
      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--signal-coral)]/70 bg-[var(--signal-coral)]/12 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-[var(--text-primary)]">{error}</p>
          <button
            type="button"
            onClick={() => void loadCollection()}
            className="min-h-[44px] px-4 rounded-lg border border-[var(--signal-coral)] text-sm font-medium text-[var(--text-primary)]"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {/* Authenticated data view */}
      {!loading && !unauthorized && data && (
        <>
          {/* Real cumulative mileage summary */}
          <section
            aria-label="Ringkasan perjalanan akun"
            className="grid grid-cols-1 sm:grid-cols-3 gap-4"
          >
            <div className="rounded-xl bg-[var(--bg-trench)] border border-[var(--border-subtle)] p-4">
              <p className="telemetry-label text-[var(--text-secondary)]">
                TOTAL PASPOR
              </p>
              <p className="font-mono font-bold text-2xl text-[var(--text-primary)] mt-1">
                {data.stats.totalTrips}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-trench)] border border-[var(--border-subtle)] p-4">
              <p className="telemetry-label text-[var(--text-secondary)]">
                AKUMULASI JARAK KABEL
              </p>
              <p className="font-mono font-bold text-2xl text-[var(--signal-cyan)] mt-1">
                {data.stats.totalKm.toLocaleString("id-ID")} km
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-trench)] border border-[var(--border-subtle)] p-4">
              <p className="telemetry-label text-[var(--text-secondary)]">
                NEGARA DISINGGAHI
              </p>
              <p className="font-mono font-bold text-2xl text-[var(--signal-emerald)] mt-1">
                {data.stats.countriesVisited} / 6
              </p>
            </div>
          </section>

          {/* Honest empty state (R-27) */}
          {data.trips.length === 0 ? (
            <section className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-trench)] p-8 text-center space-y-4">
              <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
                Buku Koleksimu Masih Kosong
              </h2>
              <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                Kamu belum memberangkatkan paket dari akun ini. Kirim pesan
                pertamamu lewat peta kabel laut agar paspor otomatis tersimpan di
                sini.
              </p>
              <Link
                href="/"
                className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-lg font-display font-bold text-sm bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8] transition-colors"
              >
                Kirim Paket Pertamamu
              </Link>
            </section>
          ) : (
            <section
              aria-label="Daftar paspor tersimpan"
              className="space-y-3"
            >
              {data.trips.map((trip) => {
                const isBusy = busyId === trip.publicId;
                return (
                  <article
                    key={trip.publicId}
                    className="rounded-xl bg-[var(--bg-trench)] border border-[var(--border-subtle)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        <span className="font-bold text-[var(--signal-cyan)]">
                          #{trip.publicId.toUpperCase()}
                        </span>
                        <span className="text-[var(--text-secondary)]">·</span>
                        <span className="text-[var(--text-primary)]">
                          {trip.plannedRoute.join(" -> ")}
                        </span>
                        <span className="px-2 py-0.5 rounded border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                          {trip.visibility === "public" ? "Publik" : "Unlisted"}
                        </span>
                      </div>

                      <p className="text-sm text-[var(--text-primary)] break-words">
                        &ldquo;{trip.messageText}&rdquo;
                      </p>

                      <p className="font-mono text-xs text-[var(--text-secondary)]">
                        {trip.totalDistanceKm.toLocaleString("id-ID")} km ·{" "}
                        {trip.totalLatencyMs} ms · {trip.stampCount} stempel
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        href={`/passport/${trip.publicId}`}
                        className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg font-display font-bold text-sm bg-[var(--paper-cream)] text-[var(--ink-navy)] hover:bg-white transition-colors"
                      >
                        Buka Paspor
                      </Link>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleVisibility(trip)}
                        className="min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--signal-cyan)] disabled:opacity-50 transition-colors"
                      >
                        {trip.visibility === "public"
                          ? "Ubah ke Unlisted"
                          : "Ubah ke Publik"}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setPendingDelete(trip)}
                        className="min-h-[44px] px-3.5 rounded-lg border border-[var(--signal-coral)]/50 text-xs font-mono text-[var(--signal-coral)] hover:bg-[var(--signal-coral)]/15 disabled:opacity-50 transition-colors"
                      >
                        Hapus
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}

      {/* Native <dialog> delete confirmation modal (Escape-closable, R-26 & R-32) */}
      <dialog
        ref={dialogRef}
        onCancel={() => setPendingDelete(null)}
        className="m-auto rounded-xl bg-[var(--bg-trench)] text-[var(--text-primary)] border border-[var(--border-subtle)] p-6 max-w-md w-[calc(100%-2rem)] backdrop:bg-black/75"
      >
        {pendingDelete && (
          <div className="space-y-4">
            <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
              Hapus Paspor #{pendingDelete.publicId.toUpperCase()}?
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Seluruh stempel perjalanan pada paspor ini akan dihapus permanen
              dan tautan publiknya tidak lagi bisa dibuka.
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="min-h-[44px] px-4 rounded-lg border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--signal-cyan)]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyId === pendingDelete.publicId}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[44px] px-4 rounded-lg bg-[var(--signal-coral)] text-white font-semibold text-sm hover:opacity-90 disabled:opacity-50"
              >
                {busyId === pendingDelete.publicId
                  ? "Menghapus..."
                  : "Ya, Hapus Paspor"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </main>
  );
}
