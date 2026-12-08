"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface SessionUser {
  id: string;
  email: string;
  displayName: string;
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingUser, setExistingUser] = useState<SessionUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: SessionUser | null } | null) => {
        setExistingUser(data?.user ?? null);
      })
      .catch(() => {})
      .finally(() => setCheckingSession(false));
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Masukkan alamat email yang valid.");
      return;
    }
    if (trimmedName.length < 2) {
      setError("Nama tampilan minimal 2 karakter.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          displayName: trimmedName,
        }),
      });
      const data = (await res.json()) as { error?: string; user?: SessionUser };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Gagal masuk akun.");
        return;
      }
      router.push("/collection");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server autentikasi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth", { method: "DELETE" });
    setExistingUser(null);
    router.refresh();
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 mx-auto w-full max-w-lg px-4 sm:px-6 py-10 sm:py-14"
    >
      <section className="rounded-2xl bg-[var(--bg-trench)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6">
        <header className="space-y-1.5">
          <p className="telemetry-label text-[var(--signal-cyan)]">
            AKUN PELANCONG PAKET
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-[var(--text-primary)]">
            Masuk ke Buku Koleksi
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Simpan seluruh paspor kabel bawah lautmu, kelola privasi publik atau
            unlisted, dan tingkatkan batas kirim menjadi 20 paket per jam.
          </p>
        </header>

        {checkingSession ? (
          <p className="font-mono text-xs text-[var(--text-secondary)]">
            Memeriksa status sesi...
          </p>
        ) : existingUser ? (
          <div className="space-y-4 rounded-xl bg-[#070D1C] border border-[var(--border-subtle)] p-4">
            <div className="space-y-1">
              <p className="telemetry-label text-[var(--signal-emerald)]">
                SESI AKTIF
              </p>
              <p className="font-display font-bold text-lg text-[var(--text-primary)]">
                {existingUser.displayName}
              </p>
              <p className="font-mono text-xs text-[var(--text-secondary)]">
                {existingUser.email}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/collection"
                className="flex-1 inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg font-display font-bold text-sm bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8]"
              >
                Buka Koleksi Paspor
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[44px] px-4 rounded-lg border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--signal-coral)]"
              >
                Keluar Akun
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
              >
                Alamat Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="email@contoh.com"
                className="w-full min-h-[44px] rounded-lg bg-[#070D1C] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/75 focus:border-[var(--signal-cyan)]"
              />
            </div>

            <div>
              <label
                htmlFor="login-display-name"
                className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
              >
                Nama di Sampul Paspor
              </label>
              <input
                id="login-display-name"
                name="displayName"
                type="text"
                autoComplete="name"
                required
                maxLength={60}
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Nama tampilan kamu"
                className="w-full min-h-[44px] rounded-lg bg-[#070D1C] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/75 focus:border-[var(--signal-cyan)]"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-[var(--signal-coral)]/70 bg-[var(--signal-coral)]/12 px-3 py-2.5 text-sm text-[var(--text-primary)]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-4 rounded-lg font-display font-bold text-sm bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8] disabled:opacity-50 transition-colors"
            >
              {submitting ? "Memproses Sesi..." : "Masuk & Buka Koleksi"}
            </button>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-2 border-t border-[var(--border-subtle)]">
              Mode sesi lokal aktif (cookie bertanda tangan HMAC-SHA256). OAuth
              GitHub/Google &amp; Magic Link dapat diaktifkan dengan mengisi
              konfigurasi Supabase di <code className="font-mono">.env.local</code>.
            </p>
          </form>
        )}
      </section>
    </main>
  );
}
