# Live data relay (Cloudflare Worker)

PATH's live departure feed doesn't allow other websites to read it, so the
GitHub Pages version of the board can't use it directly. This tiny Worker
fetches it and passes it on. It runs on Cloudflare's free plan.

## Set it up (about 5 minutes)

1. Create a free account at https://dash.cloudflare.com/sign-up.
2. In the dashboard, open **Workers & Pages**, then **Create**, then
   **Create Worker**. Name it `penn-board-relay` and click **Deploy**.
3. Click **Edit code**, delete what's there, paste in the whole of
   `worker/worker.js`, and click **Deploy**.
4. Copy the Worker's address, which looks like
   `https://penn-board-relay.<your-name>.workers.dev`.
5. In this repository, open `docs/config.js` and put that address between the
   quotes:

   ```js
   window.PENN_RELAY = 'https://penn-board-relay.<your-name>.workers.dev';
   ```

6. Commit the change. The board picks up live PATH times within a minute or two
   of GitHub Pages updating.

To check the Worker on its own, open `<your address>/path` in a browser: it
should show PATH's live data.

## Cost and limits

The free plan allows 100,000 requests a day. The board asks once every 20
seconds per open page, so that's about 4,300 requests a day for each page left
open all day. Cloudflare caches PATH's feed for 15 seconds, so PATH itself is
asked far less.

The same Worker carries NJ Transit, with the login kept as Worker secrets
rather than in the public page. `/njt` is New York Penn's board; add
`?station=SE` (or `HB`, `NP`, any two-letter NJ Transit station code) for
another station's departures, each cached on its own for 60 seconds so the
relay stays well inside NJ Transit's 40,000 data calls a day. Every route is
listed at the top of `worker.js`.

## Notifications (Dec 8)

`/push/key`, `/push/save`, `/push/delete` and `/push/test` sign phones up for
Web Push (see the top of `worker.js`). Needs:

- the Worker secret `VAPID_JWK`: a P-256 private key as JSON
  (`{"kty":"EC","crv":"P-256","d":…,"x":…,"y":…}`). It was generated and stored
  straight into the secret, never shown. To replace it, generate a new one the
  same way; phones already signed up then need to turn notifications off and
  on again (their sign-up is tied to the old public key).
- the KV binding `NJT_KV` (the same one the delay history uses): `push:index`,
  `push:s:<id>` (one per phone, written by the page) and `push:state` (written
  by the scheduled run only when something changed, to stay inside the free
  plan's 1,000 writes a day).
- a second cron trigger, `* * * * *`, beside `*/10 * * * *`; `scheduled()`
  tells them apart by `event.cron`.

Each minute the relay asks TrainTime or NJ Transit about the stations that have
a watched train (one request per station, not per phone) and sends at most 40
notifications a run (the free plan allows 50 outside requests).

