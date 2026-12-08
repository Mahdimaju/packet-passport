import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { PassportBooklet } from "@/components/passport/PassportBooklet";
import { getStampsForTrip, getTripByPublicId } from "@/lib/store";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ publicId: string }>;
}): Promise<Metadata> {
  const { publicId } = await params;
  const trip = getTripByPublicId(publicId);
  if (!trip) {
    return {
      title: "Paspor Tidak Ditemukan",
    };
  }
  return {
    title: `Paspor #${trip.publicId.toUpperCase()} (${trip.plannedRoute.join(" -> ")})`,
    description: `Pesan dari ${trip.senderLabel} menempuh ${trip.totalDistanceKm.toLocaleString("id-ID")} km dalam ${trip.totalLatencyMs} ms melewati kabel bawah laut.`,
  };
}

async function PassportContent({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  const trip = getTripByPublicId(publicId);

  if (!trip) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 mx-auto w-full max-w-xl px-4 py-16 text-center space-y-5"
      >
        <p className="telemetry-label text-[var(--signal-coral)]">
          404 · PASPOR TIDAK DITEMUKAN
        </p>
        <h1 className="font-display font-bold text-3xl text-[var(--text-primary)]">
          Nomor Paspor Tidak Terdaftar
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Paspor dengan kode{" "}
          <span className="font-mono text-[var(--text-primary)]">
            {publicId}
          </span>{" "}
          belum pernah diterbitkan atau sudah dihapus oleh pemiliknya.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-lg font-display font-bold text-sm bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8] transition-colors"
          >
            Buat Perjalanan Paket Baru
          </Link>
        </div>
      </main>
    );
  }

  const stamps = getStampsForTrip(trip.id);
  const hmacAllValid =
    stamps.length > 0 && stamps.every((s) => s.verified === true);

  return (
    <PassportBooklet
      initialTrip={trip}
      initialStamps={stamps}
      initialHmacAllValid={hmacAllValid}
    />
  );
}

export default function PassportPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-abyss)]">
      <Navbar />
      <Suspense
        fallback={
          <main
            id="main-content"
            className="flex-1 mx-auto w-full max-w-[1120px] px-4 sm:px-6 py-10"
          >
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-trench)] p-8 text-center font-mono text-sm text-[var(--text-secondary)]">
              Memuat buku paspor dan memverifikasi stempel HMAC-SHA256...
            </div>
          </main>
        }
      >
        <PassportContent params={params} />
      </Suspense>
    </div>
  );
}
