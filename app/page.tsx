import { Navbar } from "@/components/Navbar";
import { VoyageWorkspace } from "@/components/trip/VoyageWorkspace";
import { listRoutePresets } from "@/lib/store";

export default function HomePage() {
  const presets = listRoutePresets();

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-abyss)]">
      <Navbar />
      <VoyageWorkspace initialPresets={presets} />
    </div>
  );
}
