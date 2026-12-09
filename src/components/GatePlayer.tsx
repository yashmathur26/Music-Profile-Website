"use client";

import { useEffect, useRef } from "react";

type GatePlayerProps = {
  embedUrl: string;
  title: string;
};

type ScWidget = {
  bind: (event: string, fn: () => void) => void;
  play: () => void;
  pause: () => void;
  setVolume: (n: number) => void;
};

/** Fired by the download gate once the file has landed. */
export const GATE_DOWNLOADED_EVENT = "yvsh-gate-downloaded";

export type GateDownloadedDetail = {
  /** An older song: the thank-you player takes over with the newest drop. */
  featured: boolean;
};

/**
 * The song this gate is for. Autoplay is on so a visit counts as a listen,
 * and a download of this same song asks it to keep going. A download of an
 * older song pauses it — the thank-you player is the one that should be heard.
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
    const wantPlay = { current: true };

    const control = () => {
      const widget = widgetRef.current;
      if (!widget || cancelled) return;
      try {
        widget.setVolume(80);
        if (wantPlay.current) widget.play();
        else widget.pause();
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

    const onDownloaded = (event: Event) => {
      const featured = (event as CustomEvent<GateDownloadedDetail>).detail?.featured;
      wantPlay.current = !featured;
      control();
    };
    window.addEventListener(GATE_DOWNLOADED_EVENT, onDownloaded);

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener(GATE_DOWNLOADED_EVENT, onDownloaded);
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
