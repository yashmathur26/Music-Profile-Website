import ThankYou from "@/components/ThankYou";
import { nowPlayingEmbedUrl } from "@/lib/siteContent";
import { coverForTrack, getTrackPermalink } from "@/lib/tracks";
import { findTrack, getAllTracks } from "@/lib/trackStore";

export const dynamic = "force-dynamic";

type PageProps = {
  params: { slug: string };
};

/**
 * The tab a fan lands on after pressing Download. It saves the file itself,
 * says thanks, and plays the newest gated song quietly underneath; the gate
 * tab behind it turns into that song on SoundCloud once the file is saved.
 */
export default async function ThanksPage({ params }: PageProps) {
  const [track, tracks] = await Promise.all([findTrack(params.slug), getAllTracks()]);
  if (!track) {
    return <main className="p-8 text-sm text-white/60">Track not found.</main>;
  }
  const artwork = await coverForTrack(track);
  const artistName = process.env.NEXT_PUBLIC_ARTIST_NAME?.trim() || "YVSH";

  // getAllTracks lists gates newest first, so this is the latest upload.
  const newest = tracks[0];
  const newestPermalink = newest ? getTrackPermalink(newest) : "";
  const newestSong =
    newest && newestPermalink
      ? { title: newest.title, embedUrl: nowPlayingEmbedUrl(newestPermalink) }
      : undefined;

  return (
    <main className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-[#09090b] px-4">
      <ThankYou
        slug={track.slug}
        title={track.title}
        artistName={artistName}
        artwork={artwork}
        newestSong={newestSong}
      />
    </main>
  );
}
