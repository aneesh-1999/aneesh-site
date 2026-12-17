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

  var MODES = {
    ask: {
      title: "Ask me anything",
      hint: "Questions and confessions, no name needed.",
      label: "Your question",
      ph: "Type your question here",
      btn: "Send anonymously",
      anon: true,
      chips: [
        "What’s the best place you’ve seen in Malta?",
        "What’s your dream app to build?",
        "What do you miss most about Nepal?",
        "Tell me a secret"
      ]
    },
    roast: {
      title: "Roast me",
      hint: "Brutally honest, in good fun.",
      label: "Your roast",
      ph: "Go ahead, roast me",
      btn: "Roast anonymously",
      anon: true,
      chips: [
        "Jack of all trades, master of…",
        "Your camera roll is just Malta walls"
      ]
    },
    feedback: {
      title: "Project feedback",
      hint: "Honest thoughts on my apps and ideas.",
      label: "Your feedback",
      ph: "Which app or idea, and what would make it better?",
      btn: "Send feedback",
      anon: true,
      chips: [
        "I’d love a feature that…",
        "The design could improve by…"
      ]
    },
    contact: {
      title: "Contact me",
      hint: "A direct message. Add your email if you want a reply.",
      label: "Your message",
      ph: "Hi Aneesh, let’s talk about…",
      btn: "Send message",
      anon: false,
      chips: []
    }
  };

  var mode = "ask";

  function setMode(k) {
    mode = k;
    var m = MODES[k];
    document.querySelectorAll(".tab").forEach(function (t) {
      t.setAttribute("aria-selected", t.dataset.k === k ? "true" : "false");
    });
    $("title").textContent = m.title;
    $("hint").textContent = m.hint;
    $("bodyLabel").textContent = m.label;
    $("body").placeholder = m.ph;
    $("send").textContent = m.btn;
    $("contactFields").hidden = m.anon;
    $("note").textContent = m.anon
      ? "I can’t see who sends a message. Please keep it kind enough to answer."
      : "Your details are only used to reply to you.";

    var c = $("chips");
    c.innerHTML = "";
    m.chips.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = t;
      b.onclick = function () {
        $("body").value = t;
        $("n").textContent = t.length;
        $("body").focus();
      };
      c.appendChild(b);
    });
    $("out").innerHTML = "";
  }

  document.querySelectorAll(".tab").forEach(function (t) {
    t.onclick = function () { setMode(t.dataset.k); };
  });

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

    var m = MODES[mode];
    var p = { category: mode, body: text };
    if (!m.anon) {
      p.name = $("name").value.trim();
      p.email = $("email").value.trim();
      p.subject = $("subject").value.trim();
      if (p.email && !/^\S+@\S+\.\S+$/.test(p.email)) {
        show("err", "That email doesn’t look right.");
        return;
      }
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
          show("ok", m.anon ? "Sent! Your identity stays hidden." : "Sent! I’ll get back to you soon.");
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

  setMode("ask");

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
