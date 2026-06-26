// Wires the "← Back" button on Nudgy's full-page surfaces (stats, options).
// These open in their OWN tab (chrome.tabs.create / options_ui open_in_tab), so
// "go back to the page you were on" means: navigate back if this tab has its own
// history, otherwise close this tab so the browser returns focus to the tab you
// came from. No inline handlers (MV3 CSP) — wired here.
(function () {
  function closeTab() {
    try {
      if (chrome.tabs && chrome.tabs.getCurrent) {
        chrome.tabs.getCurrent(function (tab) {
          if (tab && tab.id != null) chrome.tabs.remove(tab.id);
          else window.close();
        });
        return;
      }
    } catch (_) {}
    window.close();
  }

  function goBack() {
    if (window.history && window.history.length > 1) {
      window.history.back();
    } else {
      closeTab();
    }
  }

  function wire() {
    var b = document.getElementById("nudgy-back");
    if (b) b.addEventListener("click", goBack);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wire);
  } else {
    wire();
  }
})();
