"use client";

import { useEffect, useRef } from "react";

type ListenPlayerProps = {
  embedUrl: string;
  title: string;
};

type ScWidget = {
  bind: (event: string, fn: () => void) => void;
  play: () => void;
  setVolume: (n: number) => void;
};

/** The newest song, opened beside the thank-you. This tab is the one that makes sound. */
export default function ListenPlayer({ embedUrl, title }: ListenPlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const start = () => {
      if (!iframe.contentWindow || cancelled) return;
      const SC = (
        window as unknown as {
          SC?: {
            Widget: ((el: HTMLIFrameElement) => ScWidget) & { Events: { READY: string } };
          };
        }
      ).SC;
      if (!SC?.Widget) return;
      try {
        const widget = SC.Widget(iframe);
        const play = () => {
          if (cancelled) return;
          try {
            widget.setVolume(80);
            widget.play();
          } catch {
            /* widget torn down */
          }
        };
        widget.bind(SC.Widget.Events.READY, play);
        timeoutId = setTimeout(play, 600);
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
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [embedUrl]);

  return (
    <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-white/10">
      <iframe
        ref={iframeRef}
        title={`${title} on SoundCloud`}
        src={embedUrl}
        allow="autoplay; encrypted-media"
        className="block h-[166px] w-full border-0"
      />
    </div>
  );
}
