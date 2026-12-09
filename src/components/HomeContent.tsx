"use client";

import { useRef } from "react";
import { SiteConfig, nowPlayingEmbedUrl } from "@/lib/siteContent";
import SiteNav from "@/components/SiteNav";
import SiteSection from "@/components/SiteSection";
import TrackList from "@/components/TrackList";
import VolumeSlider from "@/components/VolumeSlider";
import { SOCIALS, socialLinkClass } from "@/components/SocialIcons";
import { useSoundcloudPlayer, withoutAutoplay } from "@/components/useSoundcloudPlayer";

type HomeContentProps = {
  config: SiteConfig;
  tracks: { slug: string; title: string }[];
};

/** Where Now Playing settles after its fade-in, 0–100. */
const NOW_PLAYING_VOLUME = 15;

/** The full home page, rendered from the admin-editable site config. */
export default function HomeContent({ config, tracks }: HomeContentProps) {
  const { artistName, bio, socials } = config;
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const src = withoutAutoplay(nowPlayingEmbedUrl(config.nowPlayingUrl));
  const { volume, setVolume } = useSoundcloudPlayer(iframeRef, src, NOW_PLAYING_VOLUME);

  return (
    <main className="relative z-10 min-h-screen">
      <SiteNav />

      <div className="mx-auto max-w-4xl px-5 pb-28 pt-12 md:px-10 md:pt-20">
        <header className="flex flex-col gap-6 md:flex-row md:items-end md:gap-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/avatar.png"
            alt=""
            className="h-20 w-20 shrink-0 rounded-full object-cover ring-1 ring-white/15 md:h-24 md:w-24"
          />
          <div className="min-w-0">
            <h1 className="font-wide text-5xl font-semibold uppercase leading-[0.9] tracking-[-0.03em] text-white md:text-7xl">
              {artistName}
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">{bio}</p>
          </div>
        </header>

        <ul className="mt-8 flex flex-wrap gap-2">
          {SOCIALS.map(({ key, label, Icon }) => (
            <li key={key}>
              <a href={socials[key]} target="_blank" rel="noopener noreferrer" className={socialLinkClass}>
                <Icon className="h-4 w-4 text-white/60 transition-colors group-hover:text-white" />
                {label}
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-14 space-y-12 md:mt-20 md:space-y-16">
          <SiteSection index="01" label="Now playing">
            <div className="overflow-hidden rounded-[3px] bg-white">
              <iframe
                ref={iframeRef}
                title="SoundCloud player"
                src={src}
                allow="autoplay; encrypted-media"
                className="block h-[166px] w-full border-0"
              />
            </div>
            <VolumeSlider value={volume} onChange={setVolume} className="mt-3 max-w-xs" />
          </SiteSection>

          <SiteSection index="02" label="Free downloads">
            <TrackList tracks={tracks} />
          </SiteSection>

          <SiteSection index="03" label="Shop">
            <p className="text-[15px] text-white/80">Merch is on the way.</p>
            <p className="mt-1 text-sm text-muted">Nothing to buy yet.</p>
          </SiteSection>
        </div>

        <footer className="mt-20 font-mono text-[11px] text-white/25">© 2026 {artistName}</footer>
      </div>
    </main>
  );
}
