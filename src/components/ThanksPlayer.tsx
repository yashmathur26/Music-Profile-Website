"use client";

import { useRef } from "react";
import VolumeSlider from "@/components/VolumeSlider";
import { useSoundcloudPlayer, withoutAutoplay } from "@/components/useSoundcloudPlayer";

type ThanksPlayerProps = {
  embedUrl: string;
  title: string;
};

/** Starting volume, 0–100. Low enough not to startle anyone. */
const START_VOLUME = 25;

/**
 * The newest gated song on the thank-you page, in SoundCloud's own player.
 * Starts as soon as the page opens, so it plays through the download, and
 * fades in quietly.
 */
export default function ThanksPlayer({ embedUrl, title }: ThanksPlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const src = withoutAutoplay(embedUrl);
  const { volume, setVolume } = useSoundcloudPlayer(iframeRef, src, START_VOLUME);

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
      <VolumeSlider value={volume} onChange={setVolume} className="px-4 py-3" />
    </div>
  );
}
