"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

type ScWidget = {
  bind: (event: string, fn: () => void) => void;
  play: () => void;
  pause: () => void;
  setVolume: (n: number) => void;
};

type ScApi = {
  Widget: ((el: HTMLIFrameElement) => ScWidget) & {
    Events: { READY: string; PLAY: string };
  };
};

const API_SRC = "https://w.soundcloud.com/player/api.js";
const VOLUME_KEY = "player-volume";
const FADE_MS = 3000;

const scApi = () => (window as unknown as { SC?: ScApi }).SC;

const savedVolume = (fallback: number) => {
  try {
    const raw = Number(localStorage.getItem(VOLUME_KEY));
    return Number.isFinite(raw) && raw > 0 && raw <= 100 ? raw : fallback;
  } catch {
    return fallback;
  }
};

/** Embed URL with SoundCloud's own autoplay off: this hook starts it, quietly. */
export const withoutAutoplay = (embedUrl: string) =>
  /auto_play=/.test(embedUrl)
    ? embedUrl.replace(/auto_play=(?:true|false)/, "auto_play=false")
    : `${embedUrl}&auto_play=false`;

/**
 * Drives a SoundCloud embed: starts it on its own, fades in from silence to
 * a low volume so nobody gets a jumpscare, and exposes a volume the page can
 * put on a slider. If the browser blocks sound before any interaction, the
 * song starts on the visitor's first click or key press instead.
 */
export function useSoundcloudPlayer(
  iframeRef: RefObject<HTMLIFrameElement>,
  src: string,
  defaultVolume: number
) {
  const widgetRef = useRef<ScWidget | null>(null);
  const fadeRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [volume, setVolumeState] = useState(defaultVolume);
  const targetRef = useRef(defaultVolume);

  const stopFade = () => {
    if (fadeRef.current) clearInterval(fadeRef.current);
    fadeRef.current = null;
  };

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    targetRef.current = savedVolume(defaultVolume);
    setVolumeState(targetRef.current);

    let cancelled = false;
    let playing = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const gestureEvents = ["pointerdown", "keydown", "touchstart"] as const;

    const onGesture = () => {
      removeGesture();
      if (!playing) widgetRef.current?.play();
    };
    const removeGesture = () => {
      gestureEvents.forEach((name) => document.removeEventListener(name, onGesture));
    };

    const fadeIn = () => {
      stopFade();
      const widget = widgetRef.current;
      if (!widget) return;
      const started = Date.now();
      fadeRef.current = setInterval(() => {
        const t = Math.min(1, (Date.now() - started) / FADE_MS);
        // Ease in: quiet for a moment, then rising to the target.
        const level = Math.round(targetRef.current * t * t);
        try {
          widget.setVolume(level);
        } catch {
          stopFade();
        }
        if (t >= 1) stopFade();
      }, 100);
    };

    const bind = () => {
      const SC = scApi();
      if (!SC?.Widget || cancelled) return;
      try {
        const widget = SC.Widget(iframe);
        widgetRef.current = widget;
        widget.bind(SC.Widget.Events.PLAY, () => {
          if (playing) return;
          playing = true;
          removeGesture();
          fadeIn();
        });
        widget.bind(SC.Widget.Events.READY, () => {
          if (cancelled) return;
          try {
            widget.setVolume(0);
            widget.play();
          } catch {
            /* widget torn down */
          }
          // Autoplay with sound blocked: wait for the visitor's first gesture.
          fallbackTimer = setTimeout(() => {
            if (!playing && !cancelled) {
              gestureEvents.forEach((name) =>
                document.addEventListener(name, onGesture, { once: true })
              );
            }
          }, 1500);
        });
      } catch {
        /* iframe not ready */
      }
    };

    const existing = document.querySelector(`script[src="${API_SRC}"]`) as HTMLScriptElement | null;
    const script =
      existing || Object.assign(document.createElement("script"), { src: API_SRC, async: true });
    if (!existing) document.body.appendChild(script);
    if (scApi()?.Widget) bind();
    else script.addEventListener("load", bind, { once: true });

    return () => {
      cancelled = true;
      stopFade();
      removeGesture();
      if (fallbackTimer) clearTimeout(fallbackTimer);
      widgetRef.current = null;
    };
  }, [iframeRef, src, defaultVolume]);

  const setVolume = useCallback((next: number) => {
    stopFade();
    targetRef.current = next;
    setVolumeState(next);
    try {
      widgetRef.current?.setVolume(next);
    } catch {
      /* widget torn down */
    }
    try {
      localStorage.setItem(VOLUME_KEY, String(next));
    } catch {
      /* private mode */
    }
  }, []);

  const pause = useCallback(() => {
    stopFade();
    try {
      widgetRef.current?.pause();
    } catch {
      /* widget torn down */
    }
  }, []);

  return { volume, setVolume, pause };
}
