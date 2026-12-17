(function () {
  var $ = function (i) { return document.getElementById(i); };

  function tick() {
    var d = new Date();
    var o = { hour: "2-digit", minute: "2-digit", hour12: false };
    $("c-mt").textContent = d.toLocaleTimeString("en-GB", Object.assign({ timeZone: "Europe/Malta" }, o));
    $("c-np").textContent = d.toLocaleTimeString("en-GB", Object.assign({ timeZone: "Asia/Kathmandu" }, o));
  }
  try {
    tick();
    setInterval(tick, 15000);
  } catch (e) {}

  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";
  var TURNSTILE_SITE_KEY = config.TURNSTILE_SITE_KEY || "";
  var turnstileToken = "";
  var turnstileWidgetId = null;

  function renderTurnstile() {
    var el = $("turnstile");
    if (!el || !TURNSTILE_SITE_KEY || !window.turnstile || turnstileWidgetId !== null) return;
    turnstileWidgetId = window.turnstile.render(el, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: document.documentElement.dataset.theme || "auto",
      callback: function (t) { turnstileToken = t; },
      "expired-callback": function () { turnstileToken = ""; },
      "error-callback": function () { turnstileToken = ""; }
    });
  }
  window.addEventListener("load", renderTurnstile);
  renderTurnstile();

  $("body").addEventListener("input", function () {
    $("n").textContent = $("body").value.length;
  });

  function show(c, t) {
    $("out").innerHTML = '<div class="msg ' + c + '"></div>';
    $("out").firstChild.textContent = t;
  }

  function rateOk() {
    try {
      var n = Date.now();
      var l = JSON.parse(localStorage.getItem("aaa_sent") || "[]").filter(function (t) {
        return n - t < 3600000;
      });
      if (l.length >= 5) return false;
      l.push(n);
      localStorage.setItem("aaa_sent", JSON.stringify(l));
    } catch (e) {}
    return true;
  }

  $("f").addEventListener("submit", function (e) {
    e.preventDefault();
    var text = $("body").value.trim();
    if (!text) {
      show("err", "Write a message first.");
      return;
    }
    if ($("hp").value) return;

    var p = {
      category: "contact",
      body: text,
      name: $("name").value.trim(),
      email: $("email").value.trim(),
      subject: $("subject").value.trim()
    };
    if (p.email && !/^\S+@\S+\.\S+$/.test(p.email)) {
      show("err", "That email doesn’t look right.");
      return;
    }

    if (!SUPABASE_URL) {
      show("err", "This preview isn’t connected to an inbox yet, so nothing was sent.");
      return;
    }

    if (!rateOk()) {
      show("err", "You’ve sent a few messages already. Please try again in an hour.");
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      show("err", "Please complete the verification check first.");
      return;
    }

    p.token = turnstileToken;
    $("send").disabled = true;
    var isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    var endpoint = isLocal ? SUPABASE_URL + "/functions/v1/send-message" : "/api/send";
    fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      },
      body: JSON.stringify(p)
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) throw new Error(d.error || "Something went wrong. Please try again.");
          $("f").reset();
          $("n").textContent = "0";
          show("ok", "Sent! I’ll get back to you soon.");
        });
      })
      .catch(function (err) {
        show("err", err && err.message ? err.message : "Something went wrong. Please try again.");
      })
      .then(function () {
        turnstileToken = "";
        if (window.turnstile && turnstileWidgetId !== null) {
          window.turnstile.reset(turnstileWidgetId);
        }
        $("send").disabled = false;
      });
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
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
})();
