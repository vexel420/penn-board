// Address of the live data relay (a Cloudflare Worker; see worker/README.md).
// Leave empty to run without it: PATH then shows its published timetable.
window.PENN_RELAY = 'https://penn-board-relay.pennstationboard.workers.dev';

// Citi Bike's public feed (GBFS), read by the browser for the docks near each
// board (docs/board/citibike.js). Empty: Citi Bike stays off until the owner's
// OK on the feed's terms (Dec 14). Its address turns it on for everyone:
//   window.CITIBIKE_GBFS = 'https://gbfs.citibikenyc.com/gbfs/en/';
// (A board's address with ?citibike=1 turns it on in one browser, to see it first.)
window.CITIBIKE_GBFS = '';
