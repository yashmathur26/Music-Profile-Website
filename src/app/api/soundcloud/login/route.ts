import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import {
  buildAuthUrl,
  createPkcePair,
  soundcloudConfigured
} from "@/lib/soundcloud";
import { getOrCreateSessionId, setOauthHandoff } from "@/lib/session";
import { popupResponse } from "@/lib/popupResponse";
import { DEFAULT_TRACK_SLUG } from "@/lib/tracks";
import { findTrack } from "@/lib/trackStore";
import { countryFrom, logGateEvent } from "@/lib/gateEvents";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const requested = searchParams.get("track") || DEFAULT_TRACK_SLUG;
  const trackSlug = (await findTrack(requested))?.slug || DEFAULT_TRACK_SLUG;

  if (!soundcloudConfigured()) {
    return popupResponse(
      { ok: false, reason: "unconfigured" },
      `/${trackSlug}?sc=unconfigured`
    );
  }

  const sessionId = getOrCreateSessionId();
  await logGateEvent({
    kind: "connect",
    trackSlug,
    sessionId,
    country: countryFrom(request.headers)
  });

  // Comment is optional. Repost always runs; a query flag cannot turn it off.
  const comment = (searchParams.get("comment") || "").trim().slice(0, 300);

  const state = nanoid();
  const { verifier, challenge } = createPkcePair();
  setOauthHandoff(state, verifier, trackSlug, {
    repost: true,
    comment: comment || undefined
  });

  return NextResponse.redirect(buildAuthUrl(state, challenge));
}
