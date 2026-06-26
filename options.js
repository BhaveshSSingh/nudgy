// Nudgy — options page (full-page settings, open_in_tab). Builds the whole UI in
// JS (no inline handlers / no inline script per MV3 CSP). Everything coordinates
// through chrome.storage via state.js helpers; we live-sync with onChanged.

// Hosts our manifest statically declares (content_scripts matches +
// host_permissions). Adding a site on one of these needs no extra permission;
// anything else triggers an optional host-permission request on the add click.
const OPT_STATIC_HOSTS = [
  "youtube.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "instagram.com",
  "reddit.com",
  "tiktok.com",
];

const OPT_LEVELS = {
  whisper: {
    label: "Whisper",
    desc:
      "Whisper: the softest hello — a shy little pop-in that's easiest to ignore.",
  },
  nudge: {
    label: "Nudge",
    desc:
      "Nudge: a friendly check-in when you drift to a time-sink (the default).",
  },
  insist: {
    label: "Insist",
    desc:
      "Insist: a firmer — but still kind — pop-in for the strong urges.",
  },
};

// trash-can icon for delete buttons (stroked, inherits currentColor)
const OPT_TRASH_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/>' +
  '<path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/>' +
  '<path d="M10 11v6M14 11v6"/></svg>';

// ---- small utilities ----

let optMascot = null; // header mascot, kept so we don't rebuild it on re-render

// Normalise a free-typed host: strip protocol/path/query, drop leading "www.",
// lowercase. Falls back to simple parsing when it isn't a full URL.
function optNormalizeHost(raw) {
  let v = (raw || "").trim().toLowerCase();
  if (!v) return "";
  if (v.includes("://") || v.startsWith("//")) {
    const h = nudgyHostnameOf(v.startsWith("//") ? "https:" + v : v);
    if (h) v = h;
  }
  // strip anything after the authority and any leading slashes
  v = v.replace(/^\/+/, "").split("/")[0].split("?")[0].split("#")[0];
  v = v.replace(/^www\./, "");
  return v;
}

function optGenId() {
  return "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function optIsStatic(host) {
  return OPT_STATIC_HOSTS.includes((host || "").toLowerCase());
}

function debounce(fn, ms) {
  let t = 0;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), ms);
  };
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function flashSaved(node) {
  if (!node) return;
  node.classList.add("show");
  clearTimeout(node._t);
  node._t = setTimeout(() => node.classList.remove("show"), 1100);
}

// transient inline note under a list (e.g. permission denied)
function optSetNote(listKey, msg) {
  const host = document.getElementById("note-" + listKey);
  if (!host) return;
  host.textContent = msg || "";
  host.style.display = msg ? "" : "none";
}

// ---- build static shell once ----

function buildShell() {
  const app = document.getElementById("app");
  app.innerHTML = "";

  app.appendChild(buildHeader());
  app.appendChild(buildIntrusiveness());
  app.appendChild(buildGoal());
  app.appendChild(buildListCard("less"));
  app.appendChild(buildListCard("more"));
  app.appendChild(buildFooter());
}

function buildHeader() {
  const card = el("section", "nudgy-card opt-head");
  optMascot = nudgyBuildSticker("happy");
  card.appendChild(optMascot);
  const txt = el("div");
  const h = el("h1", null, "Nudgy settings");
  const sub = el(
    "p",
    "opt-sub",
    "Tune how gently Nudgy nudges, and which sites count. Everything saves on the spot — no accounts, all local."
  );
  txt.appendChild(h);
  txt.appendChild(sub);
  card.appendChild(txt);
  return card;
}

function buildIntrusiveness() {
  const card = el("section", "nudgy-card");
  card.appendChild(el("h2", "opt-card-title", "How pushy should Nudgy be?"));
  card.appendChild(
    el("p", "opt-help", "Pick the level that keeps you on track without being annoying.")
  );

  const seg = el("div", "nudgy-seg");
  seg.id = "seg-intrusiveness";
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-label", "Intrusiveness level");
  for (const lvl of NUDGY_INTRUSIVENESS) {
    const b = el("button", null, OPT_LEVELS[lvl].label);
    b.type = "button";
    b.dataset.level = lvl;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => onPickLevel(lvl));
    seg.appendChild(b);
  }
  card.appendChild(seg);

  const desc = el("p", "opt-level-desc");
  desc.id = "level-desc";
  card.appendChild(desc);
  return card;
}

function buildGoal() {
  const card = el("section", "nudgy-card");
  card.appendChild(el("h2", "opt-card-title", "Daily goal"));
  card.appendChild(
    el("p", "opt-help", "How much good stuff earns you a streak day.")
  );

  const row = el("div", "opt-goal-row");
  row.appendChild(el("span", "opt-goal-unit", "Aim for"));

  const input = el("input", "nudgy-input");
  input.id = "goal-input";
  input.type = "number";
  input.min = "1";
  input.step = "1";
  input.inputMode = "numeric";
  input.setAttribute("aria-label", "Daily goal in minutes");
  input.addEventListener("input", onGoalInput);
  row.appendChild(input);

  row.appendChild(el("span", "opt-goal-unit", "minutes of good stuff a day."));

  const saved = el("span", "opt-saved", "Saved");
  saved.id = "goal-saved";
  row.appendChild(saved);

  card.appendChild(row);
  return card;
}

function buildListCard(kind) {
  // kind === "less" -> Do-Less; kind === "more" -> Do-More
  const isLess = kind === "less";
  const card = el("section", "nudgy-card");
  card.appendChild(
    el("h2", "opt-card-title", isLess ? "Do-Less sites" : "Do-More sites")
  );
  card.appendChild(
    el(
      "p",
      "opt-help",
      isLess
        ? "Time-sinks Nudgy gently steers you away from."
        : "Sites worth your time — Nudgy cheers you on here, and they count toward your goal."
    )
  );

  const list = el("div", "opt-list");
  list.id = "list-" + kind;
  card.appendChild(list);

  card.appendChild(buildAddRow(kind));

  const note = el("p", "opt-note");
  note.id = "note-" + kind;
  note.style.display = "none";
  card.appendChild(note);
  return card;
}

function buildAddRow(kind) {
  const isLess = kind === "less";
  const row = el("div", "opt-addrow " + kind);

  const label = el("input", "nudgy-input");
  label.type = "text";
  label.placeholder = "Label (e.g. " + (isLess ? "YouTube" : "My course") + ")";
  label.setAttribute("aria-label", "New site label");
  label.id = "add-label-" + kind;
  row.appendChild(label);

  const host = el("input", "nudgy-input");
  host.type = "text";
  host.placeholder = "host (e.g. example.com)";
  host.setAttribute("aria-label", "New site host");
  host.id = "add-host-" + kind;
  row.appendChild(host);

  let url = null;
  if (!isLess) {
    url = el("input", "nudgy-input");
    url.type = "text";
    url.placeholder = "Open URL (optional)";
    url.setAttribute("aria-label", "New site open URL");
    url.id = "add-url-" + kind;
    row.appendChild(url);
  }

  const add = el("button", "nudgy-btn primary sm", "Add");
  add.type = "button";
  add.addEventListener("click", () => onAdd(kind));
  // Enter in any add-field triggers add too.
  const enterAdd = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onAdd(kind);
    }
  };
  label.addEventListener("keydown", enterAdd);
  host.addEventListener("keydown", enterAdd);
  if (url) url.addEventListener("keydown", enterAdd);
  row.appendChild(add);
  return row;
}

function buildFooter() {
  const card = el("section", "nudgy-card");
  card.appendChild(el("h2", "opt-card-title", "Reset"));
  card.appendChild(
    el(
      "p",
      "opt-help",
      "Start fresh. These can't be undone — Nudgy will ask once to be sure."
    )
  );

  const foot = el("div", "opt-foot");
  foot.id = "foot-actions";

  const stats = el("button", "nudgy-btn ghost", "Reset stats");
  stats.type = "button";
  stats.dataset.action = "reset-stats";
  stats.addEventListener("click", () => onResetClick("reset-stats", stats));
  foot.appendChild(stats);

  const defs = el("button", "nudgy-btn ghost", "Reset to defaults");
  defs.type = "button";
  defs.dataset.action = "reset-defaults";
  defs.addEventListener("click", () => onResetClick("reset-defaults", defs));
  foot.appendChild(defs);

  card.appendChild(foot);
  return card;
}

// ---- render (data -> DOM) ----

let optState = null;

function render(s) {
  optState = s;

  // intrusiveness segmented control + description
  const seg = document.getElementById("seg-intrusiveness");
  if (seg) {
    for (const b of seg.querySelectorAll("button")) {
      b.setAttribute(
        "aria-pressed",
        b.dataset.level === s.intrusiveness ? "true" : "false"
      );
    }
  }
  const desc = document.getElementById("level-desc");
  if (desc) renderLevelDesc(desc, s.intrusiveness);

  // goal (don't stomp the field while the user is typing in it)
  const goal = document.getElementById("goal-input");
  if (goal && document.activeElement !== goal) {
    goal.value = String(s.goalMinutes || 1);
  }

  renderList("less", s.doLess || []);
  renderList("more", s.doMore || []);
}

function renderLevelDesc(node, level) {
  const info = OPT_LEVELS[level] || OPT_LEVELS.nudge;
  // fade swap, comprehension-first
  node.style.opacity = "0";
  setTimeout(() => {
    node.innerHTML = "";
    const m = info.desc.match(/^(\S+:)([\s\S]*)$/);
    if (m) {
      node.appendChild(el("b", null, m[1]));
      node.appendChild(document.createTextNode(m[2]));
    } else {
      node.textContent = info.desc;
    }
    node.style.opacity = "1";
  }, 80);
}

function renderList(kind, items) {
  const list = document.getElementById("list-" + kind);
  if (!list) return;
  list.innerHTML = "";

  if (!items.length) {
    list.appendChild(
      el(
        "p",
        "opt-empty",
        kind === "less"
          ? "No Do-Less sites yet — add one below."
          : "No Do-More sites yet — add one below."
      )
    );
    return;
  }

  for (const entry of items) {
    list.appendChild(buildEntryRow(kind, entry));
  }
}

function buildEntryRow(kind, entry) {
  const isLess = kind === "less";
  const row = el("div", "opt-row " + kind);

  const label = el("input", "nudgy-input");
  label.type = "text";
  label.value = entry.label || "";
  label.placeholder = "Label";
  label.setAttribute("aria-label", "Label");
  label.addEventListener(
    "input",
    debounce(() => onEditEntry(kind, entry.id, "label", label.value), 400)
  );
  row.appendChild(label);

  const host = el("input", "nudgy-input");
  host.type = "text";
  host.value = entry.host || "";
  host.placeholder = "host";
  host.setAttribute("aria-label", "Host");
  // normalise + save when the user leaves the host field
  host.addEventListener("change", () =>
    onEditEntry(kind, entry.id, "host", optNormalizeHost(host.value))
  );
  row.appendChild(host);

  if (!isLess) {
    const url = el("input", "nudgy-input");
    url.type = "text";
    url.value = entry.url || "";
    url.placeholder = "Open URL (optional)";
    url.setAttribute("aria-label", "Open URL");
    url.addEventListener(
      "change",
      () => onEditEntry(kind, entry.id, "url", url.value.trim())
    );
    row.appendChild(url);
  }

  const del = el("button", "nudgy-btn opt-del");
  del.type = "button";
  del.innerHTML = OPT_TRASH_SVG;
  del.title = "Remove";
  del.setAttribute("aria-label", "Remove " + (entry.label || entry.host || "site"));
  del.addEventListener("click", () => onDelete(kind, entry.id));
  row.appendChild(del);

  return row;
}

// ---- event handlers ----

async function onPickLevel(level) {
  if (!NUDGY_INTRUSIVENESS.includes(level)) return;
  await nudgySet({ intrusiveness: level });
  // onChanged will re-render; update immediately for snappiness too
  if (optState) {
    optState.intrusiveness = level;
    render(optState);
  }
}

const onGoalInput = debounce(async function () {
  const goal = document.getElementById("goal-input");
  if (!goal) return;
  let n = parseInt(goal.value, 10);
  if (!Number.isFinite(n) || n < 1) n = 1;
  await nudgySet({ goalMinutes: n });
  flashSaved(document.getElementById("goal-saved"));
}, 500);

async function onEditEntry(kind, id, field, value) {
  const listKey = kind === "less" ? "doLess" : "doMore";
  const s = optState || (await nudgyGet());
  const arr = (s[listKey] || []).map((e) =>
    e.id === id ? { ...e, [field]: value } : e
  );
  await nudgySet({ [listKey]: arr });
}

async function onDelete(kind, id) {
  const listKey = kind === "less" ? "doLess" : "doMore";
  const s = optState || (await nudgyGet());
  const arr = (s[listKey] || []).filter((e) => e.id !== id);
  await nudgySet({ [listKey]: arr });
}

async function onAdd(kind) {
  const isLess = kind === "less";
  const listKey = isLess ? "doLess" : "doMore";

  const labelEl = document.getElementById("add-label-" + kind);
  const hostEl = document.getElementById("add-host-" + kind);
  const urlEl = isLess ? null : document.getElementById("add-url-" + kind);

  const host = optNormalizeHost(hostEl ? hostEl.value : "");
  let label = (labelEl ? labelEl.value : "").trim();
  const url = urlEl ? urlEl.value.trim() : "";

  optSetNote(kind, ""); // clear any old note

  if (!host) {
    if (hostEl) hostEl.focus();
    return; // ignore empties
  }
  if (!label) label = host; // sensible default label

  const entry = isLess
    ? { id: optGenId(), label, host }
    : { id: optGenId(), label, host, url };

  // Custom (non-static) host => request optional host permission on THIS gesture.
  // The request MUST run before any await, or the user-gesture chain is broken
  // and chrome.permissions.request throws. So fire it first, await it, then
  // read/persist state afterwards.
  const custom = !optIsStatic(host);
  let granted = !custom;
  if (custom) {
    try {
      granted = await chrome.permissions.request({
        origins: ["*://*." + host + "/*"],
      });
    } catch (_) {
      granted = false;
    }
  }

  const s = optState || (await nudgyGet());
  const arr = (s[listKey] || []).slice();

  // prevent dupes (same host already in THIS list)
  if (arr.some((e) => optNormalizeHost(e.host) === host)) {
    optSetNote(kind, host + " is already in this list.");
    return;
  }

  arr.push(entry);
  await nudgySet({ [listKey]: arr });
  if (!granted) {
    optSetNote(
      kind,
      "Nudgy can't appear on " +
        host +
        " without permission — re-add to grant it."
    );
  }

  // clear the add inputs for the next entry
  if (labelEl) labelEl.value = "";
  if (hostEl) hostEl.value = "";
  if (urlEl) urlEl.value = "";
  if (labelEl) labelEl.focus();
}

// ---- footer resets (in-page confirm strip) ----

function onResetClick(action, btn) {
  const foot = document.getElementById("foot-actions");
  if (!foot || foot.querySelector(".opt-confirm")) return; // one confirm at a time

  const strip = el("div", "opt-confirm");
  strip.appendChild(
    el(
      "span",
      "opt-confirm-q",
      action === "reset-stats"
        ? "Clear all stats? This can't be undone."
        : "Reset all settings to defaults?"
    )
  );

  const yes = el(
    "button",
    "nudgy-btn " + (action === "reset-defaults" ? "primary" : "good") + " sm",
    "Yes, reset"
  );
  yes.type = "button";
  yes.addEventListener("click", async () => {
    if (action === "reset-stats") await doResetStats();
    else await doResetDefaults();
    strip.remove();
  });

  const no = el("button", "nudgy-btn ghost sm", "Cancel");
  no.type = "button";
  no.addEventListener("click", () => strip.remove());

  strip.appendChild(yes);
  strip.appendChild(no);
  foot.appendChild(strip);
}

async function doResetStats() {
  await chrome.storage.local.set({ [NUDGY_STATS_KEY]: {} });
}

async function doResetDefaults() {
  const fresh = { date: nudgyToday(), ...nudgyDefaults() };
  await chrome.storage.local.set({ [NUDGY_KEY]: fresh });
  // render picks up via onChanged; refresh local copy + inputs now too
  optState = fresh;
  render(fresh);
}

// ---- live sync ----

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes[NUDGY_KEY] && changes[NUDGY_KEY].newValue) {
    render(changes[NUDGY_KEY].newValue);
  }
  // NUDGY_STATS_KEY changes don't affect this page's controls; nothing to do.
});

// ---- boot ----

async function boot() {
  buildShell();
  const s = await nudgyGet();
  render(s);
}

document.addEventListener("DOMContentLoaded", boot);
