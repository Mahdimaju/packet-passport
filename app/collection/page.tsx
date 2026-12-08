import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { CollectionView } from "@/components/collection/CollectionView";

export const metadata: Metadata = {
  title: "Koleksi Paspor Digital",
  description:
    "Lihat riwayat paspor perjalanan kabel bawah laut, akumulasi kilometer lintas benua, serta atur privasi paspor milikmu.",
};

export default function CollectionPage() {
  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-abyss)]">
      <Navbar />
      <CollectionView />
    </div>
  );
}
