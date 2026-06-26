// Nudgy — toolbar popup. Builds its DOM here (no inline JS/handlers), reads the
// single source of truth via nudgyGet() + nudgyStatsGet(), and re-renders on any
// chrome.storage change so the popup always agrees with the rest of the world.

const ROOT = document.getElementById("nudgy-popup");

// One live mascot instance — we only swap its mood, never rebuild it.
let mascot = null;
// Countdown ticker, alive only while snoozed.
let snoozeTimer = null;

// ---- formatting ----------------------------------------------------------
// Seconds -> "h:mm" once we cross an hour, else "m min" (m floored, min 0).
function fmtDuration(seconds) {
  const total = Math.max(0, Math.floor((seconds || 0) / 60));
  if (total >= 60) {
    const h = Math.floor(total / 60);
    const m = total % 60;
    return `${h}:${String(m).padStart(2, "0")}`;
  }
  return `${total} min`;
}
// Milliseconds left -> "m:ss" for the snooze countdown.
function fmtCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ---- small DOM helpers ---------------------------------------------------
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
// Apply a staggered entrance: add .nudgy-rise + an inline animation-delay so the
// pieces cascade in (~each 60ms apart).
function rise(node, step) {
  node.classList.add("nudgy-rise");
  node.style.animationDelay = step * 60 + "ms";
  return node;
}

function moodFor(state, met) {
  if (nudgyIsSnoozed(state)) return "sleep";
  if (met) return "cheer";
  return "idle";
}

function captionFor(state, met, day, goalSec) {
  if (nudgyIsSnoozed(state)) return "Resting for a bit — back soon.";
  if (met) return "Goal met! You did the good stuff.";
  if (day.more > 0) {
    const left = fmtDuration(Math.max(0, goalSec - day.more));
    return `Nice start — ${left} to today's goal.`;
  }
  return "Ready when you are. Let's do something good.";
}

// ---- snooze countdown ----------------------------------------------------
function clearSnoozeTimer() {
  if (snoozeTimer) {
    clearInterval(snoozeTimer);
    snoozeTimer = null;
  }
}

// ---- render --------------------------------------------------------------
async function render() {
  const [state, stats] = await Promise.all([nudgyGet(), nudgyStatsGet()]);
  const goalMin = state.goalMinutes || 0;
  const goalSec = goalMin * 60;
  const day = nudgyDay(stats, nudgyToday());
  const met = nudgyDayMet(day, goalMin);
  const snoozed = nudgyIsSnoozed(state);
  const streak = nudgyStreak(stats, goalMin);

  clearSnoozeTimer();
  ROOT.replaceChildren();
  let i = 0;

  // ---------- header ----------
  const header = el("header", "np-header");
  mascot = nudgyBuildSticker(
    nudgyStatusSticker({
      snoozed,
      met,
      hasMore: day.more > 0,
      streak,
      seed: nudgyToday(),
    })
  );
  mascot.classList.add("np-mascot");
  const titles = el("div", "np-titles");
  titles.appendChild(el("h1", "np-word", "Nudgy"));
  titles.appendChild(el("p", "np-caption", captionFor(state, met, day, goalSec)));
  header.appendChild(mascot);
  header.appendChild(titles);
  ROOT.appendChild(rise(header, i++));

  // ---------- today card ----------
  const card = el("section", "nudgy-card np-today");

  const stat = (label, seconds, kind) => {
    const box = el("div", "np-stat np-stat-" + kind);
    box.appendChild(el("span", "np-stat-label", label));
    const num = el("span", "nudgy-num np-stat-num", fmtDuration(seconds));
    box.appendChild(num);
    return box;
  };
  const stats2 = el("div", "np-stats");
  stats2.appendChild(stat("Good stuff", day.more, "good"));
  stats2.appendChild(stat("Less stuff", day.less, "less"));
  card.appendChild(stats2);

  // progress bar toward goal
  const pct = goalSec > 0 ? Math.min(100, Math.round((day.more / goalSec) * 100)) : 0;
  const bar = el("div", "nudgy-bar good np-bar");
  const fill = el("span");
  fill.style.width = pct + "%";
  bar.appendChild(fill);
  card.appendChild(bar);

  const goalLine = el("div", "np-goal");
  const goalText = el("span", "np-goal-text");
  goalText.appendChild(document.createTextNode("Goal "));
  goalText.appendChild(
    Object.assign(el("span", "nudgy-num"), { textContent: fmtDuration(goalSec) })
  );
  goalLine.appendChild(goalText);
  const streakLine = el("span", "np-streak");
  streakLine.appendChild(document.createTextNode("🔥 "));
  streakLine.appendChild(
    Object.assign(el("span", "nudgy-num"), { textContent: String(streak) })
  );
  streakLine.appendChild(
    document.createTextNode(` day${streak === 1 ? "" : "s"} streak`)
  );
  goalLine.appendChild(streakLine);
  card.appendChild(goalLine);

  ROOT.appendChild(rise(card, i++));

  // ---------- snooze row ----------
  const snoozeWrap = el("div", "np-snooze");
  if (snoozed) {
    const left = el("div", "np-snooze-live");
    const countdown = el("span", "nudgy-num np-countdown");
    left.appendChild(document.createTextNode("😴 Back in "));
    left.appendChild(countdown);
    snoozeWrap.appendChild(left);

    const wake = el("button", "nudgy-btn sm good np-wake", "Wake Nudgy");
    wake.type = "button";
    wake.addEventListener("click", () => nudgyWake());
    snoozeWrap.appendChild(wake);

    // live countdown
    const tick = () => {
      const ms = state.snoozeUntil - Date.now();
      if (ms <= 0) {
        clearSnoozeTimer();
        render();
        return;
      }
      countdown.textContent = fmtCountdown(ms);
    };
    tick();
    snoozeTimer = setInterval(tick, 1000);
  } else {
    snoozeWrap.appendChild(el("span", "np-snooze-label", "Snooze"));
    const btns = el("div", "np-snooze-btns");
    const mk = (kind, text) => {
      const b = el("button", "nudgy-btn sm", text);
      b.type = "button";
      b.addEventListener("click", () => nudgySnooze(kind));
      return b;
    };
    btns.appendChild(mk("5m", "5 min"));
    btns.appendChild(mk("15m", "15 min"));
    btns.appendChild(mk("day", "Today"));
    snoozeWrap.appendChild(btns);
  }
  ROOT.appendChild(rise(snoozeWrap, i++));

  // ---------- do something good ----------
  const first = (state.doMore || [])[0];
  const hasGood = !!(first && first.url);
  const doGood = el(
    "button",
    "nudgy-btn primary np-do",
    hasGood ? "Do something good" : "Add a focus site"
  );
  doGood.type = "button";
  doGood.addEventListener("click", () => {
    if (hasGood) openUrl(first.url);
    else if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
  });
  ROOT.appendChild(rise(doGood, i++));

  // ---------- footer ----------
  const footer = el("footer", "np-footer");
  const settings = el("button", "nudgy-btn ghost sm", "Settings");
  settings.type = "button";
  settings.addEventListener("click", () => {
    if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
  });
  const statsBtn = el("button", "nudgy-btn ghost sm", "Stats");
  statsBtn.type = "button";
  statsBtn.addEventListener("click", () =>
    openUrl(chrome.runtime.getURL("stats.html"))
  );
  footer.appendChild(settings);
  footer.appendChild(statsBtn);
  ROOT.appendChild(rise(footer, i++));
}

// Open a URL in a new tab — chrome.tabs when available, window.open as fallback.
function openUrl(url) {
  if (chrome.tabs && chrome.tabs.create) chrome.tabs.create({ url });
  else window.open(url, "_blank", "noopener");
}

// ---- live updates --------------------------------------------------------
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[NUDGY_KEY] || changes[NUDGY_STATS_KEY]) render();
});

window.addEventListener("unload", clearSnoozeTimer);

render();
