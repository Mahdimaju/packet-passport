import { ImageResponse } from "next/og";
import { getStampsForTrip, getTripByPublicId } from "@/lib/store";

export const alt = "Packet Passport Digital Submarine Cable Voyage Card";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  const trip = getTripByPublicId(publicId);
  const stamps = trip ? getStampsForTrip(trip.id) : [];

  const routeStr = trip
    ? trip.plannedRoute.join("  ->  ")
    : "SIN  ->  FRA  ->  GRU";
  const senderStr = trip ? trip.senderLabel : "Packet Passport";
  const messagePreview = trip
    ? trip.messageText.slice(0, 120)
    : "Biro Wisata Kabel Bawah Laut";
  const distanceStr = trip
    ? `${trip.totalDistanceKm.toLocaleString("id-ID")} km`
    : "Global Fiber";
  const latencyStr = trip ? `${trip.totalLatencyMs} ms` : "HMAC Verified";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#050914",
          padding: "40px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#F6F1E7",
            borderRadius: "24px",
            border: "6px solid #0F2942",
            overflow: "hidden",
          }}
        >
          {/* Top Navy Header */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              backgroundColor: "#0F2942",
              padding: "24px 36px",
              borderBottom: "4px solid #D4AF37",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <span
                style={{
                  color: "#D4AF37",
                  fontSize: "28px",
                  fontWeight: 700,
                  letterSpacing: "1px",
                }}
              >
                PACKET PASSPORT
              </span>
              <span style={{ color: "#F6F1E7", fontSize: "20px" }}>
                {`#${publicId.toUpperCase()}`}
              </span>
            </div>
            <span style={{ color: "#22D3EE", fontSize: "18px", fontWeight: 700 }}>
              BIRO WISATA KABEL BAWAH LAUT
            </span>
          </div>

          {/* Body */}
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "36px",
              color: "#1E293B",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", fontSize: "22px", color: "#0F2942", fontWeight: 700 }}>
                {`RUTE: ${routeStr}`}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "34px",
                  fontWeight: 700,
                  color: "#0F2942",
                  lineHeight: 1.3,
                }}
              >
                {`"${messagePreview}"`}
              </div>
              <div style={{ display: "flex", fontSize: "20px", color: "#334155" }}>
                {`Pengirim: ${senderStr}`}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTop: "2px dashed #94A3B8",
                paddingTop: "24px",
              }}
            >
              <div style={{ display: "flex", gap: "36px", fontSize: "22px", fontWeight: 700, color: "#0F2942" }}>
                <span>{`Jarak: ${distanceStr}`}</span>
                <span>{`Waktu: ${latencyStr}`}</span>
                <span>{`Stempel: ${stamps.length}`}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "8px 18px",
                  borderRadius: "8px",
                  border: "2px solid #0F766E",
                  color: "#0F766E",
                  fontSize: "18px",
                  fontWeight: 700,
                }}
              >
                HMAC-SHA256
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
