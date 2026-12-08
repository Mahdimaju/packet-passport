import {
  SEED_RELAY_NODES,
  getSeedNode,
  interpolateGreatCircleSegments,
} from "@/lib/geo";
import type { NodeCode } from "@/lib/types";

interface MiniRouteMapProps {
  route: NodeCode[];
  visitedCodes: NodeCode[];
}

function projectPoint([lon, lat]: [number, number]): [number, number] {
  const x = ((lon + 180) / 360) * 440;
  const y = ((82 - lat) / 148) * 185;
  return [x, Math.max(10, Math.min(175, y))];
}

export function MiniRouteMap({ route, visitedCodes }: MiniRouteMapProps) {
  const segments: [number, number][][] = [];
  for (let i = 1; i < route.length; i += 1) {
    const a = getSeedNode(route[i - 1]);
    const b = getSeedNode(route[i]);
    segments.push(
      ...interpolateGreatCircleSegments(
        [a.longitude, a.latitude],
        [b.longitude, b.latitude],
        28
      )
    );
  }

  return (
    <div className="rounded-lg overflow-hidden border border-[#1E293B]/25 bg-[#050914]">
      <svg
        viewBox="0 0 440 185"
        width="440"
        height="185"
        className="w-full h-auto block"
        role="img"
        aria-label={`Peta mini rute kabel bawah laut ${route.join(" ke ")}`}
      >
        <rect width="440" height="185" fill="#050914" />

        {/* Subtle maritime coordinate grid */}
        {[46, 92, 138].map((y) => (
          <line
            key={`lat-${y}`}
            x1="0"
            y1={y}
            x2="440"
            y2={y}
            stroke="#94A3B8"
            strokeOpacity="0.12"
            strokeWidth="0.7"
          />
        ))}
        {[88, 176, 264, 352].map((x) => (
          <line
            key={`lon-${x}`}
            x1={x}
            y1="0"
            x2={x}
            y2="185"
            stroke="#94A3B8"
            strokeOpacity="0.12"
            strokeWidth="0.7"
          />
        ))}

        {/* Stylized dark landmass silhouettes for geographic orientation */}
        <g fill="#0B1221" stroke="#1E293B" strokeWidth="0.8">
          <path d="M55,30 L125,26 L138,56 L112,84 L86,78 L62,55 Z" />
          <path d="M126,95 L162,102 L156,158 L138,165 L124,132 Z" />
          <path d="M196,26 L262,22 L274,56 L242,68 L204,58 Z" />
          <path d="M206,66 L262,68 L266,132 L238,150 L216,120 Z" />
          <path d="M266,24 L388,28 L398,74 L352,92 L310,88 L272,64 Z" />
          <path d="M352,118 L406,118 L412,152 L374,158 L354,140 Z" />
        </g>

        {/* Active great-circle submarine route */}
        {segments.map((seg, idx) => (
          <polyline
            key={`seg-${idx}`}
            points={seg.map((pt) => projectPoint(pt).join(",")).join(" ")}
            fill="none"
            stroke="#22D3EE"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Node points */}
        {SEED_RELAY_NODES.map((node) => {
          const [cx, cy] = projectPoint([node.longitude, node.latitude]);
          const inRoute = route.includes(node.code);
          const visited = visitedCodes.includes(node.code);
          return (
            <g key={node.code}>
              <circle
                cx={cx}
                cy={cy}
                r={inRoute ? 4.2 : 2.3}
                fill={visited ? "#10B981" : inRoute ? "#22D3EE" : "#475569"}
                stroke="#050914"
                strokeWidth="1"
              />
              {inRoute && (
                <text
                  x={cx}
                  y={cy - 7}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontFamily="var(--font-mono), monospace"
                  fontSize="9"
                  fontWeight="700"
                >
                  {node.code}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
