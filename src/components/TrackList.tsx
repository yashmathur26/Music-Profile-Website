import Link from "next/link";

type TrackListProps = {
  tracks: { slug: string; title: string }[];
};

/** Free downloads as a numbered tracklist: hairline rows, no cards. */
export default function TrackList({ tracks }: TrackListProps) {
  if (!tracks.length) {
    return <p className="text-sm text-muted">Nothing to download yet.</p>;
  }
  return (
    <ol className="-mt-3">
      {tracks.map((track, i) => (
        <li key={track.slug} className="border-b border-line last:border-b-0">
          <Link
            href={`/${track.slug}`}
            className="group grid grid-cols-[2rem_1fr_auto] items-baseline gap-3 py-3.5 transition-colors"
          >
            <span className="font-mono text-[11px] tabular-nums text-white/30">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="truncate text-[15px] text-white/90 transition-colors group-hover:text-accent">
              {track.title}
            </span>
            <span className="font-mono text-[11px] text-muted transition-colors group-hover:text-white">
              Free
              <span aria-hidden className="ml-1.5 inline-block transition-transform group-hover:translate-x-0.5">
                →
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
