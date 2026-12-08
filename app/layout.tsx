import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Packet Passport | Biro Wisata Kabel Bawah Laut",
    template: "%s | Packet Passport",
  },
  description:
    "Kirim pesan lintas benua melewati rute kabel serat optik bawah laut, pantau perjalanan secara real-time, dan terbitkan Paspor Digital berstempel kriptografi HMAC.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#050914",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full bg-[var(--bg-abyss)] text-[var(--text-primary)] font-sans flex flex-col">
        <a href="#main-content" className="skip-link">
          Langsung ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
