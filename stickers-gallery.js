// Renders the full Nudgy sticker pack into #gallery, grouped by category.
// CSP-safe (external file, no inline handlers). Uses stickers.js globals.
(function () {
  var app = document.getElementById("gallery");
  if (!app || typeof nudgyStickerNames !== "function") return;

  var groups = {};
  var order = [];
  nudgyStickerNames().forEach(function (n) {
    var g = (NUDGY_STICKERS[n] && NUDGY_STICKERS[n].group) || "Other";
    if (!groups[g]) {
      groups[g] = [];
      order.push(g);
    }
    groups[g].push(n);
  });

  order.forEach(function (g) {
    var h = document.createElement("h2");
    h.className = "g-title";
    h.textContent = g;
    app.appendChild(h);

    var grid = document.createElement("div");
    grid.className = "g-grid";
    groups[g].forEach(function (n) {
      var cell = document.createElement("figure");
      cell.className = "g-cell";
      cell.appendChild(nudgyBuildSticker(n));
      var cap = document.createElement("figcaption");
      cap.textContent = (NUDGY_STICKERS[n] && NUDGY_STICKERS[n].label) || n;
      cell.appendChild(cap);
      grid.appendChild(cell);
    });
    app.appendChild(grid);
  });
})();
