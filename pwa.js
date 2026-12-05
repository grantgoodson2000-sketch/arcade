// Shared by the arcade page and every game.
// 1) Turns on offline mode (registers the service worker).
// 2) Inside a game, adds a small "◀ Arcade" button — an installed app has no
//    browser back button, so this is how you get back to the game list.
(function () {
  const here = document.currentScript.src;

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register(new URL("sw.js", here)).catch(err => console.warn("Offline mode off:", err));
  }

  const arcadeUrl = new URL("./", here).href;
  if (new URL(".", location.href).href === arcadeUrl) return; // on the arcade page itself

  addEventListener("DOMContentLoaded", () => {
    const a = document.createElement("a");
    a.href = arcadeUrl;
    a.textContent = "◀ Arcade";
    a.style.cssText =
      "position:fixed;top:max(10px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));" +
      "z-index:10;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.12);" +
      "color:#fff;font:600 14px system-ui,sans-serif;text-decoration:none;-webkit-tap-highlight-color:transparent";
    document.body.appendChild(a);
  });
})();
