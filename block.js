// Nudgy — the in-page "island". Loaded after state.js + stickers.js, at
// document_start. Everything lives under #nudgy-root on documentElement.
//
// Philosophy: Nudgy is NOT constantly on screen. It pops in briefly to give a
// small reinforcement and then leaves on its own (≤5s):
//   • Do-More site  -> positive reinforcement (a cheer + a kind word).
//   • Do-Less site  -> gentle negative reinforcement (a soft nudge).
// After each appearance it stays away for an escalating gap (15m → 60m → 90m →
// 100m → …, per category, reset daily), so it never nags. A ✕ dismisses the
// current pop early. Snooze (from the popup) suppresses it entirely.
//
// Coordinates through chrome.storage; re-checks on storage changes, SPA route
// changes, tab-visibility changes, and a 1s heartbeat.

(function () {
  "use strict";

  const ROOT_ID = "nudgy-root";
  const PULSE_MS = 5000; // how long a pop stays before it leaves (≤5s)

  const MORE_MSGS = [
    "Nice — keep going ✨",
    "Love to see it 💪",
    "This is the good stuff 🌿",
    "Proud of you 🌟",
    "Yes — more of this 🙌",
    "You're on it 🔥",
  ];
  const LESS_MSGS = [
    "psst… maybe enough for now? 💜",
    "a tiny nudge — your call 🌱",
    "you wanted less of this",
    "ready to switch when you are",
    "just checking in 👀",
  ];

  let state = null;
  let toastEl = null;
  let hideTimer = null;
  let heartbeat = null;
  let lastHref = location.href;

  // ---- root / utils -------------------------------------------------------
  function getRoot() {
    let root = document.getElementById(ROOT_ID);
    if (!root) {
      root = document.createElement("div");
      root.id = ROOT_ID;
      document.documentElement.appendChild(root);
    } else if (root.parentNode !== document.documentElement) {
      document.documentElement.appendChild(root);
    }
    return root;
  }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function reducedMotion() {
    return !!(
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }
  function currentCategory() {
    const c = nudgyCategorize(location.hostname, state);
    return c ? c.cat : null;
  }
  function clearHideTimer() {
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  // ---- the ephemeral pop --------------------------------------------------
  function pulseFor(cat) {
    const p = (state && state.pulse && state.pulse[cat]) || { i: 0, next: 0 };
    return { i: p.i || 0, next: p.next || 0 };
  }

  function pickMsg(cat) {
    const arr = cat === "more" ? MORE_MSGS : LESS_MSGS;
    return arr[pulseFor(cat).i % arr.length];
  }

  function stickerFor(cat) {
    const host = location.hostname;
    return cat === "more"
      ? nudgyCheerSticker(host)
      : nudgyNudgeSticker((state && state.intrusiveness) || "nudge", host);
  }

  function buildToast(cat) {
    const root = getRoot();
    const t = el("div", "nudgy-toast nudgy-toast-" + cat);
    t.setAttribute("role", "status");
    t.setAttribute("aria-live", "polite");

    const m = nudgyBuildSticker(stickerFor(cat));
    m.classList.add("nudgy-toast-mascot");
    m.setAttribute("aria-hidden", "true");

    const msg = el("div", "nudgy-toast-msg", pickMsg(cat));

    const x = el("button", "nudgy-toast-x", "×");
    x.type = "button";
    x.setAttribute("aria-label", "Dismiss Nudgy");
    x.addEventListener("click", hidePulse);

    t.appendChild(m);
    t.appendChild(msg);
    t.appendChild(x);
    root.appendChild(t);
    toastEl = t;

    // enter
    if (reducedMotion()) {
      t.style.opacity = "0";
      requestAnimationFrame(() => t.classList.add("on"));
    } else {
      void t.offsetWidth; // commit start state
      requestAnimationFrame(() => t && t.classList.add("on"));
    }
  }

  function hidePulse() {
    clearHideTimer();
    const t = toastEl;
    toastEl = null;
    if (!t) return;
    if (reducedMotion()) {
      t.remove();
      return;
    }
    t.classList.remove("on");
    t.classList.add("out");
    let done = false;
    const fin = () => {
      if (done) return;
      done = true;
      t.remove();
    };
    t.addEventListener("transitionend", fin, { once: true });
    setTimeout(fin, 360);
  }

  function showPulse(cat) {
    buildToast(cat);
    clearHideTimer();
    hideTimer = setTimeout(hidePulse, PULSE_MS);

    // advance the per-category schedule (optimistic in-memory + persist)
    const cur = pulseFor(cat);
    const nextPulse = {
      more: pulseFor("more"),
      less: pulseFor("less"),
    };
    nextPulse[cat] = { i: cur.i + 1, next: Date.now() + nudgyPulseGapMs(cur.i) };
    if (state) state.pulse = nextPulse;
    nudgySet({ pulse: nextPulse }).catch(() => {});
  }

  // Single decision point: should a pop be on screen right now?
  function maybeShow() {
    const cat = currentCategory();
    if (!cat || !state) {
      hidePulse();
      return;
    }
    if (nudgyIsSnoozed(state)) {
      hidePulse();
      return;
    }
    if (document.hidden) return; // only reinforce when the tab is actually visible
    if (toastEl) return; // one at a time; let the current pop finish
    if (Date.now() >= pulseFor(cat).next) showPulse(cat);
  }

  // ---- data + lifecycle ---------------------------------------------------
  async function reload() {
    try {
      state = await nudgyGet();
    } catch (_) {
      return; // extension context invalidated — bail quietly
    }
    maybeShow();
  }

  function onStorageChanged(changes, area) {
    if (area === "local" && changes[NUDGY_KEY]) reload();
  }

  function tick() {
    if (location.href !== lastHref) {
      lastHref = location.href;
      hidePulse(); // new pageview — drop any current pop
      reload();
      return;
    }
    maybeShow(); // fires when a category becomes due, or after snooze ends
  }

  function start() {
    reload();
    try {
      chrome.storage.onChanged.addListener(onStorageChanged);
    } catch (_) {}
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) maybeShow();
    });
    heartbeat = setInterval(tick, 1000);
  }

  start();
})();
