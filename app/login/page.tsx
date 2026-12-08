import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Masuk Akun",
  description:
    "Masuk ke Packet Passport untuk menyimpan koleksi paspor digital, mengatur privasi, dan menggunakan kuota 20 paket per jam.",
};

export default function LoginPage() {
  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-abyss)]">
      <Navbar />
      <LoginForm />
    </div>
  );
}
