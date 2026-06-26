// Nudgy — shared state + helpers. ONE source of truth, loaded everywhere:
//   • pages (popup / options / stats) via <script src="state.js">
//   • content script via manifest content_scripts.js = ["state.js", ...]
//   • service worker via importScripts("state.js")
// So this file must NOT touch window/document at module scope — only chrome.* +
// plain JS, which exist in all three contexts.

const NUDGY_KEY = "nudgy_state"; // config + snooze (chrome.storage.local)
const NUDGY_STATS_KEY = "nudgy_stats"; // per-day { less, more } seconds
const NUDGY_SESSION_KEY = "nudgy_session"; // live tracking session (storage.session)

const NUDGY_INTRUSIVENESS = ["whisper", "nudge", "insist"]; // soft → hard
const NUDGY_MAX_HISTORY_DAYS = 60;

// Snooze presets. "day" means "until local midnight".
const NUDGY_SNOOZE_MS = {
  "5m": 5 * 60 * 1000,
  "15m": 15 * 60 * 1000,
};

// Ephemeral reinforcement cadence: Nudgy pops in briefly, then stays away for
// escalating gaps so it's never "constantly on screen". Tracked per category
// (more / less) and reset every local day.
const NUDGY_PULSE_GAPS_MIN = [15, 60, 90, 100, 120, 150, 180];
function nudgyDefaultPulse() {
  return { more: { i: 0, next: 0 }, less: { i: 0, next: 0 } };
}
function nudgyPulseGapMs(i) {
  const idx = Math.max(0, Math.min(i | 0, NUDGY_PULSE_GAPS_MIN.length - 1));
  return NUDGY_PULSE_GAPS_MIN[idx] * 60 * 1000;
}

function nudgyDefaults() {
  return {
    intrusiveness: "nudge",
    snoozeUntil: 0,
    goalMinutes: 15, // daily "do-more" target that earns a streak day
    doLess: [
      { id: "yt", label: "YouTube", host: "youtube.com" },
      { id: "x", label: "X / Twitter", host: "x.com" },
      { id: "tw", label: "Twitter", host: "twitter.com" },
      { id: "li", label: "LinkedIn", host: "linkedin.com" },
      { id: "ig", label: "Instagram", host: "instagram.com" },
      { id: "rd", label: "Reddit", host: "reddit.com" },
      { id: "tt", label: "TikTok", host: "tiktok.com" },
    ],
    // No seeded Do-More sites — the user adds their own (a label + a link) from
    // the options page. Until they do, Nudgy simply skips the "go do something
    // good" suggestions and only steers away from Do-Less sites.
    doMore: [],
    pulse: nudgyDefaultPulse(),
  };
}

// ---- dates (local, so days roll over at the user's midnight) ----
function nudgyDateKey(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function nudgyToday() {
  return nudgyDateKey(new Date());
}
function nudgyDaysAgoKey(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return nudgyDateKey(d);
}

// ---- config state ----
// Returns today's state, auto-resetting the daily snooze and back-filling any
// newly-added default fields (without clobbering user-edited lists).
async function nudgyGet() {
  const res = await chrome.storage.local.get(NUDGY_KEY);
  const today = nudgyToday();
  const defs = nudgyDefaults();
  let s = res[NUDGY_KEY];
  if (!s) {
    s = { date: today, ...defs };
    await chrome.storage.local.set({ [NUDGY_KEY]: s });
    return s;
  }
  let changed = false;
  for (const k of Object.keys(defs)) {
    if (s[k] === undefined) {
      s[k] = defs[k];
      changed = true;
    }
  }
  if (s.date !== today) {
    s.date = today;
    s.snoozeUntil = 0; // a fresh day always starts un-snoozed
    s.pulse = nudgyDefaultPulse(); // reinforcement cadence restarts each day
    changed = true;
  }
  if (changed) await chrome.storage.local.set({ [NUDGY_KEY]: s });
  return s;
}

async function nudgySet(patch) {
  const s = await nudgyGet();
  const next = { ...s, ...patch };
  await chrome.storage.local.set({ [NUDGY_KEY]: next });
  return next;
}

// ---- snooze ("send Nudgy away") ----
function nudgySnoozeUntilFor(kind) {
  if (kind === "day") {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }
  const ms = NUDGY_SNOOZE_MS[kind];
  return ms ? Date.now() + ms : 0;
}
async function nudgySnooze(kind) {
  return nudgySet({ snoozeUntil: nudgySnoozeUntilFor(kind) });
}
async function nudgyWake() {
  return nudgySet({ snoozeUntil: 0 });
}
function nudgyIsSnoozed(s) {
  return !!(s && s.snoozeUntil && Date.now() < s.snoozeUntil);
}

// ---- categorisation ----
function nudgyHostMatch(hostname, host) {
  hostname = (hostname || "").toLowerCase();
  host = (host || "").toLowerCase();
  if (!hostname || !host) return false;
  return (
    hostname === host ||
    hostname.endsWith("." + host) ||
    hostname.includes(host)
  );
}
// "more" wins over "less" so a site can't be both. Returns {cat, entry} | null.
function nudgyCategorize(hostname, s) {
  if (!s) return null;
  for (const e of s.doMore || [])
    if (nudgyHostMatch(hostname, e.host)) return { cat: "more", entry: e };
  for (const e of s.doLess || [])
    if (nudgyHostMatch(hostname, e.host)) return { cat: "less", entry: e };
  return null;
}
function nudgyHostnameOf(url) {
  try {
    return new URL(url).hostname;
  } catch (_) {
    return "";
  }
}

// ---- stats ----
async function nudgyStatsGet() {
  const r = await chrome.storage.local.get(NUDGY_STATS_KEY);
  return r[NUDGY_STATS_KEY] || {};
}
async function nudgyStatsAdd(cat, seconds) {
  if ((cat !== "less" && cat !== "more") || !(seconds > 0)) return;
  const stats = await nudgyStatsGet();
  const d = nudgyToday();
  const day = stats[d] || { less: 0, more: 0 };
  day[cat] = (day[cat] || 0) + Math.round(seconds);
  stats[d] = day;
  const cutoff = nudgyDaysAgoKey(NUDGY_MAX_HISTORY_DAYS);
  const kept = {};
  for (const k of Object.keys(stats)) if (k >= cutoff) kept[k] = stats[k];
  await chrome.storage.local.set({ [NUDGY_STATS_KEY]: kept });
}
function nudgyDay(stats, key) {
  const d = stats && stats[key];
  return { less: (d && d.less) || 0, more: (d && d.more) || 0 };
}
// A day "counts" toward the streak when do-more hits the goal AND beats do-less.
function nudgyDayMet(day, goalMinutes) {
  const goal = (goalMinutes || 0) * 60;
  return day.more >= goal && day.more >= day.less;
}
// Consecutive met-days ending today. Today still "pending" (not yet met) does
// not break the streak — we count from yesterday in that case.
function nudgyStreak(stats, goalMinutes) {
  const d = new Date();
  if (!nudgyDayMet(nudgyDay(stats, nudgyDateKey(d)), goalMinutes))
    d.setDate(d.getDate() - 1);
  let streak = 0;
  while (nudgyDayMet(nudgyDay(stats, nudgyDateKey(d)), goalMinutes)) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

// Best-effort export for module contexts (service worker importScripts is fine
// without this; harmless elsewhere).
if (typeof self !== "undefined") self.NUDGY_KEY = NUDGY_KEY;
