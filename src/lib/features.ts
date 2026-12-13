// Features that are built but switched off.
//
// CHECKIN_ENABLED — the evening check-in (G-16: hours worked + growth practices).
// Hidden 2026-12-13 at Immanuel's request: he tracks this in his Daily tracker for
// now and will bring it back in a different form. Everything stays in place —
// the growth_checkins table (schema v15), its data, lib/growth.ts, the card and
// the Settings list — so turning this back on is one line. While false: no card or
// banner on Log, no Growth practices list in Settings, no Work & growth section in
// Insights or move-sheet destination. The 21:00 calendar reminder was removed
// outright (public/evening-checkin.ics deleted).
export const CHECKIN_ENABLED = false
