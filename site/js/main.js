(function () {
  var $ = function (i) { return document.getElementById(i); };
  var root = document.documentElement;
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";

  function syncThemeMeta(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#faf8ff" : "#0c0a12");
  }

  var initialTheme = root.getAttribute("data-theme") ||
    (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  syncThemeMeta(initialTheme);

  var tg = $("tg");
  if (tg) {
    tg.addEventListener("click", function () {
      var cur = root.getAttribute("data-theme") ||
        (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
      var next = cur === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      syncThemeMeta(next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  var els = document.querySelectorAll(".rv");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add("in"); });
  }

  function formatNowUpdated(iso) {
    try {
      return "Updated " + new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    } catch (e) {
      return "";
    }
  }

  function loadNowStatus() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/site_now?id=eq.1&select=building,learning,listening,updated_at", {
      cache: "no-store",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      }
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var row = Array.isArray(rows) && rows[0];
        if (!row) return;
        ["building", "learning", "listening"].forEach(function (key) {
          var el = document.querySelector('[data-now="' + key + '"]');
          if (el && row[key]) el.textContent = row[key];
        });
        var upd = document.querySelector('[data-now="updated"]');
        if (upd && row.updated_at) {
          var txt = formatNowUpdated(row.updated_at);
          if (txt) upd.textContent = txt;
        }
      })
      .catch(function () {});
  }
  loadNowStatus();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      setTimeout(function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      }, 1500);
    });
  }
})();
