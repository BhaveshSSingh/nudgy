// Nudgy the mascot — one cute SVG character with four moods. Shared by the
// in-page island (block.js) and our pages (popup/options/stats). Builds DOM
// only; all styling + animation lives in mascot.css.
//
//   const m = nudgyBuildMascot("idle");   // returns a <div class="nudgy-mascot">
//   m.setMood("cheer");                    // idle | nudge | cheer | sleep
//
// Moods: idle (gentle bob + blink), nudge (worried, wiggles — "psst…"),
//        cheer (happy hop, cheeks, sparkles), sleep (snoozed — breathing + zzz).

const NUDGY_MOODS = ["idle", "nudge", "cheer", "sleep"];

const NUDGY_MASCOT_SVG = `
<svg class="nm-svg" viewBox="0 0 120 120" role="img" aria-label="Nudgy" xmlns="http://www.w3.org/2000/svg">
  <title>Nudgy</title>
  <defs>
    <radialGradient id="nmBody" cx="38%" cy="30%" r="82%">
      <stop offset="0%" stop-color="#aeb2ff"/>
      <stop offset="55%" stop-color="#8b8bff"/>
      <stop offset="100%" stop-color="#6f6cff"/>
    </radialGradient>
    <radialGradient id="nmCheek" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ff9ec0"/>
      <stop offset="100%" stop-color="#ff9ec0" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <ellipse class="nm-shadow" cx="60" cy="107" rx="30" ry="6"/>

  <g class="nm-char">
    <ellipse class="nm-foot" cx="49" cy="99" rx="9" ry="6"/>
    <ellipse class="nm-foot" cx="71" cy="99" rx="9" ry="6"/>

    <path class="nm-body" d="M60 15 C84 15 94 33 94 58 C94 84 80 99 60 99 C40 99 26 84 26 58 C26 33 36 15 60 15 Z"/>
    <ellipse class="nm-gloss" cx="47" cy="39" rx="16" ry="11"/>
    <path class="nm-tuft" d="M60 15 C57 7 65 4 67 11" fill="none" stroke-width="4" stroke-linecap="round"/>

    <path class="nm-arm nm-arm-l" d="M28 63 q-11 2 -13 13" fill="none" stroke-width="7" stroke-linecap="round"/>
    <path class="nm-arm nm-arm-r" d="M92 63 q11 2 13 13" fill="none" stroke-width="7" stroke-linecap="round"/>

    <g class="nm-cheeks">
      <circle cx="40" cy="73" r="7" fill="url(#nmCheek)"/>
      <circle cx="80" cy="73" r="7" fill="url(#nmCheek)"/>
    </g>

    <g class="nm-brows">
      <line x1="38" y1="49" x2="51" y2="52"/>
      <line x1="82" y1="49" x2="69" y2="52"/>
    </g>

    <g class="nm-eyes">
      <g class="nm-eyes-open">
        <g transform="translate(45,60)">
          <ellipse rx="6.5" ry="8" fill="#fff"/>
          <circle cy="1.5" r="4" fill="#2c2a3a"/>
          <circle cx="-1.6" cy="-1.4" r="1.7" fill="#fff"/>
        </g>
        <g transform="translate(75,60)">
          <ellipse rx="6.5" ry="8" fill="#fff"/>
          <circle cy="1.5" r="4" fill="#2c2a3a"/>
          <circle cx="-1.6" cy="-1.4" r="1.7" fill="#fff"/>
        </g>
      </g>
      <g class="nm-eyes-happy">
        <path d="M38 62 Q45 54 52 62"/>
        <path d="M68 62 Q75 54 82 62"/>
      </g>
      <g class="nm-eyes-sleep">
        <path d="M38 60 Q45 65 52 60"/>
        <path d="M68 60 Q75 65 82 60"/>
      </g>
    </g>

    <g class="nm-mouth">
      <path class="nm-mouth-soft"  d="M53 78 Q60 83 67 78"/>
      <path class="nm-mouth-smile" d="M49 76 Q60 90 71 76"/>
      <path class="nm-mouth-frown" d="M53 82 Q60 76 67 82"/>
    </g>
  </g>

  <g class="nm-sparkles">
    <path class="nm-spark s1" d="M22 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z"/>
    <path class="nm-spark s2" d="M99 25 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 z"/>
    <path class="nm-spark s3" d="M97 71 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4 z"/>
  </g>

  <g class="nm-zzz">
    <text class="z1" x="80" y="42">z</text>
    <text class="z2" x="89" y="31">z</text>
    <text class="z3" x="99" y="22">z</text>
  </g>
</svg>`;

function nudgyBuildMascot(mood) {
  const el = document.createElement("div");
  el.className = "nudgy-mascot";
  el.innerHTML = NUDGY_MASCOT_SVG;
  el.setMood = function (m) {
    if (!NUDGY_MOODS.includes(m)) m = "idle";
    for (const x of NUDGY_MOODS) el.classList.toggle("mood-" + x, x === m);
    el.dataset.mood = m;
  };
  el.setMood(NUDGY_MOODS.includes(mood) ? mood : "idle");
  return el;
}

if (typeof self !== "undefined") self.nudgyBuildMascot = nudgyBuildMascot;
