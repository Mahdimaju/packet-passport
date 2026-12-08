"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { LightOdometer } from "@/components/passport/LightOdometer";
import { MiniRouteMap } from "@/components/passport/MiniRouteMap";
import { PassportStamp } from "@/components/passport/PassportStamp";
import { getSeedNode } from "@/lib/geo";
import type { Trip, TripStamp } from "@/lib/types";

interface PassportBookletProps {
  initialTrip: Trip;
  initialStamps: TripStamp[];
  initialHmacAllValid: boolean;
}

export function PassportBooklet({
  initialTrip,
  initialStamps,
  initialHmacAllValid,
}: PassportBookletProps) {
  const [trip, setTrip] = useState<Trip>(initialTrip);
  const [stamps, setStamps] = useState<TripStamp[]>(initialStamps);
  const [hmacAllValid, setHmacAllValid] = useState(initialHmacAllValid);
  const [showCover, setShowCover] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const captureRef = useRef<HTMLDivElement | null>(null);

  // Keep syncing live if visitor opens the passport page while trip is still in_transit
  useEffect(() => {
    if (trip.status !== "in_transit") return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/trips/${trip.publicId}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          trip: Trip;
          stamps: TripStamp[];
          hmacAllValid: boolean;
        };
        setTrip(data.trip);
        setStamps(data.stamps);
        setHmacAllValid(data.hmacAllValid);
      } catch {
        // Retry on next tick
      }
    }, 1200);
    return () => clearInterval(interval);
  }, [trip.publicId, trip.status]);

  const cablesTraversed = Array.from(
    new Set(
      stamps
        .map((s) => s.cableName)
        .filter((name): name is string => Boolean(name))
    )
  );

  const avgRenewablePct =
    stamps.length > 0
      ? Math.round(
          stamps.reduce(
            (sum, s) => sum + getSeedNode(s.nodeCode).renewableEnergyPct,
            0
          ) / stamps.length
        )
      : null;

  async function handleDownloadPng() {
    if (!captureRef.current) return;
    setExporting(true);
    setExportError(null);
    const wasCover = showCover;
    if (wasCover) {
      setShowCover(false);
      await new Promise((r) => setTimeout(r, 80));
    }

    try {
      const dataUrl = await toPng(captureRef.current, {
        pixelRatio: 2,
        backgroundColor: "#F6F1E7",
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `packet-passport-${trip.publicId}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setExportError(
        "Gagal mengekspor gambar PNG di peramban ini. Coba ulangi sesaat lagi."
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setExportError("Gagal menyalin tautan otomatis. Salin dari bilah alamat.");
    }
  }

  const dispatchedDate = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(trip.dispatchedAt));

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 mx-auto w-full max-w-[1120px] px-4 sm:px-6 py-6 sm:py-8 space-y-6"
    >
      {/* Top action bar per design.md §4.2 */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-trench)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--signal-cyan)] transition-colors"
          >
            Kirim Paket Baru
          </Link>

          <span
            className={[
              "inline-flex items-center min-h-[44px] px-3.5 rounded-lg border font-mono text-xs font-semibold",
              hmacAllValid
                ? "bg-[var(--signal-emerald)]/12 border-[var(--signal-emerald)]/60 text-[var(--signal-emerald)]"
                : trip.status === "in_transit"
                  ? "bg-[var(--signal-amber)]/12 border-[var(--signal-amber)]/60 text-[var(--signal-amber)]"
                  : "bg-[var(--signal-coral)]/12 border-[var(--signal-coral)]/60 text-[var(--signal-coral)]",
            ].join(" ")}
          >
            {hmacAllValid
              ? "Verifikasi HMAC: VALID"
              : trip.status === "in_transit"
                ? "Verifikasi HMAC: MENUNGGU STEMPEL"
                : "Verifikasi HMAC: PARSIAL"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCover((prev) => !prev)}
            className="min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-trench)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--paper-gold)] transition-colors"
          >
            {showCover ? "Buka Isi Paspor" : "Lihat Sampul"}
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={exporting}
            className="min-h-[44px] px-4 rounded-lg font-display font-bold text-sm bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8] disabled:opacity-50 transition-colors"
          >
            {exporting ? "Menyiapkan PNG..." : "Unduh PNG"}
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-trench)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--signal-cyan)] transition-colors"
          >
            {copied ? "Tautan Tersalin" : "Salin Tautan"}
          </button>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--signal-coral)]/70 bg-[var(--signal-coral)]/12 px-4 py-3 text-sm text-[var(--text-primary)]"
        >
          {exportError}
        </div>
      )}

      {/* Closed Deep Maritime Navy Cover view (optional toggle) */}
      {showCover ? (
        <section
          aria-label="Sampul Paspor Digital"
          className="mx-auto max-w-[460px] passport-cover-surface rounded-2xl border-2 border-[var(--paper-gold)]/60 p-8 sm:p-10 shadow-[0_24px_56px_rgba(0,0,0,0.6)] text-center space-y-8"
        >
          <p className="telemetry-label text-[var(--paper-gold)]">
            BIRO WISATA KABEL BAWAH LAUT
          </p>

          <div className="mx-auto w-24 h-24 rounded-full border-2 border-[var(--paper-gold)]/80 flex items-center justify-center">
            <svg
              width="52"
              height="52"
              viewBox="0 0 52 52"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="26"
                cy="26"
                r="22"
                stroke="#D4AF37"
                strokeWidth="1.75"
              />
              <ellipse
                cx="26"
                cy="26"
                rx="11"
                ry="22"
                stroke="#D4AF37"
                strokeWidth="1.2"
              />
              <line
                x1="4"
                y1="26"
                x2="48"
                y2="26"
                stroke="#D4AF37"
                strokeWidth="1.2"
              />
              <path
                d="M9 33 C18 19, 31 17, 43 22"
                stroke="#F6F1E7"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="space-y-2">
            <h1 className="font-display font-bold text-3xl tracking-tight text-[var(--paper-gold)]">
              PACKET PASSPORT
            </h1>
            <p className="font-mono text-xs text-[var(--paper-cream)]/90 tracking-widest uppercase">
              NO. SERI {trip.publicId.toUpperCase()}
            </p>
          </div>

          <div className="pt-4 border-t border-[var(--paper-gold)]/30 space-y-1">
            <p className="font-mono text-xs text-[var(--paper-cream)]/80">
              PEMEGANG: {trip.senderLabel.toUpperCase()}
            </p>
            <p className="font-mono text-xs text-[var(--paper-gold)]">
              {trip.plannedRoute.join(" · ")}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowCover(false)}
            className="w-full min-h-[44px] rounded-lg border border-[var(--paper-gold)] text-[var(--paper-gold)] font-display font-bold text-sm hover:bg-[var(--paper-gold)] hover:text-[#0F2942] transition-colors"
          >
            Buka Halaman Stempel
          </button>
        </section>
      ) : (
        /* Open Physical Booklet Spread (captured cleanly to PNG at 2x DPI) */
        <div
          ref={captureRef}
          className="passport-paper rounded-2xl border-4 border-[#0F2942] shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden"
        >
          {/* Top passport binding header strip */}
          <div className="bg-[#0F2942] text-[#F6F1E7] px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#D4AF37]">
            <div className="flex items-center gap-3">
              <span className="font-display font-bold tracking-wide text-sm sm:text-base text-[#D4AF37]">
                PACKET PASSPORT
              </span>
              <span className="font-mono text-xs text-[#F6F1E7]/90">
                #{trip.publicId.toUpperCase()}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#F6F1E7]/90">
              <span>
                {trip.relayMode === "live_relay"
                  ? "RELAY MULTI-REGION"
                  : "ESTAFET LOKAL (SIMULASI LATENSI)"}
              </span>
              <span>·</span>
              <span>{dispatchedDate}</span>
            </div>
          </div>

          {/* Two-page spread on md+, vertically stacked with dashed fold line on mobile */}
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y-2 md:divide-y-0 md:divide-x-2 divide-dashed divide-[#1E293B]/25">
            {/* LEFT PAGE: VOYAGE DATA */}
            <section
              aria-labelledby="voyage-data-heading"
              className="p-5 sm:p-7 space-y-5"
            >
              <header className="space-y-1.5 border-b border-[#1E293B]/20 pb-4">
                <p className="telemetry-label text-[#0F2942]/80 font-bold">
                  HALAMAN 01 · DATA VOYAGE
                </p>
                <h1
                  id="voyage-data-heading"
                  className="font-display font-bold text-2xl sm:text-[1.75rem] tracking-tight text-[#0F2942]"
                >
                  Paspor Paket #{trip.publicId.toUpperCase()}
                </h1>
                <p className="font-mono text-xs text-[#1E293B]">
                  Pengirim:{" "}
                  <strong className="text-[#0F2942]">{trip.senderLabel}</strong>{" "}
                  · Rute: {trip.plannedRoute.join(" -> ")}
                </p>
              </header>

              {/* Dispatched message block */}
              <blockquote className="rounded-lg border border-[#1E293B]/20 bg-[#FBF8F1] px-4 py-3.5 text-[#1E293B]">
                <p className="telemetry-label text-[11px] text-[#0F2942]/75 mb-1">
                  PESAN YANG DIBERANGKATKAN
                </p>
                <p className="text-base leading-relaxed font-medium break-words">
                  &ldquo;{trip.messageText}&rdquo;
                </p>
              </blockquote>

              {/* Frozen Mini Route Map */}
              <MiniRouteMap
                route={trip.plannedRoute}
                visitedCodes={stamps.map((s) => s.nodeCode)}
              />

              {/* Fiber Light Speed Odometer */}
              <LightOdometer
                totalDistanceKm={trip.totalDistanceKm}
                totalLatencyMs={trip.totalLatencyMs}
              />

              {/* Submarine cables & regional energy estimate */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono border-t border-[#1E293B]/20 pt-4">
                <div>
                  <dt className="text-[#1E293B]/75 uppercase">
                    Kabel Laut Utama
                  </dt>
                  <dd className="font-bold text-[#0F2942] mt-0.5">
                    {cablesTraversed.length > 0
                      ? cablesTraversed.join(", ")
                      : "Menunggu konfirmasi rute"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#1E293B]/75 uppercase">
                    Estimasi Energi Hijau Grid
                  </dt>
                  <dd className="font-bold text-[#0F2942] mt-0.5">
                    {avgRenewablePct !== null
                      ? `~${avgRenewablePct}% rata-rata region singgah`
                      : "Belum tersedia"}
                  </dd>
                </div>
              </dl>
            </section>

            {/* RIGHT PAGE: IMMIGRATION STAMPS */}
            <section
              aria-labelledby="stamps-page-heading"
              className="p-5 sm:p-7 flex flex-col justify-between gap-6"
            >
              <div className="space-y-5">
                <header className="flex items-center justify-between gap-2 border-b border-[#1E293B]/20 pb-4">
                  <div>
                    <p className="telemetry-label text-[#0F2942]/80 font-bold">
                      HALAMAN 02 · CAP IMIGRASI
                    </p>
                    <h2
                      id="stamps-page-heading"
                      className="font-display font-bold text-xl text-[#0F2942]"
                    >
                      Stempel Persinggahan ({stamps.length}/
                      {trip.plannedRoute.length})
                    </h2>
                  </div>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded border border-[#0F2942]/35 text-[#0F2942]">
                    {hmacAllValid ? "HMAC-SHA256 OK" : trip.status.toUpperCase()}
                  </span>
                </header>

                {stamps.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#1E293B]/30 p-6 text-center space-y-2">
                    <p className="font-display font-bold text-base text-[#0F2942]">
                      {trip.status === "in_transit"
                        ? "Paket sedang melintasi kabel bawah laut"
                        : "Belum ada stempel yang tercatat"}
                    </p>
                    <p className="text-sm text-[#1E293B]/80">
                      {trip.status === "in_transit"
                        ? "Halaman ini akan diperbarui otomatis begitu node pertama mengirim cap kriptografi."
                        : "Perjalanan berakhir sebelum simpul pertama berhasil merespons."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 place-items-center">
                    {stamps.map((stamp) => (
                      <PassportStamp
                        key={stamp.hopIndex}
                        stamp={stamp}
                        publicId={trip.publicId}
                      />
                    ))}
                  </div>
                )}

                {/* Cultural Souvenir Notes */}
                {trip.culturalSouvenir &&
                  stamps.some((s) => Boolean(s.souvenirNote)) && (
                    <div className="rounded-lg border border-[#1E293B]/20 bg-[#EFE8DA]/70 p-3.5 space-y-2">
                      <h3 className="telemetry-label font-bold text-[#0F2942]">
                        CATATAN OLEH-OLEH BUDAYA
                      </h3>
                      <ul className="space-y-1.5 text-xs text-[#1E293B]">
                        {stamps.map((s) =>
                          s.souvenirNote ? (
                            <li key={`note-${s.hopIndex}`} className="flex gap-2">
                              <span className="font-mono font-bold text-[#0F2942] shrink-0">
                                [{s.nodeCode}]
                              </span>
                              <span>{s.souvenirNote}</span>
                            </li>
                          ) : null
                        )}
                      </ul>
                    </div>
                  )}
              </div>

              {/* Machine-Readable Zone (MRZ) authenticity footer */}
              <footer className="pt-3 border-t border-[#1E293B]/20 font-mono text-[11px] leading-snug text-[#1E293B]/85 break-all">
                <div>
                  P&lt;PP&lt;{trip.publicId.toUpperCase()}&lt;&lt;
                  {trip.plannedRoute.join("<")}
                </div>
                <div>
                  {stamps[stamps.length - 1]?.hmacSignature
                    .slice(0, 32)
                    .toUpperCase() ?? "PENDING-VERIFICATION"}
                  &lt;&lt;
                  {String(trip.totalDistanceKm).padStart(6, "0")}KM
                </div>
              </footer>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
