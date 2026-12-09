"use client";

import { useEffect, useRef } from "react";

type ThanksPlayerProps = {
  embedUrl: string;
  title: string;
};

/** Quiet enough to sit under the thank-you, loud enough to notice. 0–100. */
const START_VOLUME = 20;

type ScWidget = {
  bind: (event: string, fn: () => void) => void;
  play: () => void;
  setVolume: (n: number) => void;
};

/**
 * The newest gated song on the thank-you page, in SoundCloud's own player.
 * The embed loads with auto_play off so it can't blast at full volume before
 * the Widget API is ready; once it is, the volume drops and it starts. If the
 * browser blocks autoplay, the player's own play button is right there.
 */
export default function ThanksPlayer({ embedUrl, title }: ThanksPlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const src = embedUrl.replace("auto_play=true", "auto_play=false");

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    let cancelled = false;

    const start = () => {
      const SC = (
        window as unknown as {
          SC?: {
            Widget: ((el: HTMLIFrameElement) => ScWidget) & { Events: { READY: string } };
          };
        }
      ).SC;
      if (!SC?.Widget || cancelled) return;
      try {
        const widget = SC.Widget(iframe);
        widget.bind(SC.Widget.Events.READY, () => {
          if (cancelled) return;
          try {
            widget.setVolume(START_VOLUME);
            widget.play();
          } catch {
            /* widget torn down */
          }
        });
      } catch {
        /* iframe not ready */
      }
    };

    const existing = document.querySelector(
      'script[src="https://w.soundcloud.com/player/api.js"]'
    ) as HTMLScriptElement | null;
    const script =
      existing ||
      Object.assign(document.createElement("script"), {
        src: "https://w.soundcloud.com/player/api.js",
        async: true
      });
    if (!existing) document.body.appendChild(script);
    if ((window as unknown as { SC?: unknown }).SC) start();
    else script.addEventListener("load", start, { once: true });

    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <div className="overflow-hidden rounded-2xl bg-white/[0.04] text-left ring-1 ring-white/10">
      <p className="truncate px-4 pt-3 text-[11px] font-medium uppercase tracking-[0.18em] text-white/40">
        Newest drop · {title}
      </p>
      <iframe
        ref={iframeRef}
        title={`${title} on SoundCloud`}
        src={src}
        allow="autoplay; encrypted-media"
        className="mt-2 block h-[120px] w-full border-0"
      />
    </div>
  );
}
