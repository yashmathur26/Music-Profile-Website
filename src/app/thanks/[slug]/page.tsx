import ThankYou from "@/components/ThankYou";
import { coverForTrack } from "@/lib/tracks";
import { findTrack } from "@/lib/trackStore";

export const dynamic = "force-dynamic";

type PageProps = {
  params: { slug: string };
};

/**
 * The tab a fan lands on after pressing Download. It saves the file itself
 * and says thanks; the gate tab behind it turns into the newest song on
 * SoundCloud once the file is saved.
 */
export default async function ThanksPage({ params }: PageProps) {
  const track = await findTrack(params.slug);
  if (!track) {
    return <main className="p-8 text-sm text-white/60">Track not found.</main>;
  }
  const artwork = await coverForTrack(track);
  const artistName = process.env.NEXT_PUBLIC_ARTIST_NAME?.trim() || "YVSH";

  return (
    <main className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-[#09090b] px-4">
      <ThankYou slug={track.slug} title={track.title} artistName={artistName} artwork={artwork} />
    </main>
  );
}
