import { FIBER_LIGHT_SPEED_KM_S, computeLightPhysics } from "@/lib/geo";

interface LightOdometerProps {
  totalDistanceKm: number;
  totalLatencyMs: number;
}

export function LightOdometer({
  totalDistanceKm,
  totalLatencyMs,
}: LightOdometerProps) {
  const stats = computeLightPhysics(totalDistanceKm, totalLatencyMs);
  const clampedWidth = Math.max(4, Math.min(100, stats.fiberLightPercent));

  return (
    <section
      aria-labelledby="odometer-heading"
      className="rounded-lg border border-[#1E293B]/20 bg-[#EFE8DA]/75 p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="odometer-heading"
          className="telemetry-label font-bold text-[#0F2942]"
        >
          ODOMETER CAHAYA SERAT OPTIK
        </h2>
        <span className="font-mono text-xs font-bold text-[#0F2942]">
          {stats.fiberLightPercent}% c_fiber
        </span>
      </div>

      {/* Horizontal physics comparison bar */}
      <div className="space-y-1.5">
        <div
          role="progressbar"
          aria-label="Rasio kecepatan paket terhadap batas cahaya di serat optik"
          aria-valuenow={Math.round(stats.fiberLightPercent)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-3 w-full rounded bg-[#D9CFBE] overflow-hidden border border-[#1E293B]/20"
        >
          <div
            className="h-full bg-[#0F2942] transition-[width] duration-300"
            style={{ width: `${clampedWidth}%` }}
          />
        </div>
        <div className="flex items-center justify-between font-mono text-[11px] text-[#1E293B]/80">
          <span>
            Efektif: {stats.effectiveSpeedKmPerSec.toLocaleString("id-ID")} km/dtk
          </span>
          <span>
            Batas Serat: {FIBER_LIGHT_SPEED_KM_S.toLocaleString("id-ID")} km/dtk
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 pt-1 border-t border-[#1E293B]/15 font-mono text-xs">
        <div>
          <dt className="text-[11px] text-[#1E293B]/75">Jarak</dt>
          <dd className="font-bold text-[#0F2942]">
            {stats.totalDistanceKm.toLocaleString("id-ID")} km
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#1E293B]/75">Waktu</dt>
          <dd className="font-bold text-[#0F2942]">
            {stats.totalLatencyMs} ms
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#1E293B]/75">Khatulistiwa</dt>
          <dd className="font-bold text-[#0F2942]">
            {stats.equatorMultiples.toFixed(2).replace(".", ",")}x
          </dd>
        </div>
      </dl>

      <p className="text-xs leading-relaxed text-[#1E293B]">
        {stats.summaryText}
      </p>
    </section>
  );
}
