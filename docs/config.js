// Address of the live data relay (a Cloudflare Worker; see worker/README.md).
// Leave empty to run without it: PATH then shows its published timetable.
window.PENN_RELAY = 'https://penn-board-relay.pennstationboard.workers.dev';

// Citi Bike's public feed (GBFS), read by the browser for the docks near each
// board (docs/board/citibike.js). On for everyone since the owner's OK on the
// feed's terms (Dec 15); empty turns it off. (A board's address with
// ?citibike=0 turns it off in one browser, ?citibike=1 back on.)
window.CITIBIKE_GBFS = 'https://gbfs.citibikenyc.com/gbfs/en/';
