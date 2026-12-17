(function () {
  var $ = function (id) { return document.getElementById(id); };
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";

  function tick() {
    var d = new Date();
    var o = { hour: "2-digit", minute: "2-digit", hour12: false };
    if ($("c-mt")) $("c-mt").textContent = d.toLocaleTimeString("en-GB", Object.assign({ timeZone: "Europe/Malta" }, o));
    if ($("c-np")) $("c-np").textContent = d.toLocaleTimeString("en-GB", Object.assign({ timeZone: "Asia/Kathmandu" }, o));
  }
  try {
    tick();
    setInterval(tick, 15000);
  } catch (e) {}

  function formatUpdated(iso) {
    try {
      return "Last updated " + new Date(iso).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short"
      });
    } catch (e) {
      return "Updated recently";
    }
  }

  function loadNowStatus() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/site_status?id=eq.1&select=status_text,updated_at", {
      cache: "no-store",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      }
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (Array.isArray(rows) && rows[0]) {
          if (rows[0].status_text && $("nowText")) {
            $("nowText").textContent = rows[0].status_text;
          }
          if (rows[0].updated_at && $("nowUpdated")) {
            $("nowUpdated").textContent = formatUpdated(rows[0].updated_at);
          }
        }
      })
      .catch(function () {});
  }

  loadNowStatus();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("../sw.js").catch(function () {});
  }
})();
