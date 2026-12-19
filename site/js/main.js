(function () {
  var $ = function (i) { return document.getElementById(i); };

  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";
  var TURNSTILE_SITE_KEY = config.TURNSTILE_SITE_KEY || "";
  var turnstileToken = "";
  var turnstileWidgetId = null;

  var turnstileLoading = false;
  function loadTurnstileScript() {
    if (window.turnstile || turnstileLoading) {
      renderTurnstile();
      return;
    }
    turnstileLoading = true;
    var s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad";
    s.async = true;
    s.defer = true;
    s.setAttribute("data-cfasync", "false");
    document.head.appendChild(s);
  }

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
  window.onTurnstileLoad = renderTurnstile;

  var formEl = $("f");
  if (formEl) {
    formEl.addEventListener("focusin", loadTurnstileScript, { once: true });
    formEl.addEventListener("pointerdown", loadTurnstileScript, { once: true });
    if ("IntersectionObserver" in window) {
      var obs = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) {
          loadTurnstileScript();
          obs.disconnect();
        }
      }, { rootMargin: "200px" });
      obs.observe(formEl);
    }
  }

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
    window.addEventListener("load", function () {
      setTimeout(function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      }, 1500);
    });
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
