"use client";

import { useState } from "react";
import { SEED_RELAY_NODES, estimateRouteKm } from "@/lib/geo";
import type { NodeCode, RoutePreset } from "@/lib/types";

interface TicketFormProps {
  presets: RoutePreset[];
  selectedPresetId: number | null;
  customMode: boolean;
  plannedRoute: NodeCode[];
  isSubmitting: boolean;
  isCompact: boolean;
  errorMessage: string | null;
  onSelectPreset: (preset: RoutePreset) => void;
  onEnableCustomMode: () => void;
  onToggleCustomNode: (code: NodeCode) => void;
  onResetCustomRoute: () => void;
  onToggleCompact: () => void;
  onSubmit: (payload: {
    messageText: string;
    senderLabel: string;
    culturalSouvenir: boolean;
  }) => Promise<void>;
}

export function TicketForm({
  presets,
  selectedPresetId,
  customMode,
  plannedRoute,
  isSubmitting,
  isCompact,
  errorMessage,
  onSelectPreset,
  onEnableCustomMode,
  onToggleCustomNode,
  onResetCustomRoute,
  onToggleCompact,
  onSubmit,
}: TicketFormProps) {
  const [messageText, setMessageText] = useState("");
  const [senderLabel, setSenderLabel] = useState("");
  const [culturalSouvenir, setCulturalSouvenir] = useState(true);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const estimatedKm = estimateRouteKm(plannedRoute);
  const charCount = messageText.length;

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed) {
      setFieldError("Tulis pesan singkat terlebih dahulu sebelum berangkat.");
      return;
    }
    if (trimmed.length > 280) {
      setFieldError("Pesan tidak boleh melebihi 280 karakter.");
      return;
    }
    if (plannedRoute.length < 2) {
      setFieldError("Pilih minimal 2 titik singgah pada rute perjalanan.");
      return;
    }

    setFieldError(null);
    await onSubmit({
      messageText: trimmed,
      senderLabel: senderLabel.trim(),
      culturalSouvenir,
    });
  }

  return (
    <section
      aria-labelledby="loket-heading"
      className="abyss-glass rounded-xl text-[var(--text-primary)] shadow-[0_18px_42px_rgba(0,0,0,0.45)] transition-[max-height,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
    >
      {/* Header / sheet collapse trigger */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
        <div>
          <p className="telemetry-label text-[var(--signal-cyan)]">
            LOKET KEBERANGKATAN
          </p>
          <h1
            id="loket-heading"
            className="font-display font-bold text-lg sm:text-xl tracking-tight text-[var(--text-primary)]"
          >
            Kirim Pesan Lintas Kabel Laut
          </h1>
        </div>

        <button
          type="button"
          onClick={onToggleCompact}
          aria-expanded={!isCompact}
          aria-controls="loket-form-body"
          className="shrink-0 min-h-[44px] px-3 rounded-md border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--signal-cyan)] transition-colors"
        >
          {isCompact ? "Buka Loket" : "Ciutkan"}
        </button>
      </div>

      {!isCompact && (
        <form
          id="loket-form-body"
          onSubmit={handleFormSubmit}
          noValidate
          className="p-4 space-y-4 max-h-[calc(100dvh-10rem)] md:max-h-[calc(100dvh-9.5rem)] overflow-y-auto"
        >
          {/* Message textarea */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="packet-message"
                className="text-sm font-medium text-[var(--text-primary)]"
              >
                Pesanmu
              </label>
              <span
                aria-live="polite"
                className={`font-mono text-xs ${
                  charCount > 260
                    ? "text-[var(--signal-amber)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {charCount}/280
              </span>
            </div>
            <textarea
              id="packet-message"
              name="messageText"
              rows={3}
              maxLength={280}
              required
              value={messageText}
              onChange={(e) => {
                setMessageText(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="Tulis ucapan atau pesan singkat untuk dipantulkan lewat serat optik bawah laut..."
              className="w-full rounded-lg bg-[#070D1C] border border-[var(--border-subtle)] px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/75 focus:border-[var(--signal-cyan)] transition-colors resize-none"
            />
          </div>

          {/* Optional sender label */}
          <div>
            <label
              htmlFor="sender-label"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Nama Pengirim{" "}
              <span className="text-xs font-normal text-[var(--text-secondary)]">
                (opsional)
              </span>
            </label>
            <input
              id="sender-label"
              name="senderLabel"
              type="text"
              maxLength={40}
              value={senderLabel}
              onChange={(e) => setSenderLabel(e.target.value)}
              placeholder="Nama kamu (bawaan: Anonymous)"
              className="w-full min-h-[44px] rounded-lg bg-[#070D1C] border border-[var(--border-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/75 focus:border-[var(--signal-cyan)] transition-colors"
            />
          </div>

          {/* Route selection */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[var(--text-primary)] mb-1">
              Pilih Paket Wisata
            </legend>

            {presets.map((preset) => {
              const checked = !customMode && selectedPresetId === preset.id;
              return (
                <label
                  key={preset.id}
                  className={[
                    "flex items-start gap-3 p-2.5 rounded-lg border transition-colors min-h-[44px]",
                    checked
                      ? "bg-[#10203A] border-[var(--signal-cyan)]"
                      : "bg-[#070D1C]/80 border-[var(--border-subtle)] hover:border-[var(--text-secondary)]/50",
                  ].join(" ")}
                >
                  <input
                    type="radio"
                    name="routeChoice"
                    checked={checked}
                    onChange={() => onSelectPreset(preset)}
                    className="mt-1 accent-[var(--signal-cyan)]"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-display font-medium text-sm text-[var(--text-primary)]">
                        {preset.title}
                      </span>
                      <span className="font-mono text-xs text-[var(--text-secondary)] shrink-0">
                        ~{preset.estimatedKm.toLocaleString("id-ID")} km
                      </span>
                    </span>
                    <span className="block font-mono text-xs text-[var(--signal-cyan)] mt-0.5">
                      {preset.nodeCodes.join(" -> ")}
                    </span>
                  </span>
                </label>
              );
            })}

            <label
              className={[
                "flex items-start gap-3 p-2.5 rounded-lg border transition-colors min-h-[44px]",
                customMode
                  ? "bg-[#10203A] border-[var(--signal-cyan)]"
                  : "bg-[#070D1C]/80 border-[var(--border-subtle)] hover:border-[var(--text-secondary)]/50",
              ].join(" ")}
            >
              <input
                type="radio"
                name="routeChoice"
                checked={customMode}
                onChange={onEnableCustomMode}
                className="mt-1 accent-[var(--signal-cyan)]"
              />
              <span className="flex-1 min-w-0">
                <span className="block font-display font-medium text-sm text-[var(--text-primary)]">
                  Rute Custom (2 hingga 6 simpul)
                </span>
                <span className="block text-xs text-[var(--text-secondary)] mt-0.5">
                  Klik titik kota di peta atau pilih kode di bawah.
                </span>
              </span>
            </label>

            {customMode && (
              <div className="pt-1 space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  {SEED_RELAY_NODES.map((node) => {
                    const idx = plannedRoute.indexOf(node.code);
                    const selected = idx >= 0;
                    return (
                      <button
                        key={node.code}
                        type="button"
                        onClick={() => onToggleCustomNode(node.code)}
                        aria-pressed={selected}
                        className={[
                          "min-h-[44px] px-2 rounded-md border font-mono text-xs flex items-center justify-center gap-1.5 transition-colors",
                          selected
                            ? "bg-[var(--signal-cyan)]/15 border-[var(--signal-cyan)] text-[var(--text-primary)] font-bold"
                            : "bg-[#070D1C] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                        ].join(" ")}
                      >
                        {selected && (
                          <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[var(--signal-cyan)] text-[var(--bg-abyss)] text-[10px]">
                            {idx + 1}
                          </span>
                        )}
                        <span>{node.code}</span>
                      </button>
                    );
                  })}
                </div>
                {plannedRoute.length > 0 && (
                  <button
                    type="button"
                    onClick={onResetCustomRoute}
                    className="min-h-[36px] text-xs font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4"
                  >
                    Kosongkan urutan rute
                  </button>
                )}
              </div>
            )}
          </fieldset>

          {/* Active route telemetry summary */}
          <div className="rounded-lg bg-[#070D1C] border border-[var(--border-subtle)] px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <span className="text-[var(--text-secondary)]">RUTE AKTIF</span>
              <span className="text-[var(--text-primary)]">
                {plannedRoute.length >= 2
                  ? `${estimatedKm.toLocaleString("id-ID")} km`
                  : "Pilih min. 2 simpul"}
              </span>
            </div>
            <p className="font-mono text-xs text-[var(--signal-cyan)] mt-1 break-words">
              {plannedRoute.length > 0
                ? plannedRoute.join(" -> ")
                : "Belum ada simpul dipilih"}
            </p>
          </div>

          {/* Cultural souvenir toggle */}
          <label className="flex items-center gap-3 min-h-[44px] text-sm text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={culturalSouvenir}
              onChange={(e) => setCulturalSouvenir(e.target.checked)}
              className="w-4 h-4 accent-[var(--signal-cyan)] rounded shrink-0"
            />
            <span>
              Sertakan oleh-oleh budaya (catatan cuaca &amp; jam lokal)
            </span>
          </label>

          {/* Validation or server error feedback */}
          {(fieldError || errorMessage) && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--signal-coral)]/70 bg-[var(--signal-coral)]/12 px-3 py-2.5 text-sm text-[var(--text-primary)]"
            >
              {fieldError || errorMessage}
            </div>
          )}

          {/* Specific primary CTA button (R-15) */}
          <button
            type="submit"
            disabled={isSubmitting || plannedRoute.length < 2}
            className="w-full min-h-[48px] px-4 rounded-lg font-display font-bold text-sm tracking-wide bg-[var(--signal-cyan)] text-[var(--bg-abyss)] hover:bg-[#38E1F8] active:bg-[#06B6D4] disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? "Memberangkatkan Paket..." : "Berangkatkan Paket"}
          </button>
        </form>
      )}
    </section>
  );
}
