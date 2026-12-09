"use client";

import { useEffect, useRef } from "react";

type GatePlayerProps = {
  embedUrl: string;
  title: string;
};

type ScWidget = {
  bind: (event: string, fn: () => void) => void;
  play: () => void;
  setVolume: (n: number) => void;
};

/**
 * The song this gate is for, playing silently. The audible play of the newest
 * drop happens in the tab that opens with the thank-you.
 */
const withAutoplay = (embedUrl: string) => {
  const compact =
    embedUrl.replace("visual=true", "visual=false") +
    (embedUrl.includes("show_artwork=") ? "" : "&show_artwork=false");
  if (/auto_play=/.test(compact)) return compact.replace(/auto_play=(?:true|false)/, "auto_play=true");
  return `${compact}&auto_play=true`;
};

const widgetApi = () =>
  (
    window as unknown as {
      SC?: {
        Widget: ((el: HTMLIFrameElement) => ScWidget) & { Events: { READY: string } };
      };
    }
  ).SC;

export default function GatePlayer({ embedUrl, title }: GatePlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const widgetRef = useRef<ScWidget | null>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const control = () => {
      const widget = widgetRef.current;
      if (!widget || cancelled) return;
      try {
        widget.setVolume(0);
        widget.play();
      } catch {
        /* widget torn down */
      }
    };

    const bind = () => {
      if (!iframe.contentWindow || cancelled) return;
      const SC = widgetApi();
      if (!SC?.Widget) return;
      try {
        const widget = SC.Widget(iframe);
        widgetRef.current = widget;
        widget.bind(SC.Widget.Events.READY, () => control());
        // READY can fire before bind if the iframe was already up.
        timeoutId = setTimeout(() => control(), 600);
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

    if (widgetApi()?.Widget) bind();
    else script.addEventListener("load", bind, { once: true });

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [embedUrl]);

  return (
    <div className="mt-4 overflow-hidden rounded-2xl bg-white ring-1 ring-white/10">
      <iframe
        ref={iframeRef}
        title={`${title} on SoundCloud`}
        src={withAutoplay(embedUrl)}
        allow="autoplay; encrypted-media"
        className="block h-[120px] w-full border-0"
      />
    </div>
  );
}
