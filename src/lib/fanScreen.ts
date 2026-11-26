import { SoundcloudApiError, appGet, appGetAll, numericId } from "@/lib/soundcloud";
import { ARTIST_SOUNDCLOUD_URL } from "@/lib/tracks";
import { env } from "@/utils/env";
import type { LeaveAloneReason } from "@/lib/fansTypes";

export type { LeaveAloneReason };

/**
 * Who a release may act on.
 *
 * Every saved fan gets the release. Follower count, whether the artist
 * follows them, and whether someone the artist follows also follows them
 * are not checked. Old release rows can still say why they were skipped
 * before this; new sends do not write those reasons.
 *
 * A deleted account is the one case still reported here, because there is
 * nobody left to like or repost as.
 */

export const LEAVE_ALONE = {
  /** At or above this many followers, they're an artist in their own right. */
  followers: 1000,
  /** Kept so older admin copy can still explain a historical skip. */
  uploads: 25
} as const;

const API_BASE = "https://api.soundcloud.com";

export type ScProfile = {
  id: string;
  username: string;
  permalinkUrl: string;
  avatarUrl: string | null;
  followers: number;
  following: number;
  uploads: number;
  city: string | null;
  country: string | null;
};

export type Screen = { ok: true } | { ok: false; reason: LeaveAloneReason };

type ScUser = {
  id?: number | string;
  urn?: string;
  username?: string;
  permalink_url?: string;
  avatar_url?: string | null;
  followers_count?: number;
  followings_count?: number;
  track_count?: number;
  city?: string | null;
  country?: string | null;
};

const toProfile = (user: ScUser): ScProfile => ({
  id: numericId(user.id ?? user.urn),
  username: user.username || "",
  permalinkUrl: user.permalink_url || "",
  avatarUrl: user.avatar_url || null,
  followers: user.followers_count ?? 0,
  following: user.followings_count ?? 0,
  uploads: user.track_count ?? 0,
  city: user.city || null,
  country: user.country || null
});

export const artistId = async (): Promise<string> =>
  numericId(env.soundcloudArtistId) ||
  numericId(
    (await appGet<ScUser>(`/resolve?url=${encodeURIComponent(ARTIST_SOUNDCLOUD_URL)}`)).id
  );

/** Everyone the artist follows, as SoundCloud ids. One paged read. */
export const loadArtistFollowings = async (): Promise<Set<string>> => {
  const id = await artistId();
  return new Set(
    (await appGetAll<ScUser>(`/users/${id}/followings`)).map((u) => numericId(u.id ?? u.urn))
  );
};

/** A fan's public profile, or null when the account no longer exists. */
export const loadProfile = async (scUserId: string): Promise<ScProfile | null> => {
  try {
    return toProfile(await appGet<ScUser>(`/users/${scUserId}`));
  } catch (error) {
    if (error instanceof SoundcloudApiError && error.status === 404) return null;
    throw error;
  }
};

/** Same, from a soundcloud.com profile link. */
export const loadProfileByUrl = async (url: string): Promise<ScProfile | null> => {
  try {
    return toProfile(await appGet<ScUser>(`/resolve?url=${encodeURIComponent(url)}`));
  } catch (error) {
    if (error instanceof SoundcloudApiError && error.status === 404) return null;
    throw error;
  }
};

export const screenProfile = (
  profile: ScProfile | null,
  _following: Set<string>
): Screen => {
  if (!profile) return { ok: false, reason: "gone" };
  return { ok: true };
};

/**
 * True when someone the artist follows also follows this fan.
 *
 * Same fact either way: one of the artist's followings shows up in the fan's
 * follower list. Fans at the follower cap are already skipped, so this walks
 * at most a handful of pages and stops at the first hit.
 */
export const followedBySomeoneYouFollow = async (
  fanId: string,
  youFollow: Set<string>
): Promise<boolean> => {
  if (!fanId || youFollow.size === 0) return false;
  let next: string | null =
    `/users/${fanId}/followers?limit=200&linked_partitioning=true`;
  type FollowersPage = { collection?: ScUser[]; next_href?: string | null };
  for (let page = 0; next && page < 6; page++) {
    const data: FollowersPage = await appGet<FollowersPage>(next);
    const hit = (data.collection || []).some((user) =>
      youFollow.has(numericId(user.id ?? user.urn))
    );
    if (hit) return true;
    const href = data.next_href || "";
    next = href.startsWith(API_BASE) ? href.slice(API_BASE.length) : null;
  }
  return false;
};

/** Same result as `screenProfile`. Kept so older callers stay valid. */
export const screenFan = async (
  profile: ScProfile | null,
  _following: Set<string>
): Promise<Screen> => screenProfile(profile, _following);

/** How a release records a fan it skipped on purpose - see releaseRun.ts. */
export const LEFT_ALONE_PREFIX = "left_alone:";

/**
 * A fan the artist took out of one song's boost by hand, from the song panel.
 * Shares the left-alone prefix on purpose: the fan-out already treats those
 * rows as done, so a rollout still going out skips them, and a later send of
 * the same song does too, until the artist puts them back.
 */
export const TAKEN_OUT = `${LEFT_ALONE_PREFIX}taken_out`;
