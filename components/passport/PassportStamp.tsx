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
              r="74"
              strokeWidth="2.4"
              strokeDasharray="4 2.5"
            />
            <circle cx="105" cy="77" r="68" strokeWidth="1.5" />
            <circle
              cx="105"
              cy="77"
              r="63"
              strokeWidth="0.8"
              strokeOpacity="0.6"
            />
          </g>
        )}

        {style.shape === "schengen" && (
          <g fill="none" stroke={style.inkHex}>
            <rect
              x="8"
              y="10"
              width="194"
              height="134"
              rx="14"
              strokeWidth="2.6"
            />
            <rect
              x="14"
              y="16"
              width="182"
              height="122"
              rx="10"
              strokeWidth="1.2"
              strokeDasharray="6 2"
            />
          </g>
        )}

        {style.shape === "octagon" && (
          <g fill="none" stroke={style.inkHex}>
            <polygon
              points="34,10 176,10 202,36 202,118 176,144 34,144 8,118 8,36"
              strokeWidth="2.5"
            />
            <polygon
              points="38,16 172,16 195,39 195,115 172,138 38,138 15,115 15,39"
              strokeWidth="1.1"
            />
          </g>
        )}

        {style.shape === "oval" && (
          <g fill="none" stroke={style.inkHex}>
            <ellipse cx="105" cy="77" rx="97" ry="68" strokeWidth="2.5" />
            <ellipse
              cx="105"
              cy="77"
              rx="90"
              ry="61"
              strokeWidth="1.1"
              strokeDasharray="5 2.5"
            />
            <path
              d="M64 127 Q74 122 84 127 T104 127 T124 127 T146 127"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Top hop & region micro-label */}
        <text
          x="105"
          y={style.shape === "seal" ? "47" : "36"}
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize={style.shape === "seal" ? "6.6" : "8.5"}
          fontWeight="700"
          letterSpacing={style.shape === "seal" ? "0.4" : "0.8"}
        >
          HOP #{stamp.hopIndex} · {style.regionLabel}
        </text>

        {/* Primary IATA code + country */}
        <text
          x="105"
          y="73"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-display), sans-serif"
          fontSize="28"
          fontWeight="700"
          letterSpacing="2"
        >
          {stamp.nodeCode}
        </text>

        <text
          x="105"
          y="88"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize="9"
          fontWeight="600"
        >
          {node.city.toUpperCase()} ({node.countryCode})
        </text>

        {/* Date, local time, weather & latency */}
        <text
          x="105"
          y="102"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize="8.5"
        >
          {dateStr} · {timeStr}
        </text>

        <text
          x="105"
          y="115"
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize="9"
          fontWeight="700"
        >
          {tempLabel} · {stamp.hopLatencyMs} ms
        </text>

        {/* HMAC-SHA256 verification digest */}
        <text
          x="105"
          y={style.shape === "oval" ? "124" : "127"}
          textAnchor="middle"
          fill={style.inkHex}
          fontFamily="var(--font-mono), monospace"
          fontSize="7.5"
          letterSpacing="0.6"
        >
          HMAC {shortHmac}
        </text>
      </svg>
    </figure>
  );
}
