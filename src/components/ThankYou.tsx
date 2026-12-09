"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import ThanksPlayer from "@/components/ThanksPlayer";

/** Shared with DownloadGate: the thank-you tab reports here when the file is saved. */
export const DOWNLOAD_CHANNEL = "gate-download";

export type DownloadMessage = { slug: string; ok: boolean };

type ThankYouProps = {
  slug: string;
  title: string;
  artistName: string;
  artwork: string;
  /** The latest gated song, played quietly under the thank-you. */
  newestSong?: { title: string; embedUrl: string };
};

type Phase =
  | { kind: "preparing" }
  | { kind: "downloading"; progress: number } // -1 when the size isn't known
  | { kind: "done" }
  | { kind: "error"; message: string };

const announce = (message: DownloadMessage) => {
  try {
    const channel = new BroadcastChannel(DOWNLOAD_CHANNEL);
    channel.postMessage(message);
    channel.close();
  } catch {
    /* older browsers: the gate falls back on its own */
  }
};

/**
 * A clean thank-you that also does the download: enrols the fan, fetches the
 * file with progress, saves it, and tells the gate tab it's done.
 */
export default function ThankYou({ slug, title, artistName, artwork, newestSong }: ThankYouProps) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>({ kind: "done" });
  const started = useRef(false);

  const download = useCallback(async () => {
    setPhase({ kind: "preparing" });
    try {
      // Downloading enrols the fan in likes + reposts of future releases
      // (disclosed in the Terms). Never block the download on it.
      await fetch("/api/soundcloud/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track: slug })
      }).catch(() => undefined);

      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track: slug }),
        cache: "no-store"
      });
      const data = (await res.json().catch(() => null)) as
        | { url?: string; title?: string; error?: string }
        | null;
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || "Download failed. Please try again.");
      }

      const file = await fetch(data.url, { cache: "no-store" });
      if (!file.ok || !file.body) {
        throw new Error((await file.text().catch(() => "")) || "Download failed. Please try again.");
      }
      const total = Number(file.headers.get("content-length")) || 0;
      setPhase({ kind: "downloading", progress: total ? 0 : -1 });
      const reader = file.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (total) {
          setPhase({ kind: "downloading", progress: Math.min(99, Math.floor((received / total) * 100)) });
        }
      }

      const disposition = file.headers.get("content-disposition") || "";
      const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const plain = disposition.match(/filename="([^"]+)"/i)?.[1];
      const name = (encoded && decodeURIComponent(encoded)) || plain || `${data.title || title}.wav`;
      const href = URL.createObjectURL(
        new Blob(chunks as BlobPart[], { type: file.headers.get("content-type") || "application/octet-stream" })
      );
      const link = document.createElement("a");
      link.href = href;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60_000);

      setPhase({ kind: "done" });
      announce({ slug, ok: true });
    } catch (error) {
      const message =
        error instanceof Error && error.message ? error.message : "Connection lost. Try again.";
      setPhase({ kind: "error", message });
      announce({ slug, ok: false });
    }
  }, [slug, title]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("dl") !== "1") return;
    // Drop the flag so a refresh doesn't download the file a second time.
    params.delete("dl");
    const query = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (query ? `?${query}` : ""));
    void download();
  }, [download]);

  const busy = phase.kind === "preparing" || phase.kind === "downloading";
  const progress = phase.kind === "downloading" ? phase.progress : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 260, damping: 26 }}
      className="w-full max-w-sm py-12 text-center"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={artwork}
        alt=""
        className="mx-auto h-28 w-28 rounded-2xl object-cover shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
      />

      <h1 className="mt-8 text-3xl font-semibold tracking-tight text-white">
        {phase.kind === "error" ? "Almost there" : "Thank you"}
      </h1>
      <p className="mt-2 text-sm text-white/60">{title}</p>
      <p className="mt-0.5 text-xs text-white/35">{artistName}</p>

      <div className="mt-8 min-h-[52px]" role="status" aria-live="polite">
        {busy && (
          <div className="mx-auto max-w-[240px]">
            <div className="h-1 overflow-hidden rounded-full bg-white/10">
              {progress !== null && progress >= 0 ? (
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-200 ease-out"
                  style={{ width: `${progress}%` }}
                />
              ) : (
                <div className="h-full w-1/3 animate-pulse rounded-full bg-white/70" />
              )}
            </div>
            <p className="mt-3 text-xs text-white/45">
              {progress === null
                ? "Getting your file…"
                : progress >= 0
                  ? `Downloading… ${progress}%`
                  : "Downloading…"}
            </p>
          </div>
        )}

        {phase.kind === "done" && (
          <p className="text-sm text-white/60">Saved to your downloads.</p>
        )}

        {phase.kind === "error" && (
          <div className="space-y-4">
            <p className="text-sm text-white/60">{phase.message}</p>
            <button
              onClick={() => void download()}
              className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-black transition hover:bg-white/90"
            >
              Try again
            </button>
          </div>
        )}
      </div>

      {phase.kind === "done" && (
        <button
          onClick={() => void download()}
          className="mt-6 text-xs text-white/30 transition hover:text-white/70"
        >
          Download again
        </button>
      )}

      {newestSong && (
        <div className="mt-10">
          <ThanksPlayer embedUrl={newestSong.embedUrl} title={newestSong.title} />
        </div>
      )}
    </motion.div>
  );
}
