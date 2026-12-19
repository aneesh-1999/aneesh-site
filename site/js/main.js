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

  function loadNowStatus() {
    var el = $("nowText");
    if (!el || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/site_status?id=eq.1&select=status_text", {
      cache: "no-store",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      }
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (Array.isArray(rows) && rows[0] && rows[0].status_text) {
          el.textContent = rows[0].status_text;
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
