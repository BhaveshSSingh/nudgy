// Nudgy — service worker (classic worker; importScripts works).
// Responsibilities:
//   1. TIME TRACKING — accrue do-less / do-more seconds into NUDGY_STATS_KEY,
//      using a live session in chrome.storage.session.
//   2. BADGE — keep the toolbar badge in sync with snooze / current category.
//   3. DYNAMIC REGISTRATION — inject our content script on user-added custom
//      sites that aren't in the static manifest list.
//   4. MESSAGES — handle {type:"nudgy-open-options"}.
//
// Everything is guarded defensively so the worker never throws unhandled.
importScripts("state.js");

// Hosts already declared statically in manifest.json (content_scripts matches +
// host_permissions). These are auto-injected, so we must NEVER dynamically
// register them too (that would double-inject the content script).
const STATIC = [
  "youtube.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "instagram.com",
  "reddit.com",
  "tiktok.com",
];

const ALARM_NAME = "nudgy-tick";
const CONTENT_JS = ["state.js", "mascot.js", "block.js"];
const CONTENT_CSS = ["theme.css", "mascot.css", "block.css"];

// ---------------------------------------------------------------------------
// session helpers (chrome.storage.session — background only)
// ---------------------------------------------------------------------------
async function getSession() {
  try {
    const r = await chrome.storage.session.get(NUDGY_SESSION_KEY);
    return r[NUDGY_SESSION_KEY] || { cat: null, since: 0 };
  } catch (_) {
    return { cat: null, since: 0 };
  }
}
async function setSession(s) {
  try {
    await chrome.storage.session.set({ [NUDGY_SESSION_KEY]: s });
  } catch (_) {
    /* non-fatal */
  }
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

// ---------------------------------------------------------------------------
// TIME TRACKING
// ---------------------------------------------------------------------------

// Flush whatever time has elapsed since `session.since` into today's stats,
// capped at 75s per flush so a sleeping worker can't over-count.
async function accrue() {
  try {
    const session = await getSession();
    if ((session.cat === "less" || session.cat === "more") && session.since) {
      const elapsed = clamp((Date.now() - session.since) / 1000, 0, 75);
      if (elapsed > 0) await nudgyStatsAdd(session.cat, elapsed);
    }
    session.since = Date.now();
    await setSession(session);
  } catch (_) {
    /* non-fatal */
  }
}

// What is the user actively looking at right now? "less" | "more" | null.
// Unfocused window or idle/locked machine => null (don't count background time).
async function currentCategory() {
  try {
    let win;
    try {
      win = await chrome.windows.getLastFocused();
    } catch (_) {
      return null;
    }
    if (!win || !win.focused) return null;

    try {
      const idle = await chrome.idle.queryState(60);
      if (idle !== "active") return null;
    } catch (_) {
      /* if idle API unavailable, fall through and try to categorize */
    }

    let tabs = [];
    try {
      tabs = await chrome.tabs.query({ active: true, windowId: win.id });
    } catch (_) {
      return null;
    }
    const tab = tabs && tabs[0];
    if (!tab || !tab.url) return null;

    const s = await nudgyGet();
    const hostname = nudgyHostnameOf(tab.url);
    const hit = nudgyCategorize(hostname, s);
    return hit ? hit.cat : null;
  } catch (_) {
    return null;
  }
}

// Flush prior time, re-evaluate what's on screen, start a fresh interval, badge.
async function retarget() {
  try {
    await accrue();
    const cat = await currentCategory();
    await setSession({ cat, since: Date.now() });
    await refreshBadge(cat);
  } catch (_) {
    /* non-fatal */
  }
}

// Periodic flush so long, uninterrupted sessions still get counted (~1/min).
async function tick() {
  try {
    await accrue();
    const session = await getSession();
    await refreshBadge(session.cat);
  } catch (_) {
    /* non-fatal */
  }
}

// ---------------------------------------------------------------------------
// BADGE
// ---------------------------------------------------------------------------
async function refreshBadge(cat) {
  try {
    let s = null;
    try {
      s = await nudgyGet();
    } catch (_) {
      s = null;
    }
    const snoozed = nudgyIsSnoozed(s);

    if (snoozed) {
      try {
        await chrome.action.setBadgeText({ text: "z" });
        await chrome.action.setBadgeBackgroundColor({ color: "#ffb13d" });
      } catch (_) {
        /* non-fatal */
      }
      await setTitle("Nudgy is napping — tap to wake");
      return;
    }

    if (cat === "more") {
      // green "doing great" dot — empty text, just the happy green background
      try {
        await chrome.action.setBadgeText({ text: " " });
        await chrome.action.setBadgeBackgroundColor({ color: "#45cf9b" });
      } catch (_) {
        /* non-fatal */
      }
      await setTitle("Nice focus — Nudgy is happy");
      return;
    }

    // less / null: no badge text
    try {
      await chrome.action.setBadgeText({ text: "" });
    } catch (_) {
      /* non-fatal */
    }
    if (cat === "less") {
      await setTitle("Nudgy noticed a Do-Less site");
    } else {
      await setTitle("Nudgy");
    }
  } catch (_) {
    /* non-fatal */
  }
}

async function setTitle(title) {
  try {
    await chrome.action.setTitle({ title });
  } catch (_) {
    /* non-fatal */
  }
}

// ---------------------------------------------------------------------------
// DYNAMIC CONTENT-SCRIPT REGISTRATION (user-added custom sites)
// ---------------------------------------------------------------------------
function dynIdFor(host) {
  return "nudgy-" + host;
}

async function syncDynamic() {
  if (!chrome.scripting || !chrome.scripting.getRegisteredContentScripts) return;

  let s;
  try {
    s = await nudgyGet();
  } catch (_) {
    return;
  }

  // Collect candidate custom hosts (in config but NOT static).
  const candidates = new Set();
  for (const e of (s.doLess || []).concat(s.doMore || [])) {
    const host = e && e.host ? String(e.host).toLowerCase() : "";
    // Skip exact static hosts AND their subdomains: the static manifest match
    // `*://*.<static>/*` already covers e.g. music.youtube.com, so dynamically
    // registering it too would double-inject the content script.
    if (host && !STATIC.some((st) => host === st || host.endsWith("." + st)))
      candidates.add(host);
  }

  // Keep only hosts we actually have permission for.
  const wanted = new Set();
  for (const host of candidates) {
    const origins = ["*://*." + host + "/*"];
    try {
      const ok = await chrome.permissions.contains({ origins });
      if (ok) wanted.add(host);
    } catch (_) {
      /* skip this host */
    }
  }

  // Diff against currently registered dynamic scripts.
  let registered = [];
  try {
    registered = await chrome.scripting.getRegisteredContentScripts();
  } catch (_) {
    registered = [];
  }
  const existingIds = new Set(
    (registered || []).map((r) => r.id).filter(Boolean)
  );

  // Unregister Nudgy dynamic scripts no longer wanted.
  const toUnregister = [];
  for (const r of registered || []) {
    if (!r || !r.id) continue;
    if (!r.id.startsWith("nudgy-")) continue;
    const host = r.id.slice("nudgy-".length);
    if (!wanted.has(host)) toUnregister.push(r.id);
  }
  if (toUnregister.length) {
    try {
      await chrome.scripting.unregisterContentScripts({ ids: toUnregister });
    } catch (_) {
      /* non-fatal */
    }
  }

  // Register wanted hosts that aren't registered yet.
  const toRegister = [];
  for (const host of wanted) {
    const id = dynIdFor(host);
    if (existingIds.has(id)) continue;
    toRegister.push({
      id,
      js: CONTENT_JS.slice(),
      css: CONTENT_CSS.slice(),
      matches: ["*://*." + host + "/*"],
      runAt: "document_start",
      allFrames: false,
    });
  }
  for (const script of toRegister) {
    try {
      await chrome.scripting.registerContentScripts([script]);
    } catch (_) {
      /* non-fatal — e.g. permission revoked mid-flight */
    }
  }
}

// ---------------------------------------------------------------------------
// WIRING
// ---------------------------------------------------------------------------
function ensureAlarm() {
  try {
    chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 });
  } catch (_) {
    /* non-fatal */
  }
}
function setIdleInterval() {
  try {
    chrome.idle.setDetectionInterval(60);
  } catch (_) {
    /* non-fatal */
  }
}

async function init() {
  ensureAlarm();
  setIdleInterval();
  await refreshBadge(null);
  await syncDynamic();
  await retarget();
}

// --- tab / window / idle events => retarget ---
try {
  chrome.tabs.onActivated.addListener(() => {
    retarget();
  });
} catch (_) {
  /* non-fatal */
}
try {
  chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
    if (changeInfo && (changeInfo.status === "complete" || changeInfo.url)) {
      retarget();
    }
  });
} catch (_) {
  /* non-fatal */
}
try {
  chrome.windows.onFocusChanged.addListener(() => {
    retarget();
  });
} catch (_) {
  /* non-fatal */
}
try {
  chrome.idle.onStateChanged.addListener(() => {
    retarget();
  });
} catch (_) {
  /* non-fatal */
}

// --- periodic tick ---
try {
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm && alarm.name === ALARM_NAME) tick();
  });
} catch (_) {
  /* non-fatal */
}

// --- config changes => badge + dynamic sync ---
try {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes[NUDGY_KEY]) {
      // re-evaluate current category for the badge + (un)register custom sites
      retarget();
      syncDynamic();
    }
  });
} catch (_) {
  /* non-fatal */
}

// --- lifecycle ---
try {
  chrome.runtime.onInstalled.addListener(() => {
    init();
  });
} catch (_) {
  /* non-fatal */
}
try {
  chrome.runtime.onStartup.addListener(() => {
    init();
  });
} catch (_) {
  /* non-fatal */
}

// --- the one allowed message ---
try {
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "nudgy-open-options") {
      try {
        chrome.runtime.openOptionsPage();
      } catch (_) {
        /* non-fatal */
      }
    }
    return false; // no async response
  });
} catch (_) {
  /* non-fatal */
}

// Run init on worker spin-up too (covers the case where the worker is revived
// without onInstalled/onStartup firing).
init();
