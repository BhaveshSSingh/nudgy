// Nudgy — progress / stats page. Reads everything from chrome.storage via the
// shared helpers (nudgyStatsGet + nudgyGet). No libraries, no inline handlers,
// no network. The story we tell: less and less on the bad, more and more on the
// good. Encouraging, never shaming.

const SVG_NS = "http://www.w3.org/2000/svg";

const reduceMotion =
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- tiny DOM helpers (keep markup declarative, no innerHTML for data) ----
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function svg(tag, attrs) {
  const n = document.createElementNS(SVG_NS, tag);
  if (attrs)
    for (const k of Object.keys(attrs)) n.setAttribute(k, String(attrs[k]));
  return n;
}

// ---- formatting ----
// seconds -> "h:mm" (always shows minutes; e.g. 0:07, 1:23). For sub-minute
// activity we still surface it as 0:00..0:00 rounded to the nearest minute but
// never hide that *some* time happened by flooring to a bare "0".
function fmtHM(seconds) {
  const totalMin = Math.round((seconds || 0) / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h + ":" + String(m).padStart(2, "0");
}
function weekdayInitial(dateKey) {
  // dateKey is local "YYYY-MM-DD" — parse as local, not UTC.
  const [y, mo, da] = dateKey.split("-").map(Number);
  const d = new Date(y, mo - 1, da);
  return ["S", "M", "T", "W", "T", "F", "S"][d.getDay()];
}
function pct(n, total) {
  if (!total) return 0;
  return Math.max(0, Math.min(100, (n / total) * 100));
}

// ---- range model ----
// Build an ordered list (oldest -> newest, ending today) of {key, less, more}.
function buildRange(stats, days) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = nudgyDaysAgoKey(i);
    const day = nudgyDay(stats, key);
    out.push({ key, less: day.less, more: day.more });
  }
  return out;
}
function hasAnyData(stats) {
  for (const k of Object.keys(stats || {})) {
    const d = stats[k];
    if (d && ((d.less || 0) > 0 || (d.more || 0) > 0)) return true;
  }
  return false;
}

// ---- insight: most-recent 7 days vs the previous 7 days ----
function avgOver(stats, startDaysAgo, count, cat) {
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const day = nudgyDay(stats, nudgyDaysAgoKey(startDaysAgo + i));
    sum += day[cat] || 0;
  }
  return sum / count;
}
// Returns {recent, prev, deltaPct, dir} where dir is -1 down / 0 flat / +1 up.
function weekDelta(stats, cat) {
  // Compare completed days only — exclude today (a partial day) so the 7-vs-7
  // comparison isn't biased low every morning.
  const recent = avgOver(stats, 1, 7, cat); // yesterday .. 7 days ago
  const prev = avgOver(stats, 8, 7, cat); // 8 .. 14 days ago
  let deltaPct = 0;
  if (prev > 0) deltaPct = ((recent - prev) / prev) * 100;
  else if (recent > 0) deltaPct = 100; // 0 -> something is a full +100%
  let dir = 0;
  if (Math.abs(deltaPct) >= 1) dir = deltaPct > 0 ? 1 : -1;
  return { recent, prev, deltaPct, dir };
}

// =====================================================================
// SECTIONS
// =====================================================================

// --- 1. Header --------------------------------------------------------
function buildHeader(metToday, streak) {
  const head = el("header", "nudgy-stats-head nudgy-rise");
  const mascot = nudgyBuildSticker(
    nudgyStatusSticker({
      met: metToday,
      streak,
      hasMore: streak > 0,
      seed: nudgyToday(),
    })
  );
  mascot.classList.add("nudgy-stats-mascot");
  const titleWrap = el("div", "nudgy-stats-head-text");
  titleWrap.appendChild(el("h1", null, "Your progress"));
  titleWrap.appendChild(
    el(
      "p",
      "nudgy-stats-tagline",
      "Less and less on the time-sinks, more and more on what matters."
    )
  );
  head.appendChild(mascot);
  head.appendChild(titleWrap);
  return head;
}

// --- 2. Today card ----------------------------------------------------
function buildTodayCard(today, goalMinutes, streak) {
  const card = el("section", "nudgy-card nudgy-today nudgy-rise");
  card.style.setProperty("--nudgy-delay", "60ms");

  const totals = el("div", "nudgy-today-totals");

  const good = el("div", "nudgy-stat nudgy-stat-good");
  good.appendChild(el("div", "nudgy-stat-label", "Good stuff"));
  const goodNum = el("div", "nudgy-stat-num nudgy-num", fmtHM(today.more));
  good.appendChild(goodNum);

  const less = el("div", "nudgy-stat nudgy-stat-less");
  less.appendChild(el("div", "nudgy-stat-label", "Less stuff"));
  const lessNum = el("div", "nudgy-stat-num nudgy-num", fmtHM(today.less));
  less.appendChild(lessNum);

  totals.appendChild(good);
  totals.appendChild(el("div", "nudgy-stat-vs", "vs"));
  totals.appendChild(less);
  card.appendChild(totals);

  // goal bar (toward goalMinutes of do-more)
  const goalSec = (goalMinutes || 0) * 60;
  const reached = goalSec > 0 && today.more >= goalSec;
  const goalRow = el("div", "nudgy-goal-row");
  const goalLabel = el("div", "nudgy-goal-label");
  goalLabel.appendChild(el("span", null, "Daily goal"));
  goalLabel.appendChild(
    el(
      "span",
      "nudgy-num nudgy-goal-meta",
      fmtHM(today.more) + " / " + fmtHM(goalSec)
    )
  );
  goalRow.appendChild(goalLabel);

  const bar = el("div", "nudgy-bar" + (reached ? " good" : ""));
  const fill = el("span");
  bar.appendChild(fill);
  goalRow.appendChild(bar);
  card.appendChild(goalRow);

  // animate the fill width in after layout
  const target = pct(today.more, goalSec || today.more || 1);
  if (reduceMotion) {
    fill.style.width = target + "%";
  } else {
    fill.style.width = "0%";
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        fill.style.width = target + "%";
      })
    );
  }

  // streak chip
  const streakRow = el("div", "nudgy-streak-row");
  const chip = el("div", "nudgy-chip nudgy-streak-chip");
  chip.appendChild(el("span", "nudgy-streak-flame", "🔥"));
  const streakText = el("span", null);
  if (streak > 0) {
    const num = el("span", "nudgy-num", String(streak));
    streakText.appendChild(num);
    streakText.appendChild(document.createTextNode("-day streak"));
  } else {
    streakText.textContent = "Start a streak today 🌱";
  }
  chip.appendChild(streakText);
  streakRow.appendChild(chip);
  if (reached) {
    streakRow.appendChild(el("span", "nudgy-streak-note", "Goal met today!"));
  } else if (goalSec > 0) {
    const remain = Math.max(0, goalSec - today.more);
    streakRow.appendChild(
      el(
        "span",
        "nudgy-streak-note",
        fmtHM(remain) + " to go for today's goal"
      )
    );
  }
  card.appendChild(streakRow);

  return card;
}

// --- 3 + 4. Trend section (range toggle + chart) ----------------------
function buildTrendSection(stats, state) {
  const section = el("section", "nudgy-card nudgy-trend nudgy-rise");
  section.style.setProperty("--nudgy-delay", "120ms");

  const head = el("div", "nudgy-trend-head");
  head.appendChild(el("h2", null, "Trend"));

  // range toggle
  const seg = el("div", "nudgy-seg");
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-label", "Chart range");
  const ranges = [
    { days: 14, label: "14 days" },
    { days: 30, label: "30 days" },
  ];
  const chartHost = el("div", "nudgy-chart-host");

  let currentDays = state.rangeDays || 14;

  function paint() {
    // Render at the host's real pixel width so the SVG maps 1:1 (no distortion
    // of rounded corners or labels) while still being fully responsive.
    const w = Math.round(chartHost.clientWidth) || 680;
    chartHost.innerHTML = "";
    chartHost.appendChild(buildChart(buildRange(stats, currentDays), w));
  }

  function selectRange(days) {
    currentDays = days;
    state.rangeDays = days;
    for (const b of seg.querySelectorAll("button"))
      b.setAttribute(
        "aria-pressed",
        b.dataset.days === String(days) ? "true" : "false"
      );
    paint();
  }

  for (const r of ranges) {
    const b = el("button", null, r.label);
    b.type = "button";
    b.dataset.days = String(r.days);
    b.setAttribute("aria-pressed", r.days === currentDays ? "true" : "false");
    b.addEventListener("click", () => selectRange(r.days));
    seg.appendChild(b);
  }
  head.appendChild(seg);
  section.appendChild(head);

  // legend
  const legend = el("div", "nudgy-legend");
  const li1 = el("div", "nudgy-legend-item");
  li1.appendChild(el("span", "nudgy-legend-dot nudgy-dot-good"));
  li1.appendChild(el("span", null, "Good stuff (up)"));
  const li2 = el("div", "nudgy-legend-item");
  li2.appendChild(el("span", "nudgy-legend-dot nudgy-dot-less"));
  li2.appendChild(el("span", null, "Less stuff (down)"));
  legend.appendChild(li1);
  legend.appendChild(li2);
  section.appendChild(legend);

  section.appendChild(chartHost);

  // first paint after the card is in the DOM (so clientWidth is known)
  requestAnimationFrame(paint);

  // keep the chart sharp on resize. ResizeObserver redraws WITHOUT the reveal
  // animation (re-running it on every resize tick would be distracting), so we
  // gate the reveal to the initial paint only.
  if (typeof ResizeObserver !== "undefined") {
    let first = true;
    const ro = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      const w = Math.round(chartHost.clientWidth) || 680;
      chartHost.innerHTML = "";
      chartHost.appendChild(buildChart(buildRange(stats, currentDays), w, true));
    });
    ro.observe(chartHost);
  }

  return section;
}

// Hand-built diverging SVG chart, rendered at real pixel width `w`. Each day is
// a pair of bars from a center baseline: do-more UP (good), do-less DOWN
// (accent). `skipReveal` renders bars static (used on resize redraws).
function buildChart(range, w, skipReveal) {
  const n = range.length;

  const W = Math.max(220, w);
  const H = 240;
  const PAD = 8;
  const LABEL_H = 18; // room under the baseline for weekday letters
  const plotW = W - PAD * 2;
  const plotH = H - LABEL_H;
  const baselineY = plotH / 2;
  const maxBar = baselineY - 8; // headroom top/bottom

  // share one scale across both halves: the max single-side value in range.
  let maxVal = 0;
  for (const d of range) {
    if (d.more > maxVal) maxVal = d.more;
    if (d.less > maxVal) maxVal = d.less;
  }
  if (maxVal <= 0) maxVal = 1; // avoid /0; bars render as zero-height

  const slot = plotW / n;
  const barW = Math.max(3, Math.min(slot * 0.56, 22));

  const root = svg("svg", {
    class: "nudgy-chart",
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    role: "img",
    "aria-label": `Daily good vs less time over the last ${n} days`,
  });

  // baseline
  root.appendChild(
    svg("line", {
      class: "nudgy-chart-baseline",
      x1: PAD,
      y1: baselineY,
      x2: W - PAD,
      y2: baselineY,
    })
  );

  // sparse labels: every day for <=16, thinned for larger ranges
  const labelEvery = n > 16 ? Math.ceil(n / 14) : 1;

  range.forEach((d, i) => {
    const cx = PAD + slot * i + slot / 2;
    const x = cx - barW / 2;

    const upH = (d.more / maxVal) * maxBar;
    const downH = (d.less / maxVal) * maxBar;

    if (upH > 0.5) {
      const up = svg("rect", {
        class: "nudgy-bar-good",
        x: x,
        y: baselineY - upH,
        width: barW,
        height: upH,
        rx: Math.min(barW / 2, 4),
      });
      revealBar(up, i, skipReveal);
      root.appendChild(up);
    }
    if (downH > 0.5) {
      const down = svg("rect", {
        class: "nudgy-bar-less",
        x: x,
        y: baselineY,
        width: barW,
        height: downH,
        rx: Math.min(barW / 2, 4),
      });
      revealBar(down, i, skipReveal);
      root.appendChild(down);
    }

    if (i % labelEvery === 0 || i === n - 1) {
      const t = svg("text", {
        class: "nudgy-chart-label",
        x: cx,
        y: plotH + 13,
        "text-anchor": "middle",
      });
      t.textContent = weekdayInitial(d.key);
      root.appendChild(t);
    }
  });

  return root;
}

// Reveal a bar by growing it from the baseline (scaleY ~0 -> 1, with a fade).
// transform-box:fill-box + transform-origin (bottom for up-bars, top for
// down-bars) come from CSS; we only set the per-bar stagger. Disabled under
// reduced motion or on resize redraws (show static).
function revealBar(rect, index, skipReveal) {
  if (reduceMotion || skipReveal) return;
  rect.classList.add("nudgy-bar-reveal");
  rect.style.animationDelay = index * 25 + "ms";
}

// --- 5. Insight card --------------------------------------------------
function buildInsightCard(stats) {
  const card = el("section", "nudgy-card nudgy-insight nudgy-rise");
  card.style.setProperty("--nudgy-delay", "180ms");
  card.appendChild(el("h2", null, "Time reclaimed"));

  const less = weekDelta(stats, "less");
  const more = weekDelta(stats, "more");

  // do-less line — going DOWN is the win.
  const lessLine = el("div", "nudgy-insight-line");
  if (less.dir < 0) {
    lessLine.classList.add("good");
    lessLine.textContent =
      "↓ " +
      Math.round(Math.abs(less.deltaPct)) +
      "% less doomscrolling than last week 🎉";
  } else if (less.dir > 0) {
    lessLine.classList.add("warn");
    lessLine.textContent = "Let's bend that curve down 💪";
  } else {
    lessLine.classList.add("muted");
    lessLine.textContent = less.recent
      ? "Holding steady — let's nudge it down 🌙"
      : "No time-sink time this week. Lovely 🌿";
  }
  card.appendChild(lessLine);

  // do-more line — going UP is the win.
  const moreLine = el("div", "nudgy-insight-line");
  if (more.dir > 0) {
    moreLine.classList.add("good");
    moreLine.textContent =
      "↑ " +
      Math.round(Math.abs(more.deltaPct)) +
      "% more focus time than last week ✨";
  } else if (more.dir < 0) {
    moreLine.classList.add("warn");
    moreLine.textContent = "A little less focus — you've got this 💪";
  } else {
    moreLine.classList.add("muted");
    moreLine.textContent = more.recent
      ? "Steady focus — try one more good minute today 🌱"
      : "Add a little good-stuff time to get the trend going 🌱";
  }
  card.appendChild(moreLine);

  // small comparison footnote (averages)
  const foot = el("div", "nudgy-insight-foot");
  foot.appendChild(
    makeCompare("Good stuff / day", more.recent, more.prev, "good")
  );
  foot.appendChild(
    makeCompare("Less stuff / day", less.recent, less.prev, "less")
  );
  card.appendChild(foot);

  return card;
}

function makeCompare(label, recentSec, prevSec, kind) {
  const wrap = el("div", "nudgy-compare nudgy-compare-" + kind);
  wrap.appendChild(el("div", "nudgy-compare-label", label));
  const row = el("div", "nudgy-compare-row");
  row.appendChild(el("span", "nudgy-num nudgy-compare-now", fmtHM(recentSec)));
  row.appendChild(el("span", "nudgy-compare-sep", "this week"));
  wrap.appendChild(row);
  const prevRow = el("div", "nudgy-compare-prevrow");
  prevRow.appendChild(
    el("span", "nudgy-num nudgy-compare-prev", fmtHM(prevSec))
  );
  prevRow.appendChild(el("span", "nudgy-compare-prevlabel", "last week"));
  wrap.appendChild(prevRow);
  return wrap;
}

// --- 6. Empty state ---------------------------------------------------
function buildEmptyState() {
  const card = el("section", "nudgy-card nudgy-empty nudgy-rise");
  const mascot = nudgyBuildSticker("wave");
  mascot.classList.add("nudgy-empty-mascot");
  card.appendChild(mascot);
  card.appendChild(el("h2", null, "No data yet"));
  card.appendChild(
    el(
      "p",
      "nudgy-empty-text",
      "Go do something good and check back! Nudgy will start tracking your good-stuff and less-stuff time as you browse."
    )
  );
  return card;
}

// =====================================================================
// RENDER
// =====================================================================
async function render() {
  const app = document.getElementById("app");
  if (!app) return;

  let stats, state;
  try {
    [stats, state] = await Promise.all([nudgyStatsGet(), nudgyGet()]);
  } catch (_) {
    stats = {};
    state = nudgyDefaults();
  }

  const goalMinutes = state.goalMinutes || 0;
  const today = nudgyDay(stats, nudgyToday());
  const streak = nudgyStreak(stats, goalMinutes);
  // Use the shared streak-day definition so the header mascot mood always
  // agrees with nudgyStreak (both via nudgyDayMet) — no duplicated helper.
  const metToday = nudgyDayMet(today, goalMinutes);

  // keep range selection across re-renders (storage onChanged)
  const ui = { rangeDays: render._rangeDays || 14 };

  app.innerHTML = "";
  app.setAttribute("aria-busy", "false");

  app.appendChild(buildHeader(metToday, streak));

  if (!hasAnyData(stats)) {
    app.appendChild(buildEmptyState());
    return;
  }

  app.appendChild(buildTodayCard(today, goalMinutes, streak));

  const trend = buildTrendSection(stats, ui);
  app.appendChild(trend);
  // remember the chosen range for next render
  const seg = trend.querySelector(".nudgy-seg");
  if (seg)
    seg.addEventListener("click", () => {
      render._rangeDays = ui.rangeDays;
    });

  app.appendChild(buildInsightCard(stats));
}

render();

// Re-render live when tracking or config changes underneath us.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[NUDGY_STATS_KEY] || changes[NUDGY_KEY]) render();
});
