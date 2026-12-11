# Automatic likes & reposts on new releases - Setup

Downloading a track enrols the fan: we keep the SoundCloud connection they
used to unlock the gate, refresh it daily, and when you drop a new song one
pass likes and reposts it from every enrolled account.

## The consent model

Enrolment is **automatic on download**, disclosed in the Terms, which the fan
must tick to accept before the Download button unlocks. The gate also prints a
plain-language line under that checkbox, and hands over the off switch on the
download screen.

Three rules are enforced in code, and they are what keeps this defensible:

- **Only like and repost ever run unattended.** Never a follow - a fan who
  unfollowed shouldn't be re-followed behind their back - and never a comment,
  which isn't idempotent, so a retry would post twice.
- **An explicit opt-out is permanent.** `/unsubscribe` sets
  `revoked_reason = 'fan'`, and enrolment skips those rows forever. Without
  that, automatic enrolment would re-subscribe someone on their very next
  download, which turns an aggressive default into overriding an explicit no.
  A grant that merely died on SoundCloud's side is marked `'token_invalid'`
  instead and is fair to re-enrol.
- **The off switch never expires and needs no login.** `/unsubscribe?t=…` is
  shown after the download and the same page is linked from the Terms, which
  the bottom-right corner of every page links to.

### Known exposure

Worth being clear about, since the code can't fix it:

- **Bundling this into T&C acceptance is not valid consent under UK/EU GDPR.**
  Consent there has to be specific, unbundled and not a condition of the
  service. The Terms already state 16+ for the EEA/UK, so those visitors are
  contemplated. Making it a separate unticked box would fix it.
- **Reposts are public** on the fan's profile and in their followers' feeds.
  That is the part people notice and complain about, not the likes.
- **SoundCloud's API terms expect writes to be user-initiated.** A burst of
  unattended writes from one client ID is the pattern that gets the key pulled,
  which would take the whole download gate down, not just this feature. The
  trickling cron and the 403 circuit breaker reduce that risk; they don't
  remove it.

## 1. Database migration

Run in the Supabase SQL editor:

```sql
create table if not exists release_subscribers (
  id                uuid primary key default gen_random_uuid(),
  sc_user_id        text not null unique,
  sc_username       text,
  sc_profile_url    text,
  access_token      text,
  refresh_token     text not null default '',
  expires_at        timestamptz,
  revoke_token      text not null unique,
  source_track_slug text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  last_refreshed_at timestamptz,
  revoked_at        timestamptz,
  revoked_reason    text
);

-- The release run and the cron both read "everyone still opted in".
create index if not exists release_subscribers_active_idx
  on release_subscribers (created_at)
  where revoked_at is null;

-- One row per (fan, release): makes re-running a release safe, and carries
-- the retention deadline that the teardown job works from.
create table if not exists release_actions (
  id              uuid primary key default gen_random_uuid(),
  subscriber_id   uuid not null references release_subscribers(id) on delete cascade,
  track_slug      text not null,
  liked           boolean not null default false,
  reposted        boolean not null default false,
  error           text,
  -- When the like/repost is due to come back off, from the gate's
  -- "take it back off after N days". Null means the gate keeps them.
  remove_after    timestamptz,
  -- Set once the teardown has run, successfully or not. It is what stops the
  -- job picking the same row up on every tick.
  removed_at      timestamptz,
  remove_error    text,
  remove_attempts integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (subscriber_id, track_slug)
);
-- Existing installs created before per-gate retention:
alter table release_actions add column if not exists remove_after timestamptz;
alter table release_actions add column if not exists removed_at timestamptz;
alter table release_actions add column if not exists remove_error text;
alter table release_actions add column if not exists remove_attempts integer not null default 0;

-- The teardown job's only query: what is due and not yet torn down.
create index if not exists release_actions_due_idx
  on release_actions (remove_after)
  where removed_at is null and remove_after is not null;

-- The queue behind the portal's "Tell my subscribers" checkbox. One row per
-- release; the cron drains it in chunks.
create table if not exists release_announcements (
  id           uuid primary key default gen_random_uuid(),
  track_slug   text not null unique,
  status       text not null default 'pending',
  requested_at timestamptz not null default now(),
  started_at   timestamptz,
  completed_at timestamptz,
  processed    integer not null default 0,
  liked        integer not null default 0,
  reposted     integer not null default 0,
  failed       integer not null default 0,
  last_error   text,
  updated_at   timestamptz not null default now()
);

-- Tokens: service role only. No anon/authenticated policies are created, so
-- RLS being on with zero policies denies every client-side read.
alter table release_subscribers   enable row level security;
alter table release_actions       enable row level security;
alter table release_announcements enable row level security;
```

## 2. Environment variables

```bash
CRON_SECRET=...              # the built-in scheduler sends this to /api/cron/*
RELEASE_TRIGGER_SECRET=...   # protects the release fan-out
```

Generate each with `openssl rand -base64 32`. Without `CRON_SECRET` the cron
route returns 401 and the connections go stale; without
`RELEASE_TRIGGER_SECRET` the fan-out can't be called at all.

The feature also needs the SoundCloud OAuth vars and Supabase service role key
the gate already uses. Miss any of them and the checkbox simply doesn't render.

## 3. The cron

One job, `/api/cron/subscribers`, does all the background work, authorised
with `CRON_SECRET`. On Railway, `src/lib/scheduler.ts` calls it every five
minutes from inside the server (only where `RUN_SCHEDULER=1` - see
docs/RAILWAY_SETUP.md), and never starts a run while one is still going.

Never add a second trigger for it (an external cron, a second service with
`RUN_SCHEDULER=1`): two runs at once race on the same single-use refresh
tokens. `TICK_MS` in the route assumes five minutes - change the two together.

(While the site was on Vercel's Hobby plan, which only allows daily crons,
every deploy from 8bf45e9b to afdb470d failed on a sub-daily schedule. That
is why the schedule now lives in the server.)

Every tick it does exactly one of three jobs, never two.

**Draining the release queue** - the oldest unfinished release, one fan at a
time with the gap the gate asks for between them. Each gap is randomised to
between 70% and 130% of the setting, so there's no fixed rhythm. A tick fits
as many fans as the gap allows inside its first 200 seconds; a gap longer than
that carries over, since the next tick knows when the last fan was reached.
150 fans a tick is the hard ceiling whatever the maths says. It's a queue
rather than something that runs when you press the button because the fan-out
can outlive any single request (a slow send would otherwise read back to you
as "the song didn't save"), and because trickling the writes beats firing every
account at SoundCloud in the same second.

**Taking expired likes and reposts back off** - any gate with a retention set
gives each like and repost a deadline, and this removes them once it passes.
It only runs on ticks with no release going out; a teardown deadline is in
days, so losing a few ticks to a rollout costs it nothing. A fan who revoked
us in the meantime can't be undone - there are no credentials left - and the
row records `no_grant` and says so rather than claiming a removal it didn't
make. Follows are never removed: the fan followed to unlock a download, which
was their own action.

**Keepalive** - when the queue is empty, it refreshes the grants untouched for
20 hours, 100 per tick. An unused refresh token can be aged out, and a fan
revoking access on SoundCloud's side notifies us of nothing, so without this
we'd only find out mid-release. Dead grants are retired here instead, marked
`revoked_reason = 'token_invalid'`, which keeps the subscriber count honest.

### Why one cron and not two

This started as two - a daily keepalive and a frequent queue drain - and
that was a bug. `*/5 * * * *` fires at 04:00 as well, so once a day both
would refresh the same fan at the same moment. SoundCloud's refresh tokens are
single-use: the loser of that race ends up holding a token SoundCloud has
already retired, which comes back as `invalid_grant` - indistinguishable from
a fan who revoked access, so the code would unsubscribe them for good. Silent
daily attrition, visible only as a subscriber count that drifts down.

Serialising the work removes the race by construction rather than hoping two
schedules never collide. `maxDuration` is held under the interval so a run
can't overlap itself either.

## 4. What a gate may do, and for how long

Each gate carries its own settings for the unattended work, edited on the
create form and in **Edit** on the gate itself:

| Setting | Default | What it does |
| --- | --- | --- |
| **Like the song** | on | Likes it from each saved account. Private; only a count moves. |
| **Repost it** | on | The public one - it shows on their profile and in their followers' feeds. |
| **Take it back off after** | empty | 1–14 days, then the teardown removes the like and repost. Empty leaves them permanently. |
| **Time between each fan** | 1 min | How long after one fan's like/repost the next one goes out, randomised ±30%. Needs `subscriber_gap_seconds`. |
| **Comes off over** | 2 hours | Once the retention runs out, each fan's like and repost comes off at their own random moment inside this window, not all on one tick. Needs `subscriber_removal_minutes` (docs/ADMIN_TRACKS_SETUP.md). |

Both actions off means there is nothing to send, and the fan-out refuses the
release rather than queueing an empty one.

The retention cap is two weeks on purpose. Past that it isn't a temporary
boost on someone's profile, it's just a repost they didn't ask for - and the
longer it sits there, the more of a problem it is that the consent for it came
bundled into a Terms checkbox (see **Known exposure** above).

These settings govern the release fan-out only. The follow, like and repost a
fan performs to unlock a download are their own deliberate actions, on the
site, with the button in front of them; nothing here removes those.

## 5. Dropping a new song

### From the portal (the normal way)

Add the gate in Admin → **Songs** as usual. Once the track is public on
SoundCloud, tick **Tell my subscribers** on the create form and the release is
queued the moment the gate is created. The checkbox only appears when you
actually have subscribers, and it says how many.

Each live gate also carries a button with the same effect - **Like + repost
from N** - for a song whose gate already existed, or to retry one that
stopped. The button doubles as the progress readout: *Sending… 40/150*, then
*Sent to 150*. Re-running is safe; anyone the gate has already done is
skipped - including, deliberately, anyone whose like and repost were since
removed on retention, because putting them back is what pressing the button
again means.

### Editing a send afterwards - the song panel

Tap a song in **Live gates** to open its panel: SoundCloud's all-time plays,
likes, reposts and comments, the gate's views and downloads, and every saved
fan's standing on that song (live, waiting, came off, skipped, taken out).
Five show up front; **Show all** lists the rest.

- **Time between each fan** changes the gap. A send that's already going
  picks the new gap up from the next fan.
- **How long everyone keeps it up** changes the song's retention *and* moves
  the deadline on every like/repost still in place, counted from when it
  reached each fan.
- **Take everyone out now** stops the send and takes down what's up. Tapping a
  single fan does the same for just them (or skips them, before it reaches
  them), and can give them their own retention.
- **Put back** undoes a take-out; anything already off goes back up on the
  next send.

A fan taken out carries `error = 'left_alone:taken_out'` on their
`release_actions` row, so the rollout and later sends skip them. Their removal
jumps ahead of a running rollout in the cron, and the panel asks the scheduler
to run straight away, so it's usually off within a minute or two. All the
SoundCloud writes still happen in the one cron.

### Like and repost on every download

A separate per-song switch, **Like and repost on every download**, on the
create and edit forms. When a connected fan downloads *any other* song, the
download also likes and reposts every switched-on song from their account,
one after another, within eight seconds, never failing the download. A song
already liked on an earlier download still gets the repost. It's disclosed
in the Terms ("Likes and reposts on other songs"), not on the gate. The list
lives in `site_config` under the key `cross_like` (up to 10 songs), so it
needs no migration and works for the hard-coded gates too.

The same API-terms caution as above applies: these are writes the fan didn't
press a button for.

### By hand

The manual endpoint runs the fan-out inline instead of queueing it:

```bash
# Dry run first - counts only, touches nobody.
curl -X POST https://yvshmusic.com/api/releases/announce \
  -H "Authorization: Bearer $RELEASE_TRIGGER_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"track":"new-song-slug","dryRun":true}'

# For real.
curl -X POST https://yvshmusic.com/api/releases/announce \
  -H "Authorization: Bearer $RELEASE_TRIGGER_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"track":"new-song-slug"}'
```

The response reports `subscribers`, `liked`, `reposted`, `failed`,
`revokedDeadTokens` and `remaining`.

- **Safe to re-run.** Every fan's result is recorded per release and anyone
  already liked *and* reposted is skipped, so a second call only picks up who
  was missed.
- **Long lists:** pass `{"limit": 200}` and call it again until `remaining` is
  0. Smaller chunks keep each call short and the progress saved between them.
- **`abortedReason: "rate_limited"`** - SoundCloud pushed back. Wait and
  re-run; progress is kept.
- **`abortedReason: "api_blocked"`** - five consecutive 403s, so the run stops
  rather than hammering the API. That's the June 2026 write-API pause described
  in `SOUNDCLOUD_GATE_SETUP.md`; the subscriptions keep accruing and a re-run
  later catches everyone up.

## How a token's lifetime actually works

SoundCloud's refresh tokens are **single-use** - refreshing returns a new one
and invalidates the old. Two places could hold the same token, so:

- At opt-in, `/api/soundcloud/subscribe` refreshes **once** to mint a pair for
  the subscription, stores it, and **strips the refresh token from the gate
  cookie**. Otherwise the gate and the subscription would rotate each other's
  token out from under them - and the loser is usually the subscription, weeks
  later, silently. The visit keeps working on its access token.
- Only one job may refresh a given fan at a time, which is why the single cron
  does the fan-out, the teardown and the keepalive on separate ticks and never
  two at once. Anything that does slip through shows up as `failed` rows, not
  corruption - re-run it.
- If writing the rotated token back to Supabase fails, the access token is
  thrown away rather than used, because its successor is lost.

## The three ways a fan reaches the off switch

`/unsubscribe` has to work both with and without a token, because it is
advertised in two places:

- **`?t=<revoke_token>`** - the personal link shown on the download screen.
  Works forever, from any device, no login. This is the one that matters.
- **No query string** - the "Turn off automatic likes and reposts" link in the
  Terms, reachable from the bottom-right corner of every page. There is no
  token in that case, so the page identifies the visitor from their gate
  cookie. That only works in the browser they downloaded from; when it finds
  nothing, the page says so and points at SoundCloud's own Settings →
  Connections, which cuts access off regardless of anything on our side.

A token that doesn't resolve falls back to the cookie rather than dead-ending,
so a fan who mangled their link still has a way through.

- **Sign in with SoundCloud** - when neither of those finds them, the page
  offers a SoundCloud sign-in (`/api/soundcloud/unsubscribe`). It goes through
  the gate's normal callback, marked so the callback only looks up who signed
  in, switches that account off, and sends them back to `/unsubscribe` with
  the result. Nothing runs on their account and the token from that sign-in
  is never stored.

## Switching a fan off by hand

```sql
update release_subscribers
   set access_token = null, refresh_token = '',
       revoked_at = now(), revoked_reason = 'admin'
 where sc_username = '<handle>';
```

Or send them `https://yvshmusic.com/unsubscribe?t=<their revoke_token>`.

## What is not built

- **Unsubscribing doesn't take back what is already there.** `/unsubscribe`
  wipes the tokens, which is the right thing to do the moment consent is
  withdrawn - but it also means the one credential that could remove an
  existing like or repost is gone, so those stay on the fan's profile. A
  teardown scheduled for them afterwards records `no_grant` and stops. Doing
  better means removing them *before* the wipe, inside the unsubscribe
  request, and that request must never fail; worth building, not free.
- **No release email.** A fan who loses their personal link and clears their
  cookies needs the Contact page, or SoundCloud's own Connections settings.
- **Tokens are stored unencrypted** in Supabase.
  Encrypting them at rest is worth doing; it needs a key-rotation story first,
  since an unreadable token is an invisibly dead subscriber.
