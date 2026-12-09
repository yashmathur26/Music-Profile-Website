import ListenPlayer from "@/components/ListenPlayer";
import { nowPlayingEmbedUrl } from "@/lib/siteContent";
import { getTrackPermalink } from "@/lib/tracks";
import { findTrack } from "@/lib/trackStore";

export const dynamic = "force-dynamic";

type PageProps = {
  params: { slug: string };
};

/** The tab that opens with the thank-you and plays the newest song out loud. */
export default async function ListenPage({ params }: PageProps) {
  const track = await findTrack(params.slug);
  if (!track) {
    return <main className="p-8 text-sm text-white/60">Track not found.</main>;
  }
  const permalink = getTrackPermalink(track);
  const artistName = process.env.NEXT_PUBLIC_ARTIST_NAME?.trim() || "YVSH";

  return (
    <main className="fixed inset-0 z-20 flex items-center justify-center overflow-hidden bg-[#09090b] px-6">
      {/* The cover, faded to black at the edges so the starfield doesn't show through. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={track.artworkUrl}
          alt=""
          className="h-full w-full scale-110 object-cover opacity-50 blur-3xl"
        />
        <div className="absolute inset-0 bg-[#09090b]/55" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,#09090b_78%)]" />
      </div>

      <div className="relative w-full max-w-md text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={track.artworkUrl}
          alt=""
          className="mx-auto h-36 w-36 rounded-2xl object-cover shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)]"
        />
        <p className="mt-6 text-[11px] font-medium uppercase tracking-[0.2em] text-white/40">
          Now playing
        </p>
        <h1 className="mt-2 text-xl font-semibold leading-snug text-white">{track.title}</h1>
        <p className="mt-1 text-sm text-white/45">{artistName}</p>
        {permalink && (
          <div className="mt-6 text-left">
            <ListenPlayer embedUrl={nowPlayingEmbedUrl(permalink)} title={track.title} />
          </div>
        )}
      </div>
    </main>
  );
}
