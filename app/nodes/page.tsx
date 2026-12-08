import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { NodesBoard } from "@/components/nodes/NodesBoard";
import { listRelayNodes } from "@/lib/store";

export const metadata: Metadata = {
  title: "Status Relay Node Global",
  description:
    "Pantau ketersediaan 6 stasiun relay kabel bawah laut lintas benua beserta cuaca aktual kota data center dan estimasi energi hijau.",
};

export default function NodesPage() {
  const initialNodes = listRelayNodes();

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-abyss)]">
      <Navbar />
      <NodesBoard initialNodes={initialNodes} />
    </div>
  );
}
