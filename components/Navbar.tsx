"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
}

interface NavbarProps {
  initialOnlineCount?: number;
  initialTotalNodes?: number;
}

function NavbarInner({
  initialOnlineCount = 6,
  initialTotalNodes = 6,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [onlineCount, setOnlineCount] = useState(initialOnlineCount);
  const [totalNodes, setTotalNodes] = useState(initialTotalNodes);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: SessionUser | null } | null) => {
        if (active && data) setUser(data.user ?? null);
      })
      .catch(() => {});

    fetch("/api/nodes")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { nodes?: Array<{ isActive: boolean }> } | null) => {
        if (active && Array.isArray(data?.nodes)) {
          setTotalNodes(data.nodes.length);
          setOnlineCount(data.nodes.filter((n) => n.isActive).length);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth", { method: "DELETE" });
      setUser(null);
      setMenuOpen(false);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const navLinkClass = (href: string) => {
    const isActive = pathname === href;
    return [
      "inline-flex items-center min-h-[44px] px-3 rounded-md text-sm font-medium transition-colors",
      isActive
        ? "bg-[#132038] text-[var(--text-primary)] border border-[var(--signal-cyan)]/45"
        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 border border-transparent",
    ].join(" ");
  };

  return (
    <header className="sticky top-0 z-40 bg-[var(--bg-trench)] border-b border-[var(--border-subtle)]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <Link
          href="/"
          aria-current={pathname === "/" ? "page" : undefined}
          className="inline-flex items-center gap-2.5 min-h-[44px] pr-2 text-[var(--text-primary)] hover:text-[var(--signal-cyan)] transition-colors"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <circle
              cx="12"
              cy="12"
              r="9.5"
              stroke="#22D3EE"
              strokeWidth="1.5"
            />
            <path
              d="M4.5 14.5C7.5 9.5 11.5 8.5 19.5 10.5"
              stroke="#D4AF37"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            <circle cx="5.5" cy="13.5" r="1.75" fill="#22D3EE" />
            <circle cx="18.5" cy="10.5" r="1.75" fill="#22D3EE" />
          </svg>
          <span className="font-display font-bold tracking-tight text-base">
            PACKET PASSPORT
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-2"
        >
          <Link
            href="/nodes"
            aria-current={pathname === "/nodes" ? "page" : undefined}
            className={navLinkClass("/nodes")}
          >
            <span
              className="inline-block w-2 h-2 rounded-full mr-2 bg-[var(--signal-emerald)]"
              aria-hidden="true"
            />
            <span className="font-mono text-xs">
              Nodes: {onlineCount}/{totalNodes} Online
            </span>
          </Link>

          <Link
            href="/collection"
            aria-current={pathname === "/collection" ? "page" : undefined}
            className={navLinkClass("/collection")}
          >
            Koleksi
          </Link>

          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-[var(--border-subtle)]">
              <span className="text-xs font-mono text-[var(--text-secondary)] max-w-[140px] truncate">
                {user.displayName}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="min-h-[44px] px-3 rounded-md text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 border border-[var(--border-subtle)] transition-colors"
              >
                {signingOut ? "Keluar..." : "Keluar"}
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              aria-current={pathname === "/login" ? "page" : undefined}
              className="inline-flex items-center min-h-[44px] px-4 rounded-md text-sm font-semibold border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--signal-cyan)] hover:text-[var(--signal-cyan)] transition-colors"
            >
              Masuk
            </Link>
          )}
        </nav>

        {/* Mobile menu trigger (labeled per antislop-layoutmobile) */}
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          className="md:hidden inline-flex items-center gap-2 min-h-[44px] px-3 rounded-md border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--signal-cyan)] transition-colors"
        >
          <span>{menuOpen ? "Tutup" : "Menu"}</span>
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            aria-hidden="true"
          >
            {menuOpen ? (
              <path
                d="M4 4L14 14M14 4L4 14"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M2.5 5H15.5M2.5 9H15.5M2.5 13H15.5"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Navigasi seluler"
          className="md:hidden bg-[var(--bg-trench)] border-t border-[var(--border-subtle)] px-4 py-3 flex flex-col gap-2"
        >
          <Link
            href="/"
            onClick={() => setMenuOpen(false)}
            aria-current={pathname === "/" ? "page" : undefined}
            className={navLinkClass("/")}
          >
            Peta &amp; Loket
          </Link>
          <Link
            href="/nodes"
            onClick={() => setMenuOpen(false)}
            aria-current={pathname === "/nodes" ? "page" : undefined}
            className={navLinkClass("/nodes")}
          >
            <span
              className="inline-block w-2 h-2 rounded-full mr-2 bg-[var(--signal-emerald)]"
              aria-hidden="true"
            />
            <span>
              Status Nodes ({onlineCount}/{totalNodes} Online)
            </span>
          </Link>
          <Link
            href="/collection"
            onClick={() => setMenuOpen(false)}
            aria-current={pathname === "/collection" ? "page" : undefined}
            className={navLinkClass("/collection")}
          >
            Koleksi Paspor
          </Link>

          <div className="pt-2 mt-1 border-t border-[var(--border-subtle)]">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-mono text-[var(--text-secondary)] truncate">
                  Masuk sebagai {user.displayName}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="min-h-[44px] px-4 rounded-md text-sm font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--signal-coral)]"
                >
                  {signingOut ? "Keluar..." : "Keluar"}
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="inline-flex w-full justify-center items-center min-h-[44px] px-4 rounded-md text-sm font-semibold bg-[var(--signal-cyan)] text-[var(--bg-abyss)]"
              >
                Masuk Akun
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export function Navbar(props: NavbarProps) {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-40 h-14 bg-[var(--bg-trench)] border-b border-[var(--border-subtle)]">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 h-full flex items-center justify-between">
            <span className="font-display font-bold tracking-tight text-base text-[var(--text-primary)]">
              PACKET PASSPORT
            </span>
          </div>
        </header>
      }
    >
      <NavbarInner {...props} />
    </Suspense>
  );
}
