import {
  deterministicStampRotation,
  getSeedNode,
  getStampRegionStyle,
} from "@/lib/geo";
import type { TripStamp } from "@/lib/types";

interface PassportStampProps {
  stamp: TripStamp;
  publicId: string;
}

function formatStampClock(localTimeIso: string): { dateStr: string; timeStr: string } {
  // Expected format: YYYY-MM-DDTHH:mm:ss
  const match = localTimeIso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) {
    return { dateStr: localTimeIso.slice(0, 10), timeStr: "" };
  }
  const months = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MEI",
    "JUN",
    "JUL",
    "AGU",
    "SEP",
    "OKT",
    "NOV",
    "DES",
  ];
  const monthIdx = Math.max(0, Math.min(11, Number(match[2]) - 1));
  return {
    dateStr: `${match[3]} ${months[monthIdx]} ${match[1]}`,
    timeStr: `${match[4]}:${match[5]}`,
  };
}

export function PassportStamp({ stamp, publicId }: PassportStampProps) {
  const node = getSeedNode(stamp.nodeCode);
  const style = getStampRegionStyle(stamp.nodeCode);
  const rotation = deterministicStampRotation(publicId, stamp.hopIndex);
  const { dateStr, timeStr } = formatStampClock(stamp.localTimeIso);
  const shortHmac = stamp.hmacSignature.slice(0, 8).toUpperCase();
  const tempLabel =
    stamp.localTempC !== null ? `${Math.round(stamp.localTempC)}°C` : "--°C";

  return (
    <figure
      style={
        {
          "--stamp-rot": `${rotation}deg`,
          transform: `rotate(${rotation}deg)`,
          color: style.inkHex,
        } as React.CSSProperties
      }
      className="animate-stamp-impact relative flex flex-col items-center justify-center p-1 select-none mix-blend-multiply opacity-[0.9]"
    >
      <svg
        viewBox="0 0 210 154"
        width="210"
        height="154"
        className="w-full max-w-[208px] h-auto"
        role="img"
        aria-label={`Cap imigrasi ${node.city} (${stamp.nodeCode}), latensi ${stamp.hopLatencyMs} ms, suhu ${tempLabel}, HMAC ${shortHmac}`}
      >
        {/* Frame silhouette unique to region per design.md §5.2 */}
        {style.shape === "seal" && (
          <g fill="none" stroke={style.inkHex}>
            <circle
              cx="105"
              cy="77"
              r="70"
              strokeWidth="2.5"
              strokeDasharray="4 2.5"
            />
            <circle cx="105" cy="77" r="63" strokeWidth="1.5" />
            <circle
              cx="105"
              cy="77"
              r="58"
              strokeWidth="0.8"
              strokeOpacity="0.6"
            />
          </g>
        )}

        {style.shape === "schengen" && (
          <g fill="none" stroke={style.inkHex}>
            <rect
              x="8"
              y="14"
              width="194"
              height="126"
              rx="14"
              strokeWidth="2.6"
            />
            <rect
              x="14"
              y="20"
              width="182"
              height="114"
              rx="10"
              strokeWidth="1.2"
              strokeDasharray="6 2"
            />
          </g>
        )}

        {style.shape === "octagon" && (
          <g fill="none" stroke={style.inkHex}>
            <polygon
              points="34,14 176,14 202,40 202,114 176,140 34,140 8,114 8,40"
              strokeWidth="2.5"
            />
            <polygon
              points="38,20 172,20 195,43 195,111 172,134 38,134 15,111 15,43"
              strokeWidth="1.1"
            />
          </g>
        )}

        {style.shape === "oval" && (
          <g fill="none" stroke={style.inkHex}>
            <ellipse cx="105" cy="77" rx="96" ry="64" strokeWidth="2.5" />
            <ellipse
              cx="105"
              cy="77"
              rx="89"
              ry="57"
              strokeWidth="1.1"
              strokeDasharray="5 2.5"
            />
            <path
              d="M55 120 Q67 113 79 120 T103 120 T127 120 T155 120"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Top hop & region micro-label */}
        <text
          x="105"
          y="40"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize="9"
          fontWeight="700"
          letterSpacing="1.2"
        >
          HOP #{stamp.hopIndex} · {style.regionLabel}
        </text>

        {/* Primary IATA code + country */}
        <text
          x="105"
          y="74"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-display), sans-serif"
          fontSize="30"
          fontWeight="700"
          letterSpacing="2"
        >
          {stamp.nodeCode}
        </text>

        <text
          x="105"
          y="91"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize="9.5"
          fontWeight="600"
        >
          {node.city.toUpperCase()} ({node.countryCode})
        </text>

        {/* Date, local time, weather & latency */}
        <text
          x="105"
          y="107"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize="9"
        >
          {dateStr} · {timeStr}
        </text>

        <text
          x="105"
          y="121"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize="9.5"
          fontWeight="700"
        >
          {tempLabel} · {stamp.hopLatencyMs} ms
        </text>

        {/* HMAC-SHA256 verification digest */}
        <text
          x="105"
          y="134"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize="8"
          letterSpacing="0.8"
        >
          HMAC {shortHmac}
        </text>
      </svg>
    </figure>
  );
}
