"use client";

import { useEffect, useRef } from "react";
import VolumeSlider from "@/components/VolumeSlider";
import { useSoundcloudPlayer, withoutAutoplay } from "@/components/useSoundcloudPlayer";

type GatePlayerProps = {
  embedUrl: string;
  title: string;
};

/** DownloadGate fires this so the gate song stops when the thank-you tab takes over. */
export const PAUSE_GATE_PLAYER = "gate-player-pause";

/** Starting volume, 0–100. Low enough not to startle anyone. */
const START_VOLUME = 25;

const compact = (embedUrl: string) =>
  embedUrl.replace("visual=true", "visual=false") +
  (embedUrl.includes("show_artwork=") ? "" : "&show_artwork=false");

/** The song this gate is for. Starts by itself and fades in quietly. */
export default function GatePlayer({ embedUrl, title }: GatePlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const src = withoutAutoplay(compact(embedUrl));
  const { volume, setVolume, pause } = useSoundcloudPlayer(iframeRef, src, START_VOLUME);

  useEffect(() => {
    window.addEventListener(PAUSE_GATE_PLAYER, pause);
    return () => window.removeEventListener(PAUSE_GATE_PLAYER, pause);
  }, [pause]);

  return (
    <div className="mt-4">
      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-white/10">
        <iframe
          ref={iframeRef}
          title={`${title} on SoundCloud`}
          src={src}
          allow="autoplay; encrypted-media"
          className="block h-[120px] w-full border-0"
        />
      </div>
      <VolumeSlider value={volume} onChange={setVolume} className="mt-3 px-1" />
    </div>
  );
}
