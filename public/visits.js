// Counts one visit when someone arrives from outside this website. No cookies, nothing stored on their device.
(() => {
  if (navigator.webdriver || !/^https?:$/.test(location.protocol)) return;
  let from = "";
  try { from = new URL(document.referrer).host; } catch {}
  const nav = performance.getEntriesByType("navigation")[0];
  if (from === location.host || (nav && nav.type !== "navigate")) return;
  fetch("/visits", { method: "POST", keepalive: true }).catch(() => {});
})();
