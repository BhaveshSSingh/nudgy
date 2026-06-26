# Nudgy

![Nudgy the mascot](icons/icon128.png)

A cute little focus buddy for Chrome and Edge. Nudgy gently steers you **toward**
the things you want to do more of and **softly away** from the things you'd rather
do less of — with a friendly periwinkle mascot who cheers, frowns, and naps along
the way.

**100% local.** No backend, no accounts, no network calls, no tracking, no
external libraries or CDNs. Everything lives in your browser's storage and stays
on your device.

The whole vibe is *encouraging, never shaming*. Nudgy nudges — it doesn't punish.

---

## What it is

Nudgy watches the two short lists you give it:

- **Do-Less** — sites you'd like to spend less time on (socials, video, etc.).
  When you land on one, Nudgy pops up in the corner and gently invites you back to
  what matters. How loud it gets is up to you.
- **Do-More** — sites tied to what you *do* want to do (a course, a practice site,
  your own goals). Time here counts toward your daily goal and keeps your streak alive.

A daily goal, simple trends, and a streak make the good days add up — no guilt on
the off days.

## Features

- **A mascot that pops in, then leaves.** Nudgy is *not* on screen all the time. It
  appears for a few seconds to *cheer* you on when you're doing the thing, or to give
  a gentle *nudge* when you drift to a time-sink — then it goes away on its own. A ✕
  dismisses it instantly. It reappears on an easing schedule (≈15m → 1h → 90m → 100m →
  …, per category, reset daily) so it never nags. The same cute character (and a whole
  sticker pack of expressions) shows up in the popup, options, and stats too.
- **Editable Do-Less / Do-More lists.** Add, rename, or remove sites. Common
  distractions come pre-loaded for Do-Less; you add your own Do-More sites (a name + a
  link) so the "good stuff" is yours.
- **An intrusiveness dial.** Sets how firm the Do-Less nudge feels — from a shy
  **Whisper** to a friendly **Nudge** (default) to a firmer (still kind) **Insist**.
  It changes Nudgy's tone, never blocks the page.
- **Snooze when you need it.** Send Nudgy away for **5 minutes**, **15 minutes**, or
  **the rest of the day**. Snooze always clears at your local midnight, so tomorrow
  starts fresh.
- **A stats page.** See your Do-More vs. Do-Less time, daily **trends** over recent
  days, whether you hit your goal, and your current **streak** of good days.

## Install (unpacked)

Nudgy isn't published yet, so load it as an unpacked extension:

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked** and pick this folder (`NBA-extension/`).
4. Pin Nudgy to your toolbar and click the icon any time.

**Edge** works exactly the same way at `edge://extensions` (enable **Developer
mode**, then **Load unpacked**).

## How it works

Nudgy is deliberately boring under the hood — that's what keeps it private and
predictable.

- **Storage is the source of truth.** All coordination happens through
  `chrome.storage` — there's no custom message bus. Your config and snooze live in
  one key (`nudgy_state`); per-day seconds live in another (`nudgy_stats`). Every
  surface reads the same state and reacts to `chrome.storage.onChanged`, so the
  popup, options, stats page, and in-page nudge all stay in sync automatically.
- **Daily reset, locally.** "Today" is your local date. On the first read of a new
  day, the snooze clears and stats roll over — no cron job, no server, no clock in
  the cloud.
- **A content-script island.** On your Do-Less / Do-More sites, Nudgy injects one
  small, self-contained UI "island" that's fully scoped to itself (its own root and
  styles) so it never leaks into — or inherits from — the page around it.
- **Background time tracking.** A service worker keeps a lightweight live session in
  `chrome.storage.session` and tallies how long you spend on Do-Less vs. Do-More
  sites, in roughly 60-second slices, into your daily stats.

## Privacy

- **100% local.** Nudgy makes **no network requests of any kind**. There is no
  backend, no analytics, no accounts, and nothing to sign in to. Your sites,
  settings, and stats never leave your device.
- **Why it asks for what it asks for:**

| Permission | Why Nudgy needs it |
| ---------- | ------------------ |
| `storage` | Save your lists, intrusiveness, snooze, and daily stats — locally. |
| `tabs` | Know which site is active so it can nudge on the right one and track time correctly. |
| `idle` | Pause time tracking when you step away, so idle minutes don't inflate your stats. |
| `alarms` | Wake the service worker on a steady cadence to tally time and end snoozes. |
| `scripting` | Show the in-page nudge island and register custom sites you add yourself. |
| *optional host access* | Only requested **when you add a site that isn't pre-listed**, and only for that site. |

## Files

| File | Role |
|------|------|
| `manifest.json` | MV3 config: permissions, host access, content-script matches, action/popup, icons. |
| `state.js` | The one source of truth — storage keys, defaults, daily reset, categorisation, stats helpers. Loaded in every context. |
| `theme.css` | Shared design system (tokens + reusable components). |
| `mascot.js` | Builds the Nudgy SVG character with four moods (`idle` / `nudge` / `cheer` / `sleep`). |
| `mascot.css` | The mascot's visuals and per-mood animation, scoped to itself. |
| `block.js` | The in-page nudge island shown on Do-Less / Do-More sites. |
| `block.css` | Styles for the in-page island. |
| `popup.html` / `popup.css` / `popup.js` | Toolbar popup: today at a glance, snooze, quick links. |
| `options.html` / `options.css` / `options.js` | Settings: edit the lists, set the intrusiveness dial and daily goal. |
| `stats.html` / `stats.css` / `stats.js` | Stats page: Do-More vs. Do-Less, trends, goal, and streak. |
| `background.js` | Service worker: live time tracking, snooze/day rollovers, and opening options. |
| `icons/` | App icons (`icon16/32/48/128.png`), rasterized from `mascot.svg`. |
| `mascot.svg` | Standalone static Nudgy used to generate the app icons. |

## Honest caveats

- **It's trust-based.** Nudgy is an accountability buddy, not a proctor or a
  blocker you can't get past. Snooze exists on purpose. The goal is to make the good
  path the easy path, not to lock you out.
- **Time tracking is ~60-second granular.** Totals are tallied in roughly minute-long
  slices, so very short visits may round and the numbers are "close enough," not
  stopwatch-exact.
- **Custom sites need a permission grant.** The pre-listed sites work out of the box.
  When you add a site of your own, Chrome/Edge will ask you to grant access to just
  that site so Nudgy can nudge there — that's the optional host permission above.

---

Made to be gentle. Be kind to yourself; Nudgy will too. 💜
