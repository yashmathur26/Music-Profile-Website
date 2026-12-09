import SiteNav from "@/components/SiteNav";
import TrackList from "@/components/TrackList";
import { getAllTracks } from "@/lib/trackStore";

// Tracks added from the admin page must show up without a redeploy.
export const dynamic = "force-dynamic";

export default async function DownloadsPage() {
  const tracks = await getAllTracks();
  return (
    <main className="relative z-10 min-h-screen">
      <SiteNav />
      <div className="mx-auto max-w-4xl px-5 pb-28 pt-12 md:px-10 md:pt-20">
        <h1 className="font-wide text-4xl font-semibold uppercase leading-[0.95] tracking-[-0.03em] text-white md:text-6xl">
          Free downloads
        </h1>
        <p className="mt-4 max-w-md text-[15px] text-muted">
          Follow, like and repost on SoundCloud to unlock each one.
        </p>
        <div className="mt-12 border-t border-line pt-3">
          <TrackList tracks={tracks.map(({ slug, title }) => ({ slug, title }))} />
        </div>
      </div>
    </main>
  );
}
