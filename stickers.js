// Nudgy sticker pack — one consistent character, lots of swappable parts,
// composed into ~40 named expressions. Pure-string assembly so it runs in the
// browser (gallery, extension surfaces) AND in Node (export to files).
//
//   nudgyStickerNames()                 -> ["happy","love",...]
//   NUDGY_STICKERS[name]                -> recipe {label, group, ...}
//   nudgyStickerSVG(name)               -> "<svg class=ns-svg>…</svg>" (for stickers.css)
//   nudgyStickerStandaloneSVG(name)     -> self-contained animated <svg> (for export)
//   nudgyBuildSticker(name)             -> <div class="nudgy-sticker anim-…"> (browser only)

/* ----------------------------------------------------------------- palette */
var NSC = {
  body: "#8888ff",
  bodyDeep: "#6f6cff",
  arm: "#7b7bff",
  ink: "#2c2a3a",
  brow: "#3a2f7a",
  pink: "#ff7aa8",
  gold: "#ffcf5d",
  goldDeep: "#f0a500",
  good: "#45cf9b",
  blue: "#7ec8ff",
  mouthIn: "#3a2030",
  red: "#ff5d5d",
  muted: "#9a97b5",
};

/* ------------------------------------------------------------- base & face */
var NS_SHADOW =
  '<ellipse class="ns-shadow" cx="60" cy="107" rx="30" ry="6" fill="rgba(70,50,130,.16)"/>';

var NS_BODY =
  '<ellipse cx="49" cy="99" rx="9" ry="6" fill="' + NSC.bodyDeep + '"/>' +
  '<ellipse cx="71" cy="99" rx="9" ry="6" fill="' + NSC.bodyDeep + '"/>' +
  '<path d="M60 15 C84 15 94 33 94 58 C94 84 80 99 60 99 C40 99 26 84 26 58 C26 33 36 15 60 15 Z" fill="' + NSC.body + '"/>' +
  '<ellipse cx="60" cy="86" rx="30" ry="12" fill="' + NSC.bodyDeep + '" opacity=".22"/>' +
  '<ellipse cx="47" cy="39" rx="16" ry="11" fill="#ffffff" opacity=".22"/>' +
  '<path d="M60 15 C57 7 65 4 67 11" fill="none" stroke="' + NSC.bodyDeep + '" stroke-width="4" stroke-linecap="round"/>';

var ARMS = {
  rest:
    '<path d="M28 64 q-10 3 -12 12" fill="none" stroke="' + NSC.arm + '" stroke-width="7" stroke-linecap="round"/>' +
    '<path d="M92 64 q10 3 12 12" fill="none" stroke="' + NSC.arm + '" stroke-width="7" stroke-linecap="round"/>',
  cheer:
    '<path d="M30 60 q-12 -6 -10 -18" fill="none" stroke="' + NSC.arm + '" stroke-width="7" stroke-linecap="round"/>' +
    '<path d="M90 60 q12 -6 10 -18" fill="none" stroke="' + NSC.arm + '" stroke-width="7" stroke-linecap="round"/>' +
    '<circle cx="19" cy="41" r="4.5" fill="' + NSC.arm + '"/><circle cx="101" cy="41" r="4.5" fill="' + NSC.arm + '"/>',
  wave:
    '<path d="M28 64 q-10 3 -12 12" fill="none" stroke="' + NSC.arm + '" stroke-width="7" stroke-linecap="round"/>' +
    '<path d="M90 60 q13 -4 11 -17" fill="none" stroke="' + NSC.arm + '" stroke-width="7" stroke-linecap="round"/>' +
    '<circle cx="102" cy="42" r="4.5" fill="' + NSC.arm + '"/>',
  hug:
    '<path d="M30 66 q-4 10 6 13" fill="none" stroke="' + NSC.arm + '" stroke-width="7" stroke-linecap="round"/>' +
    '<path d="M90 66 q4 10 -6 13" fill="none" stroke="' + NSC.arm + '" stroke-width="7" stroke-linecap="round"/>',
};

// eyes centred on (45,60) and (75,60)
var EYES = {
  none: "",
  open:
    '<g fill="' + NSC.ink + '">' +
    '<g transform="translate(45,60)"><ellipse rx="6.5" ry="8" fill="#fff"/><circle cy="1.5" r="4"/><circle cx="-1.6" cy="-1.4" r="1.7" fill="#fff"/></g>' +
    '<g transform="translate(75,60)"><ellipse rx="6.5" ry="8" fill="#fff"/><circle cy="1.5" r="4"/><circle cx="-1.6" cy="-1.4" r="1.7" fill="#fff"/></g></g>',
  wide:
    '<g fill="' + NSC.ink + '">' +
    '<g transform="translate(45,59)"><ellipse rx="7.6" ry="9.6" fill="#fff"/><circle cy="1" r="3.2"/><circle cx="-1.9" cy="-2" r="1.8" fill="#fff"/></g>' +
    '<g transform="translate(75,59)"><ellipse rx="7.6" ry="9.6" fill="#fff"/><circle cy="1" r="3.2"/><circle cx="-1.9" cy="-2" r="1.8" fill="#fff"/></g></g>',
  happy:
    '<g fill="none" stroke="' + NSC.ink + '" stroke-width="3.4" stroke-linecap="round">' +
    '<path d="M38 62 Q45 54 52 62"/><path d="M68 62 Q75 54 82 62"/></g>',
  sleepy:
    '<g fill="none" stroke="' + NSC.ink + '" stroke-width="3.4" stroke-linecap="round">' +
    '<path d="M38 60 Q45 65 52 60"/><path d="M68 60 Q75 65 82 60"/></g>',
  wink:
    '<path d="M38 61 Q45 54 52 61" fill="none" stroke="' + NSC.ink + '" stroke-width="3.4" stroke-linecap="round"/>' +
    '<g transform="translate(75,60)" fill="' + NSC.ink + '"><ellipse rx="6.5" ry="8" fill="#fff"/><circle cy="1.5" r="4"/><circle cx="-1.6" cy="-1.4" r="1.7" fill="#fff"/></g>',
  determined:
    '<g fill="' + NSC.ink + '">' +
    '<path d="M37 61 Q45 56 53 61 Q45 64 37 61 Z" fill="#fff"/><circle cx="45" cy="60.5" r="3.2"/>' +
    '<path d="M67 61 Q75 56 83 61 Q75 64 67 61 Z" fill="#fff"/><circle cx="75" cy="60.5" r="3.2"/></g>',
  side:
    '<g fill="' + NSC.ink + '">' +
    '<g transform="translate(45,60)"><ellipse rx="6.5" ry="8" fill="#fff"/><circle cx="2" cy="1.5" r="4"/><circle cx="0.5" cy="-1.4" r="1.5" fill="#fff"/></g>' +
    '<g transform="translate(75,60)"><ellipse rx="6.5" ry="8" fill="#fff"/><circle cx="2" cy="1.5" r="4"/><circle cx="0.5" cy="-1.4" r="1.5" fill="#fff"/></g></g>',
  love:
    '<g fill="' + NSC.pink + '">' +
    '<g transform="translate(45,60) scale(.95)"><path d="M0 -2.6 C -2 -6 -7 -4.6 -7 -0.6 C -7 2.4 -3 5 0 7 C 3 5 7 2.4 7 -0.6 C 7 -4.6 2 -6 0 -2.6 Z"/></g>' +
    '<g transform="translate(75,60) scale(.95)"><path d="M0 -2.6 C -2 -6 -7 -4.6 -7 -0.6 C -7 2.4 -3 5 0 7 C 3 5 7 2.4 7 -0.6 C 7 -4.6 2 -6 0 -2.6 Z"/></g></g>',
  star:
    '<g fill="' + NSC.gold + '" stroke="' + NSC.goldDeep + '" stroke-width="1">' +
    '<g transform="translate(45,60)"><path d="M0 -7 L1.7 -2.2 L7 -2.2 L2.7 1 L4.3 6 L0 3 L-4.3 6 L-2.7 1 L-7 -2.2 L-1.7 -2.2 Z"/></g>' +
    '<g transform="translate(75,60)"><path d="M0 -7 L1.7 -2.2 L7 -2.2 L2.7 1 L4.3 6 L0 3 L-4.3 6 L-2.7 1 L-7 -2.2 L-1.7 -2.2 Z"/></g></g>',
  cry:
    '<g fill="none" stroke="' + NSC.ink + '" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M38 56 L51 60 L38 64"/><path d="M82 56 L69 60 L82 64"/></g>',
  sad:
    '<g fill="' + NSC.ink + '">' +
    '<g transform="translate(45,62)"><ellipse rx="6" ry="7" fill="#fff"/><circle cy="2" r="3.6"/><circle cx="-1.4" cy="-0.8" r="1.6" fill="#fff"/></g>' +
    '<g transform="translate(75,62)"><ellipse rx="6" ry="7" fill="#fff"/><circle cy="2" r="3.6"/><circle cx="-1.4" cy="-0.8" r="1.6" fill="#fff"/></g></g>',
};

var BROWS = {
  worried:
    '<g stroke="' + NSC.brow + '" stroke-width="3" stroke-linecap="round" fill="none">' +
    '<path d="M39 50 Q44 47 50 50"/><path d="M81 50 Q76 47 70 50"/></g>',
  angry:
    '<g stroke="' + NSC.brow + '" stroke-width="3.2" stroke-linecap="round">' +
    '<line x1="38" y1="48" x2="51" y2="53"/><line x1="82" y1="48" x2="69" y2="53"/></g>',
  raised:
    '<g stroke="' + NSC.brow + '" stroke-width="3" stroke-linecap="round" fill="none">' +
    '<path d="M39 46 Q45 44 51 46"/><path d="M69 46 Q75 44 81 46"/></g>',
};

// mouth around (60,80)
var MOUTHS = {
  soft: '<path d="M53 78 Q60 83 67 78" fill="none" stroke="' + NSC.ink + '" stroke-width="3.2" stroke-linecap="round"/>',
  smile: '<path d="M50 77 Q60 90 70 77" fill="none" stroke="' + NSC.ink + '" stroke-width="3.2" stroke-linecap="round"/>',
  big:
    '<path d="M51 79 Q60 77 69 79 Q66 91 60 91 Q54 91 51 79 Z" fill="' + NSC.mouthIn + '"/>' +
    '<path d="M55 87 Q60 91 65 87 Z" fill="' + NSC.pink + '"/>',
  grin:
    '<path d="M50 78 Q60 89 70 78 Z" fill="#fff" stroke="' + NSC.ink + '" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M52.5 80 H67.5" stroke="' + NSC.ink + '" stroke-width="1.6"/>',
  frown: '<path d="M53 83 Q60 76 67 83" fill="none" stroke="' + NSC.ink + '" stroke-width="3.2" stroke-linecap="round"/>',
  openO: '<ellipse cx="60" cy="81" rx="4" ry="5" fill="' + NSC.mouthIn + '"/>',
  gasp: '<ellipse cx="60" cy="82" rx="3.6" ry="5.6" fill="' + NSC.mouthIn + '"/>',
  flat: '<path d="M54 80 H66" fill="none" stroke="' + NSC.ink + '" stroke-width="3.2" stroke-linecap="round"/>',
  wavy: '<path d="M51 81 q3 -3 6 0 q3 3 6 0 q3 -3 6 0" fill="none" stroke="' + NSC.ink + '" stroke-width="3" stroke-linecap="round"/>',
  cat: '<path d="M53 79 Q57 84 60 79 Q63 84 67 79" fill="none" stroke="' + NSC.ink + '" stroke-width="3" stroke-linecap="round"/>',
  tongue:
    '<path d="M52 78 Q60 88 68 78" fill="none" stroke="' + NSC.ink + '" stroke-width="3.2" stroke-linecap="round"/>' +
    '<path d="M58 83 q2.5 6 5 1 q0 4 -2.5 4 q-2.5 0 -2.5 -5 z" fill="' + NSC.pink + '"/>',
  kiss: '<ellipse cx="60" cy="81" rx="3" ry="3.6" fill="' + NSC.pink + '"/>',
};

var BLUSH =
  '<g fill="' + NSC.pink + '" opacity=".5"><ellipse cx="37" cy="74" rx="6" ry="3.6"/><ellipse cx="83" cy="74" rx="6" ry="3.6"/></g>';
var BLUSH_HOT =
  '<g fill="' + NSC.pink + '" opacity=".7"><ellipse cx="36" cy="75" rx="7" ry="4.2"/><ellipse cx="84" cy="75" rx="7" ry="4.2"/></g>';

/* ------------------------------------------------------------- accessories */
var ACCESSORIES = {
  sunglasses:
    '<g fill="' + NSC.ink + '"><rect x="33" y="55" width="19" height="10" rx="4.5"/><rect x="68" y="55" width="19" height="10" rx="4.5"/><rect x="51" y="57" width="18" height="3.4"/></g>' +
    '<g stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".7"><path d="M37 58 L41 58"/><path d="M72 58 L76 58"/></g>',
  glasses:
    '<g fill="none" stroke="' + NSC.ink + '" stroke-width="2.4"><circle cx="45" cy="60" r="9.5"/><circle cx="75" cy="60" r="9.5"/><path d="M54.5 60 H65.5"/><path d="M35.5 58 L29 55"/><path d="M84.5 58 L91 55"/></g>',
  partyHat:
    '<g transform="rotate(8 60 18)"><path d="M60 -6 L49 22 L71 22 Z" fill="' + NSC.pink + '"/>' +
    '<path d="M52.5 14 H67.5 M54.5 7 H65.5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="60" cy="-7" r="3.6" fill="' + NSC.gold + '"/></g>',
  gradCap:
    '<g fill="' + NSC.ink + '"><rect x="48" y="13" width="24" height="6.5" rx="2"/><path d="M39 13 L60 6 L81 13 L60 20 Z"/></g>' +
    '<path d="M81 13 V21" stroke="' + NSC.ink + '" stroke-width="1.5"/><circle cx="81" cy="22.5" r="2.4" fill="' + NSC.gold + '"/>',
  crown:
    '<path d="M44 26 L46 13 L54 21 L60 11 L66 21 L74 13 L76 26 Z" fill="' + NSC.gold + '" stroke="' + NSC.goldDeep + '" stroke-width="1.2" stroke-linejoin="round"/>' +
    '<circle cx="60" cy="16" r="1.8" fill="' + NSC.pink + '"/>',
  halo:
    '<ellipse cx="60" cy="6" rx="14" ry="4" fill="none" stroke="' + NSC.gold + '" stroke-width="3"/>',
  headphones:
    '<path d="M28 58 a32 32 0 0 1 64 0" fill="none" stroke="' + NSC.ink + '" stroke-width="4.5"/>' +
    '<g fill="' + NSC.ink + '"><rect x="23" y="54" width="10" height="17" rx="5"/><rect x="87" y="54" width="10" height="17" rx="5"/></g>',
  flowerCrown:
    '<g><circle cx="42" cy="17" r="4.5" fill="' + NSC.pink + '"/><circle cx="60" cy="12" r="4.5" fill="' + NSC.gold + '"/><circle cx="78" cy="17" r="4.5" fill="' + NSC.blue + '"/>' +
    '<circle cx="42" cy="17" r="1.6" fill="#fff"/><circle cx="60" cy="12" r="1.6" fill="#fff"/><circle cx="78" cy="17" r="1.6" fill="#fff"/></g>',
};

/* -------------------------------------------------------------------- props */
var PROPS = {
  coffee:
    '<g><path d="M16 78 h20 l-2.5 16 h-15 z" fill="#fff" stroke="' + NSC.ink + '" stroke-width="2"/>' +
    '<rect x="14" y="76" width="24" height="3.5" rx="1.5" fill="#c98a5a"/>' +
    '<path d="M36 81 a5.5 5.5 0 0 1 0 9" fill="none" stroke="' + NSC.ink + '" stroke-width="2"/></g>',
  book:
    '<g><path d="M43 85 q17 -6 34 0 v11 q-17 -6 -34 0 z" fill="' + NSC.blue + '" stroke="' + NSC.ink + '" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M60 83.5 V95.5" stroke="' + NSC.ink + '" stroke-width="2"/></g>',
  laptop:
    '<g><rect x="44" y="83" width="32" height="12.5" rx="2" fill="#cdd3ff" stroke="' + NSC.ink + '" stroke-width="1.5"/>' +
    '<rect x="46.5" y="85.5" width="27" height="7.5" rx="1" fill="' + NSC.ink + '"/>' +
    '<rect x="39" y="95.5" width="42" height="3.4" rx="1.7" fill="#9aa0d8"/></g>',
  dumbbell:
    '<g fill="' + NSC.ink + '"><rect x="90" y="80" width="24" height="4.5" rx="2"/>' +
    '<rect x="89" y="74" width="6" height="16" rx="2"/><rect x="95" y="70" width="6" height="24" rx="3"/>' +
    '<rect x="103" y="74" width="6" height="16" rx="2"/></g>',
  trophy:
    '<g><path d="M88 70 h16 v4 a8 8 0 0 1 -16 0 z" fill="' + NSC.gold + '" stroke="' + NSC.goldDeep + '" stroke-width="1"/>' +
    '<path d="M88 71 q-5 0 -5 5 q0 4 5 4 M104 71 q5 0 5 5 q0 4 -5 4" fill="none" stroke="' + NSC.goldDeep + '" stroke-width="2"/>' +
    '<path d="M96 82 v5" stroke="' + NSC.goldDeep + '" stroke-width="2"/><rect x="91" y="87" width="10" height="3.5" rx="1.5" fill="' + NSC.gold + '" stroke="' + NSC.goldDeep + '" stroke-width="1"/></g>',
  lightbulb:
    '<g><circle cx="60" cy="7" r="7.5" fill="#fff3b0" stroke="' + NSC.goldDeep + '" stroke-width="1.4"/>' +
    '<rect x="56" y="13.5" width="8" height="4" rx="1" fill="#bbb"/>' +
    '<g stroke="' + NSC.goldDeep + '" stroke-width="1.3" stroke-linecap="round"><path d="M49 7 h-4"/><path d="M75 7 h-4"/><path d="M52 -1 l-3 -3"/><path d="M68 -1 l3 -3"/><path d="M60 -4 v-4"/></g></g>',
  controller:
    '<g><rect x="42" y="84" width="36" height="13" rx="6.5" fill="' + NSC.ink + '"/>' +
    '<g fill="#fff"><circle cx="51" cy="90.5" r="1.8"/><circle cx="69" cy="88" r="1.6"/><circle cx="73" cy="92" r="1.6"/></g>' +
    '<g stroke="#fff" stroke-width="1.6"><path d="M50 90.5 h2.5 M51.2 89.3 v2.5"/></g></g>',
  plant:
    '<g><rect x="52" y="90" width="16" height="9" rx="2" fill="#d98b5a"/>' +
    '<path d="M60 90 q-9 -7 -3 -17 q5 8 3 17 z" fill="' + NSC.good + '"/>' +
    '<path d="M60 90 q9 -7 3 -17 q-5 8 -3 17 z" fill="' + NSC.good + '"/></g>',
};

/* ------------------------------------------------------------------ effects */
function star4(x, y, s, cls) {
  return (
    '<g class="' + cls + '" transform="translate(' + x + ',' + y + ')"><path d="M0 ' + -5 * s + ' L' + 1.2 * s + ' ' + -1.2 * s + ' L' + 5 * s + ' 0 L' + 1.2 * s + ' ' + 1.2 * s + ' L0 ' + 5 * s + ' L' + -1.2 * s + ' ' + 1.2 * s + ' L' + -5 * s + ' 0 L' + -1.2 * s + ' ' + -1.2 * s + ' Z" fill="' + NSC.gold + '"/></g>'
  );
}
function heartAt(x, y, s, cls) {
  return (
    '<g class="' + cls + '" transform="translate(' + x + ',' + y + ') scale(' + s + ')"><path d="M0 -2.6 C -2 -6 -7 -4.6 -7 -0.6 C -7 2.4 -3 5 0 7 C 3 5 7 2.4 7 -0.6 C 7 -4.6 2 -6 0 -2.6 Z" fill="' + NSC.pink + '"/></g>'
  );
}
var EFFECTS = {
  sparkles:
    star4(20, 30, 1.1, "ns-twinkle") + star4(99, 26, 0.85, "ns-twinkle d1") + star4(96, 66, 0.7, "ns-twinkle d2"),
  hearts:
    heartAt(92, 44, 0.9, "ns-float") + heartAt(100, 56, 0.7, "ns-float d1") + heartAt(86, 34, 0.6, "ns-float d2"),
  zzz:
    '<g fill="' + NSC.muted + '" font-family="ui-rounded, system-ui, sans-serif" font-weight="800">' +
    '<text class="ns-float" x="80" y="42" font-size="11">z</text>' +
    '<text class="ns-float d1" x="89" y="31" font-size="14">z</text>' +
    '<text class="ns-float d2" x="99" y="22" font-size="17">z</text></g>',
  tear: '<path class="ns-drip" d="M40 67 q-3 5 0 7 q3 -2 0 -7 z" fill="' + NSC.blue + '"/>',
  cryStream:
    '<path class="ns-drip" d="M42 68 q-3 6 0 8 q3 -2 0 -8 z" fill="' + NSC.blue + '"/>' +
    '<path class="ns-drip d1" d="M78 68 q-3 6 0 8 q3 -2 0 -8 z" fill="' + NSC.blue + '"/>',
  sweat: '<path class="ns-drip" d="M86 30 q-3.5 6 0 8 q3.5 -2 0 -8 z" fill="' + NSC.blue + '"/>',
  steam:
    '<g fill="none" stroke="#cfd8ff" stroke-width="2.4" stroke-linecap="round" opacity=".9">' +
    '<path class="ns-steam" d="M22 74 q-3 -4 0 -8 q3 -4 0 -8"/>' +
    '<path class="ns-steam d1" d="M30 74 q-3 -4 0 -8 q3 -4 0 -8"/></g>',
  notes:
    '<g fill="' + NSC.ink + '">' +
    '<g class="ns-float"><circle cx="88" cy="40" r="3"/><rect x="90" y="28" width="2" height="13"/></g>' +
    '<g class="ns-float d1"><circle cx="99" cy="32" r="2.4"/><rect x="100.6" y="22" width="1.8" height="11"/></g></g>',
  confetti:
    '<g>' +
    '<rect class="ns-fall" x="34" y="12" width="4" height="4" fill="' + NSC.pink + '"/>' +
    '<rect class="ns-fall d1" x="58" y="8" width="4" height="4" fill="' + NSC.gold + '"/>' +
    '<rect class="ns-fall d2" x="80" y="12" width="4" height="4" fill="' + NSC.good + '"/>' +
    '<circle class="ns-fall d3" cx="46" cy="10" r="2.4" fill="' + NSC.blue + '"/>' +
    '<circle class="ns-fall d1" cx="92" cy="10" r="2.4" fill="' + NSC.pink + '"/></g>',
  anger:
    '<g class="ns-puff" stroke="' + NSC.red + '" stroke-width="2.6" stroke-linecap="round" transform="rotate(45 86 24)">' +
    '<path d="M81 24 h10 M86 19 v10"/></g>',
  check:
    '<g class="ns-puff"><circle cx="93" cy="86" r="9.5" fill="' + NSC.good + '"/>' +
    '<path d="M88 86 l3.2 3.2 6 -7" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>',
  question:
    '<text class="ns-float" x="88" y="30" fill="' + NSC.muted + '" font-family="ui-rounded, system-ui, sans-serif" font-weight="800" font-size="20">?</text>',
  kissHeart: heartAt(78, 78, 0.7, "ns-float") + heartAt(90, 70, 0.5, "ns-float d1"),
  leaf:
    '<g><path class="ns-float" d="M22 70 q-6 -6 0 -13 q6 6 0 13 z" fill="' + NSC.good + '"/>' +
    '<path class="ns-float d1" d="M98 70 q6 -6 0 -13 q-6 6 0 13 z" fill="' + NSC.good + '"/></g>',
};

/* ----------------------------------------------------------------- catalog */
// recipe: {label, group, eyes, mouth, brows?, arms?, blush?("on"|"hot"),
//          accessory?, prop?, effects?[], anim}
var NUDGY_STICKERS = {
  // — Happy —
  happy: { label: "Happy", group: "Happy", eyes: "happy", mouth: "smile", blush: "on", anim: "bob" },
  joyful: { label: "Joyful", group: "Happy", eyes: "happy", mouth: "big", blush: "on", arms: "cheer", effects: ["sparkles"], anim: "hop" },
  excited: { label: "Excited", group: "Happy", eyes: "wide", mouth: "big", arms: "cheer", effects: ["sparkles"], anim: "hop" },
  laughing: { label: "Laughing", group: "Happy", eyes: "happy", mouth: "big", blush: "on", anim: "shake" },
  content: { label: "Content", group: "Happy", eyes: "sleepy", mouth: "soft", blush: "on", anim: "bob" },
  proud: { label: "Proud", group: "Happy", eyes: "happy", mouth: "smile", accessory: "crown", anim: "bob" },
  starstruck: { label: "Starstruck", group: "Happy", eyes: "star", mouth: "big", effects: ["sparkles"], anim: "hop" },
  wave: { label: "Hi there!", group: "Happy", eyes: "happy", mouth: "smile", arms: "wave", anim: "wiggle" },

  // — Love & cute —
  love: { label: "In love", group: "Love & cute", eyes: "love", mouth: "smile", blush: "on", effects: ["hearts"], anim: "bob" },
  dreamy: { label: "Dreamy", group: "Love & cute", eyes: "love", mouth: "soft", blush: "on", effects: ["hearts"], anim: "tilt" },
  kiss: { label: "Love you", group: "Love & cute", eyes: "wink", mouth: "kiss", blush: "on", effects: ["kissHeart"], anim: "bob" },
  wink: { label: "Wink", group: "Love & cute", eyes: "wink", mouth: "grin", blush: "on", anim: "bob" },
  cute: { label: "Cutie", group: "Love & cute", eyes: "happy", mouth: "cat", blush: "hot", anim: "bob" },
  shy: { label: "Shy", group: "Love & cute", eyes: "side", mouth: "soft", blush: "hot", arms: "hug", anim: "tilt" },
  playful: { label: "Playful", group: "Love & cute", eyes: "wink", mouth: "tongue", blush: "on", anim: "wiggle" },
  hug: { label: "Hug", group: "Love & cute", eyes: "happy", mouth: "soft", arms: "hug", blush: "on", effects: ["hearts"], anim: "bob" },
  flowers: { label: "Bloom", group: "Love & cute", eyes: "happy", mouth: "soft", accessory: "flowerCrown", blush: "on", anim: "bob" },

  // — Doing the thing —
  focused: { label: "Focused", group: "Doing the thing", eyes: "determined", mouth: "flat", prop: "laptop", anim: "bob" },
  reading: { label: "Reading", group: "Doing the thing", eyes: "sleepy", mouth: "soft", prop: "book", anim: "bob" },
  study: { label: "Study mode", group: "Doing the thing", eyes: "open", accessory: "glasses", mouth: "soft", prop: "book", anim: "bob" },
  coffee: { label: "Coffee", group: "Doing the thing", eyes: "open", mouth: "soft", prop: "coffee", effects: ["steam"], anim: "bob" },
  workout: { label: "Workout", group: "Doing the thing", eyes: "determined", mouth: "big", prop: "dumbbell", anim: "hop" },
  music: { label: "Vibing", group: "Doing the thing", eyes: "happy", mouth: "smile", accessory: "headphones", effects: ["notes"], anim: "tilt" },
  idea: { label: "Idea!", group: "Doing the thing", eyes: "wide", mouth: "openO", prop: "lightbulb", effects: ["sparkles"], anim: "pulse" },
  gaming: { label: "Gaming", group: "Doing the thing", eyes: "wide", mouth: "grin", prop: "controller", anim: "bob" },
  zen: { label: "Zen", group: "Doing the thing", eyes: "sleepy", mouth: "soft", effects: ["leaf"], anim: "breathe" },

  // — Wins —
  party: { label: "Party", group: "Wins", eyes: "happy", mouth: "big", accessory: "partyHat", effects: ["confetti"], anim: "hop" },
  celebrate: { label: "Woohoo", group: "Wins", eyes: "happy", mouth: "big", arms: "cheer", effects: ["confetti"], anim: "hop" },
  champion: { label: "Champion", group: "Wins", eyes: "star", mouth: "big", prop: "trophy", effects: ["sparkles"], anim: "hop" },
  graduate: { label: "Graduate", group: "Wins", eyes: "happy", mouth: "smile", accessory: "gradCap", anim: "bob" },
  done: { label: "Done!", group: "Wins", eyes: "happy", mouth: "grin", effects: ["check"], anim: "bob" },
  thumbsup: { label: "Nice!", group: "Wins", eyes: "happy", mouth: "grin", arms: "wave", anim: "bob" },
  angel: { label: "Good one", group: "Wins", eyes: "happy", mouth: "soft", accessory: "halo", blush: "on", anim: "bob" },
  magic: { label: "Magic", group: "Wins", eyes: "star", mouth: "smile", effects: ["sparkles"], anim: "pulse" },

  // — Cozy & sleepy —
  sleepy: { label: "Sleepy", group: "Cozy & sleepy", eyes: "sleepy", mouth: "soft", effects: ["zzz"], anim: "breathe" },
  cozy: { label: "Cozy", group: "Cozy & sleepy", eyes: "sleepy", mouth: "soft", prop: "coffee", blush: "on", effects: ["steam"], anim: "breathe" },
  tired: { label: "Tired", group: "Cozy & sleepy", eyes: "sleepy", mouth: "flat", effects: ["sweat"], anim: "breathe" },

  // — Big feelings —
  sad: { label: "Sad", group: "Big feelings", eyes: "sad", brows: "worried", mouth: "frown", effects: ["tear"], anim: "tilt" },
  crying: { label: "Crying", group: "Big feelings", eyes: "cry", mouth: "frown", effects: ["cryStream"], anim: "shake" },
  nervous: { label: "Nervous", group: "Big feelings", eyes: "open", brows: "worried", mouth: "wavy", effects: ["sweat"], anim: "shake" },
  shocked: { label: "Shocked", group: "Big feelings", eyes: "wide", brows: "raised", mouth: "gasp", anim: "shake" },
  angry: { label: "Grr", group: "Big feelings", eyes: "determined", brows: "angry", mouth: "flat", blush: "hot", effects: ["anger"], anim: "shake" },
  meh: { label: "Meh", group: "Big feelings", eyes: "determined", mouth: "flat", anim: "none" },
  confused: { label: "Huh?", group: "Big feelings", eyes: "side", brows: "raised", mouth: "wavy", effects: ["question"], anim: "tilt" },
  cool: { label: "Cool", group: "Big feelings", eyes: "none", accessory: "sunglasses", mouth: "grin", anim: "bob" },
};

/* ----------------------------------------------------------------- builder */
var NS_SVG_OPEN =
  '<svg class="ns-svg" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img">';

function nudgyStickerInner(r) {
  var eyes = r.eyes === "none" ? "" : EYES[r.eyes] || EYES.open;
  var mouth = MOUTHS[r.mouth] || MOUTHS.soft;
  var brows = r.brows ? BROWS[r.brows] || "" : "";
  var arms = ARMS[r.arms || "rest"] || ARMS.rest;
  var blush = r.blush === "hot" ? BLUSH_HOT : r.blush ? BLUSH : "";
  var acc = r.accessory ? ACCESSORIES[r.accessory] || "" : "";
  var prop = r.prop ? PROPS[r.prop] || "" : "";
  var fx = (r.effects || []).map(function (e) { return EFFECTS[e] || ""; }).join("");
  return (
    NS_SHADOW +
    '<g class="ns-char">' +
    NS_BODY + arms + blush + brows + eyes + mouth + acc +
    "</g>" +
    prop + fx
  );
}

function nudgyStickerSVG(name) {
  var r = NUDGY_STICKERS[name] || NUDGY_STICKERS.happy;
  return (
    NS_SVG_OPEN +
    "<title>" + (r.label || name) + "</title>" +
    nudgyStickerInner(r) +
    "</svg>"
  );
}

function nudgyStickerNames() {
  return Object.keys(NUDGY_STICKERS);
}

// Self-contained animated SVG (inlines the animation CSS) for export to a file.
function nudgyStickerStandaloneSVG(name) {
  var r = NUDGY_STICKERS[name] || NUDGY_STICKERS.happy;
  var open =
    '<svg class="ns-svg anim-' + (r.anim || "bob") +
    '" viewBox="0 0 120 120" width="240" height="240" xmlns="http://www.w3.org/2000/svg" role="img">';
  return (
    open +
    "<title>Nudgy — " + (r.label || name) + "</title>" +
    "<style>" + NS_SELF_CSS + "</style>" +
    nudgyStickerInner(r) +
    "</svg>"
  );
}

// Apply a sticker's art + animation class onto an existing element, preserving
// any other classes the caller added (sizing / positioning).
function nudgyApplySticker(el, name) {
  var r = NUDGY_STICKERS[name] || NUDGY_STICKERS.happy;
  el.className = (el.className || "")
    .replace(/\banim-\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (el.className.indexOf("nudgy-sticker") === -1)
    el.className = ("nudgy-sticker " + el.className).trim();
  el.classList.add("anim-" + (r.anim || "bob"));
  el.title = r.label || name;
  el.innerHTML = nudgyStickerSVG(name);
  return el;
}

function nudgyBuildSticker(name) {
  return nudgyApplySticker(document.createElement("div"), name);
}

/* ------------------------------------------------- contextual sticker pickers
   So the right expression shows at the right moment instead of one static face. */
function nsHash(s) {
  var h = 0;
  s = String(s || "");
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}
function nsPick(arr, seed) {
  return arr[nsHash(seed) % arr.length];
}

// Popup / stats header — reflects how today is going.
//   opts: {snoozed, met, hasMore, streak, seed}
function nudgyStatusSticker(opts) {
  opts = opts || {};
  if (opts.snoozed) return "sleepy";
  if (opts.met)
    return nsPick(["champion", "party", "celebrate", "starstruck"], opts.seed);
  if ((opts.streak || 0) >= 2) return "proud";
  if (opts.hasMore) return "happy";
  return "wave";
}

// In-page CHEER on a Do-More site — matched to what the site is for where we can.
function nudgyCheerSticker(host) {
  host = String(host || "").toLowerCase();
  if (/fit|gym|workout|strava|peloton|\brun\b/.test(host)) return "workout";
  if (/course|learn|udemy|coursera|\bedx\b|khan|deeplearning|brilliant|duolingo/.test(host)) return "study";
  if (/read|book|medium|substack|wiki|arxiv|blog/.test(host)) return "reading";
  if (/interview|leetcode|hackerrank|hello|exercism/.test(host)) return "focused";
  if (/music|spotify|soundcloud/.test(host)) return "music";
  if (/git|github|gitlab|stackoverflow|stackexchange|\bdocs\b|developer/.test(host)) return "focused";
  return nsPick(["champion", "excited", "starstruck", "proud", "magic", "content"], host);
}

// In-page NUDGE on a Do-Less site — gentle, never shaming; scales with the level.
function nudgyNudgeSticker(level, seed) {
  if (level === "whisper") return "shy";
  if (level === "insist") return "sad";
  return nsPick(["sad", "shy", "nervous"], seed || "nudge");
}

/* animation CSS, self-contained (svg-root scoped) — mirrors stickers.css so
   exported standalone SVGs animate on their own when opened in a browser. */
var NS_SELF_CSS = [
  ".ns-svg{overflow:visible}",
  ".ns-char,.ns-twinkle,.ns-float,.ns-fall,.ns-drip,.ns-steam,.ns-puff{transform-box:fill-box}",
  ".ns-char{transform-origin:60px 99px}",
  ".ns-twinkle,.ns-float,.ns-fall,.ns-drip,.ns-steam,.ns-puff{transform-origin:center}",
  ".anim-bob .ns-char{animation:ns-bob 3s ease-in-out infinite}",
  ".anim-hop .ns-char{animation:ns-hop 1.3s ease-in-out infinite}",
  ".anim-wiggle .ns-char{animation:ns-wiggle 1.7s ease-in-out infinite}",
  ".anim-breathe .ns-char{animation:ns-breathe 3.6s ease-in-out infinite}",
  ".anim-tilt .ns-char{animation:ns-tilt 3.2s ease-in-out infinite}",
  ".anim-shake .ns-char{animation:ns-shake .5s ease-in-out infinite}",
  ".anim-pulse .ns-char{animation:ns-pulse 1.6s ease-in-out infinite}",
  ".ns-twinkle{animation:ns-twinkle 1.5s ease-in-out infinite}",
  ".ns-float{animation:ns-float 2.6s ease-in-out infinite}",
  ".ns-fall{animation:ns-fall 2.2s ease-in infinite}",
  ".ns-drip{animation:ns-drip 2.2s ease-in infinite}",
  ".ns-steam{animation:ns-steam 2.8s ease-out infinite}",
  ".ns-puff{animation:ns-puff 1.1s ease-out infinite}",
  ".d1{animation-delay:.5s}.d2{animation-delay:1s}.d3{animation-delay:1.3s}",
  "@keyframes ns-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}",
  "@keyframes ns-hop{0%,100%{transform:translateY(0) scale(1,1)}30%{transform:translateY(-9px) scale(.96,1.04)}55%{transform:translateY(0) scale(1.05,.95)}70%{transform:translateY(0) scale(1,1)}}",
  "@keyframes ns-wiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-5deg)}75%{transform:rotate(5deg)}}",
  "@keyframes ns-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}",
  "@keyframes ns-tilt{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}",
  "@keyframes ns-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-1.5px)}75%{transform:translateX(1.5px)}}",
  "@keyframes ns-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}",
  "@keyframes ns-twinkle{0%,100%{opacity:0;transform:scale(.4)}50%{opacity:1;transform:scale(1)}}",
  "@keyframes ns-float{0%{opacity:0;transform:translate(0,0) scale(.6)}30%{opacity:1}100%{opacity:0;transform:translate(6px,-16px) scale(1)}}",
  "@keyframes ns-fall{0%{opacity:0;transform:translateY(-6px) rotate(0)}20%{opacity:1}100%{opacity:0;transform:translateY(20px) rotate(180deg)}}",
  "@keyframes ns-drip{0%{opacity:0;transform:translateY(0) scale(.6)}25%{opacity:1}100%{opacity:0;transform:translateY(14px) scale(1)}}",
  "@keyframes ns-steam{0%{opacity:0;transform:translateY(0) scale(.7)}35%{opacity:.8}100%{opacity:0;transform:translateY(-12px) scale(1.1)}}",
  "@keyframes ns-puff{0%{opacity:.9;transform:scale(.5)}100%{opacity:0;transform:scale(1.3)}}",
  "@media (prefers-reduced-motion:reduce){.ns-char,.ns-twinkle,.ns-float,.ns-fall,.ns-drip,.ns-steam,.ns-puff{animation:none!important}}",
].join("");

/* ------------------------------------------------------------------ exports */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    NUDGY_STICKERS: NUDGY_STICKERS,
    nudgyStickerNames: nudgyStickerNames,
    nudgyStickerSVG: nudgyStickerSVG,
    nudgyStickerStandaloneSVG: nudgyStickerStandaloneSVG,
  };
}
if (typeof self !== "undefined") {
  self.NUDGY_STICKERS = NUDGY_STICKERS;
  self.nudgyStickerNames = nudgyStickerNames;
  self.nudgyStickerSVG = nudgyStickerSVG;
  self.nudgyStickerStandaloneSVG = nudgyStickerStandaloneSVG;
  self.nudgyBuildSticker = nudgyBuildSticker;
  self.nudgyApplySticker = nudgyApplySticker;
  self.nudgyStatusSticker = nudgyStatusSticker;
  self.nudgyCheerSticker = nudgyCheerSticker;
  self.nudgyNudgeSticker = nudgyNudgeSticker;
}
