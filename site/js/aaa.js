(function () {
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";
  var TURNSTILE_SITE_KEY = config.TURNSTILE_SITE_KEY || "";
  var $ = function (i) { return document.getElementById(i); };

  var turnstileToken = "";
  var turnstileWidgetId = null;
  var recipientHandle = "";
  if (location.pathname.indexOf("/u/") === 0) {
    var seg = location.pathname.slice(3).replace(/\/+$/, "").toLowerCase();
    if (seg && seg !== "index.html") recipientHandle = seg.replace(/^@/, "");
    else {
      var qp = new URLSearchParams(location.search).get("handle") || "";
      recipientHandle = qp.trim().toLowerCase().replace(/^@/, "");
    }
  } else if (location.pathname.toLowerCase().indexOf("/askanything/") === 0) {
    var seg2 = location.pathname.slice("/askanything/".length).replace(/\/+$/, "").toLowerCase();
    if (seg2 && seg2 !== "index.html" && seg2 !== "manifest.webmanifest") {
      recipientHandle = seg2.replace(/^@/, "");
    }
  }

  var MODES = {
    ask: {
      e: "💬",
      tab: "Ask me",
      title: "Ask me anything",
      sub: "Curious about something? Spill it. I read every single one.",
      label: "Your question",
      ph: "Type your question…",
      btn: "Send it 🚀",
      anon: true,
      max: 300,
      bg: ["#ff3d81", "#ff6a3d", "#ff9a1f"],
      c: ["#e11d74", "#f06a00"],
      emo: ["💬", "✨", "❓", "🫣", "💭", "⭐"],
      lead: "👀 This is how I’ll see it",
      chips: [
        "What’s the best place you’ve visited?",
        "What’s your dream app to build?",
        "What do you miss most about Nepal?",
        "Tell me a secret",
        "Favorite old song?",
        "What’s your best photo ever?",
        "Momo or pizza?",
        "What are you working on right now?"
      ]
    },
    roast: {
      e: "🔥",
      tab: "Roast me",
      title: "Roast me",
      sub: "Go on, be brutal. I can take it (probably).",
      label: "Your roast",
      ph: "Write something spicy…",
      btn: "Roast him 🔥",
      anon: true,
      max: 300,
      bg: ["#ef2b2b", "#ff5a1f", "#ffa41f"],
      c: ["#d4162b", "#f06a00"],
      emo: ["🔥", "😈", "💀", "🌶️", "😂", "🤡"],
      lead: "🔥 Incoming roast",
      chips: [
        "Jack of all trades, master of…",
        "Your camera roll is just random walls",
        "Your apps are free because…",
        "You said ‘just five minutes’ about…",
        "Your code has more TODOs than…"
      ]
    },
    feedback: {
      e: "🚀",
      tab: "Feedback",
      title: "Project feedback",
      sub: "Tell me what to fix, add or never touch again.",
      label: "Your feedback",
      ph: "Which app or idea, and what would make it better?",
      btn: "Send feedback 💡",
      anon: true,
      max: 300,
      bg: ["#2563eb", "#0ea5e9", "#14b8a6"],
      c: ["#2563eb", "#0d9488"],
      emo: ["🚀", "💡", "🛠️", "📱", "⚡", "🎯"],
      lead: "💡 Your idea",
      chips: [
        "I’d love a feature that…",
        "The design could improve by…",
        "Something that confused me was…",
        "My favorite thing is…",
        "Please make it work on…"
      ]
    },
    contact: {
      e: "💌",
      tab: "Say hi",
      title: "Say hi",
      sub: "A direct message. Add your email if you want a reply.",
      label: "Your message",
      ph: "Hi Aneesh, let’s talk about…",
      btn: "Send message 💌",
      anon: false,
      max: 1000,
      bg: ["#7c3aed", "#6366f1", "#ec4899"],
      c: ["#7c3aed", "#4338ca"],
      emo: ["💌", "👋", "☕", "💜", "🌟", "🤝"],
      lead: "💌 Your message",
      chips: []
    }
  };

  var KEYS = ["ask", "roast", "feedback", "contact"];
  var mode = "ask";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;

  KEYS.forEach(function (k) {
    var m = MODES[k];
    var i = document.createElement("i");
    i.id = "bg-" + k;
    i.style.background = "linear-gradient(150deg," + m.bg.join(",") + ")";
    if ($("bg")) $("bg").appendChild(i);

    var b = document.createElement("button");
    b.className = "tab";
    b.type = "button";
    b.setAttribute("role", "tab");
    b.dataset.k = k;
    b.textContent = m.e + " " + m.tab;
    b.onclick = function () { setMode(k); };
    if ($("tabs")) $("tabs").appendChild(b);
  });

  function pick(arr, n) {
    var a = arr.slice();
    var o = [];
    while (o.length < n && a.length) {
      o.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]);
    }
    return o;
  }

  function chips() {
    var m = MODES[mode];
    var c = $("chips");
    c.replaceChildren();
    pick(m.chips, 4).forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = t;
      b.onclick = function () {
        $("body").value = t;
        sync();
        $("body").focus();
      };
      c.appendChild(b);
    });
    if (m.chips.length) {
      var d = document.createElement("button");
      d.type = "button";
      d.className = "dice";
      d.textContent = "🎲 Shuffle";
      d.onclick = chips;
      c.appendChild(d);
    }
  }

  function floaties() {
    var m = MODES[mode];
    var f = $("fl");
    f.replaceChildren();
    for (var i = 0; i < 12; i++) {
      var s = document.createElement("span");
      s.className = "fl";
      s.textContent = m.emo[i % m.emo.length];
      s.style.left = (Math.random() * 95) + "%";
      s.style.fontSize = (1.3 + Math.random() * 2) + "rem";
      s.style.animationDuration = (14 + Math.random() * 14) + "s";
      s.style.animationDelay = (-Math.random() * 20) + "s";
      if (reduce) s.style.top = (Math.random() * 90) + "%";
      f.appendChild(s);
    }
  }

  function sync() {
    var v = $("body").value;
    $("n").textContent = v.length;
    var b = $("bub");
    b.textContent = v.trim() ? v : "Your message will show up here…";
    b.classList.toggle("empty", !v.trim());
  }

  function setText(id, val) {
    var el = $(id);
    if (el) el.textContent = val;
  }

  function setMode(k) {
    if (!MODES[k]) k = "ask";
    mode = k;
    var m = MODES[k];
    document.documentElement.style.setProperty("--c1", m.c[0]);
    document.documentElement.style.setProperty("--c2", m.c[1]);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", m.c[0]);

    KEYS.forEach(function (x) {
      var bgEl = $("bg-" + x);
      if (bgEl) bgEl.classList.toggle("on", x === k);
    });
    document.querySelectorAll(".tab").forEach(function (t) {
      t.setAttribute("aria-selected", t.dataset.k === k ? "true" : "false");
    });

    if (recipientHandle && k === "ask") {
      setText("title", "Send an anonymous message to @" + recipientHandle);
      setText("sub", "Say what’s on your mind. No names, no pressure.");
    } else {
      setText("title", m.title);
      setText("sub", m.sub);
    }
    setText("bl", m.lead);
    setText("bl2", m.label);
    if ($("body")) {
      $("body").placeholder = m.ph;
      $("body").maxLength = m.max;
    }
    setText("maxN", String(m.max));
    setText("send", m.btn);
    if ($("cf")) $("cf").hidden = m.anon;
    setText("lockBadge", m.anon
      ? "🔒 Anonymous. " + (recipientHandle ? "@" + recipientHandle : "I") + " never see" + (recipientHandle ? "s" : "") + " your name or your IP."
      : "💌 Direct message" + (recipientHandle ? " to @" + recipientHandle : " to Aneesh"));
    setText("note", m.anon
      ? "Anonymous. I never see your name or your IP. Keep it fun, keep it real."
      : "Your email is only used to reply to you.");
    if ($("out")) $("out").replaceChildren();
    if ($("done")) $("done").hidden = true;
    if ($("formView")) $("formView").hidden = false;
    if ($("bub")) $("bub").classList.remove("fly");

    chips();
    floaties();
    sync();
    try { history.replaceState(null, "", "#" + k); } catch (e) {}
  }

  if ($("body")) $("body").addEventListener("input", sync);

  var initHash = (location.hash || "").slice(1).toLowerCase();
  setMode(MODES[initHash] ? initHash : "ask");

  function loadAaaSettings() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    if (location.pathname.indexOf("/u/") === 0 && !recipientHandle) {
      if ($("formView")) $("formView").hidden = true;
      if ($("tabs")) $("tabs").hidden = true;
      if ($("pausedTitle")) $("pausedTitle").textContent = "Ask Anythings";
      if ($("pausedMsg")) $("pausedMsg").textContent = "Open a creator’s link (like /Askanything/username) or create your own link below.";
      if ($("pausedView")) $("pausedView").hidden = false;
      return;
    }
    if (recipientHandle) {
      if ($("handleName")) $("handleName").textContent = "@" + recipientHandle;
      fetch(SUPABASE_URL + "/rest/v1/profiles?handle=eq." + encodeURIComponent(recipientHandle) + "&select=handle,display_name,avatar_url,is_paused,bio,profile_theme", {
        cache: "no-store",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY }
      })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (rows) {
          var prof = Array.isArray(rows) && rows[0];
          if (!prof) {
            if ($("formView")) $("formView").hidden = true;
            if ($("tabs")) $("tabs").hidden = true;
            if ($("pausedTitle")) $("pausedTitle").textContent = "User not found";
            if ($("pausedMsg")) $("pausedMsg").textContent = "No Ask Anything page exists for @" + recipientHandle + ".";
            if ($("pausedView")) $("pausedView").hidden = false;
            return;
          }
          document.title = "Ask " + prof.display_name + " Anything – @" + prof.handle;
          if ($("handleName")) $("handleName").textContent = "@" + prof.handle;
          if ($("profileBio")) {
            var bioText = (prof.bio || "").trim();
            $("profileBio").textContent = bioText;
            $("profileBio").hidden = !bioText;
          }
          if (prof.profile_theme && prof.profile_theme !== "default" && $("bg-ask")) {
            var themeGrads = {
              sunset: ["#ec1187", "#ff5c39", "#ff8a00"],
              neon: ["#0f172a", "#4c1d95", "#ec4899"],
              ocean: ["#0284c7", "#0ea5e9", "#14b8a6"],
              grape: ["#1e1b4b", "#6d28d9", "#a855f7"]
            };
            var tg = themeGrads[prof.profile_theme];
            if (tg) $("bg-ask").style.background = "linear-gradient(150deg," + tg.join(",") + ")";
          }
          if ($("avatarImg")) {
            if (prof.avatar_url && /^(\/icons\/avatars\/[a-z0-9-]+\.svg|https?:\/\/)/i.test(prof.avatar_url)) {
              $("avatarImg").src = prof.avatar_url;
            } else {
              $("avatarImg").src = "/icons/avatars/default.svg";
            }
          }
          if (prof.is_paused) {
            if ($("formView")) $("formView").hidden = true;
            if ($("tabs")) $("tabs").hidden = true;
            if ($("pausedMsg")) $("pausedMsg").textContent = "@" + prof.handle + " has paused receiving messages.";
            if ($("pausedView")) $("pausedView").hidden = false;
          }
        })
        .catch(function () {});
      return;
    }
    fetch(SUPABASE_URL + "/rest/v1/aaa_settings?id=eq.1&select=is_paused,pause_message,enabled_tabs", {
      cache: "no-store",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      }
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var cfg = Array.isArray(rows) && rows[0];
        if (!cfg) return;
        if (cfg.is_paused) {
          if ($("formView")) $("formView").hidden = true;
          if ($("done")) $("done").hidden = true;
          if ($("tabs")) $("tabs").hidden = true;
          if ($("pausedMsg") && cfg.pause_message) $("pausedMsg").textContent = cfg.pause_message;
          if ($("pausedView")) $("pausedView").hidden = false;
          return;
        }
        if (cfg.enabled_tabs && typeof cfg.enabled_tabs === "object") {
          var firstEnabled = null;
          KEYS.forEach(function (k) {
            var on = cfg.enabled_tabs[k] !== false;
            var btn = document.querySelector('.tab[data-k="' + k + '"]');
            if (btn) btn.hidden = !on;
            if (on && !firstEnabled) firstEnabled = k;
          });
          if (cfg.enabled_tabs[mode] === false && firstEnabled) {
            setMode(firstEnabled);
          } else if (!firstEnabled) {
            if ($("formView")) $("formView").hidden = true;
            if ($("tabs")) $("tabs").hidden = true;
            if ($("pausedMsg")) $("pausedMsg").textContent = "Messages are paused right now.";
            if ($("pausedView")) $("pausedView").hidden = false;
          }
        }
      })
      .catch(function () {});
  }
  loadAaaSettings();

  function recordVisit() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    try {
      if (sessionStorage.getItem("v_/aaa/")) return;
      sessionStorage.setItem("v_/aaa/", "1");
    } catch (e) {}
    fetch(SUPABASE_URL + "/rest/v1/rpc/record_visit", {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      },
      body: JSON.stringify({ visit_path: "/aaa/" })
    }).catch(function () {});
  }
  window.addEventListener("load", function () { setTimeout(recordVisit, 400); });

  var turnstileLoading = false;
  function renderTurnstile() {
    var el = $("turnstile");
    if (!el || !TURNSTILE_SITE_KEY || !window.turnstile || typeof window.turnstile.render !== "function" || turnstileWidgetId !== null) return;
    turnstileWidgetId = window.turnstile.render(el, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: document.documentElement.dataset.theme || "auto",
      callback: function (t) { turnstileToken = t; },
      "expired-callback": function () { turnstileToken = ""; },
      "error-callback": function () { turnstileToken = ""; }
    });
  }
  function loadTurnstile() {
    if (!TURNSTILE_SITE_KEY || (window.turnstile && typeof window.turnstile.render === "function")) { renderTurnstile(); return; }
    if (turnstileLoading) return;
    turnstileLoading = true;
    var s = document.createElement("script");
    s.setAttribute("data-cfasync", "false");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad";
    s.async = true;
    s.defer = true;
    document.head.appendChild(s);
  }
  window.onTurnstileLoad = renderTurnstile;
  var fEl = $("f");
  if (fEl) {
    fEl.addEventListener("focusin", loadTurnstile, { once: true });
    fEl.addEventListener("pointerdown", loadTurnstile, { once: true });
  }

  function boom() {
    if (reduce) return;
    var cv = $("cv");
    var x = cv.getContext("2d");
    cv.width = innerWidth;
    cv.height = innerHeight;
    var cols = MODES[mode].bg.concat(["#ffffff", "#ffe066"]);
    var P = [];
    for (var i = 0; i < 140; i++) {
      P.push({
        x: innerWidth / 2,
        y: innerHeight * 0.55,
        vx: (Math.random() - 0.5) * 16,
        vy: -Math.random() * 16 - 4,
        s: 5 + Math.random() * 7,
        r: Math.random() * 6,
        vr: (Math.random() - 0.5) * 0.4,
        c: cols[i % cols.length],
        l: 0
      });
    }
    (function f() {
      x.clearRect(0, 0, cv.width, cv.height);
      var alive = false;
      P.forEach(function (p) {
        p.l++;
        p.vy += 0.35;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        if (p.y < cv.height + 20 && p.l < 140) {
          alive = true;
          x.save();
          x.translate(p.x, p.y);
          x.rotate(p.r);
          x.fillStyle = p.c;
          x.globalAlpha = Math.max(0, 1 - p.l / 140);
          x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6);
          x.restore();
        }
      });
      if (alive) requestAnimationFrame(f);
      else x.clearRect(0, 0, cv.width, cv.height);
    })();
  }

  function success(anon) {
    try { navigator.vibrate && navigator.vibrate(40); } catch (e) {}
    $("bub").classList.add("fly");
    boom();
    setTimeout(function () {
      $("formView").hidden = true;
      $("done").hidden = false;
      $("doneEmoji").textContent = MODES[mode].e;
      $("doneText").textContent = anon
        ? "Your secret is safe with me. Your identity stays hidden."
        : "Thanks! I’ll get back to you soon.";
      $("send").disabled = false;
    }, reduce ? 0 : 750);
  }

  if ($("again")) {
    $("again").onclick = function () {
      if ($("f")) $("f").reset();
      setMode(mode);
    };
  }

  function show(t) {
    var msg = document.createElement("div");
    msg.className = "msg";
    msg.textContent = t;
    $("out").replaceChildren(msg);
  }

  function isRateLimited() {
    try {
      var n = Date.now();
      var l = JSON.parse(localStorage.getItem("aaa_sent") || "[]").filter(function (t) {
        return n - t < 3600000;
      });
      return l.length >= 25;
    } catch (e) {}
    return false;
  }

  function recordSend() {
    try {
      var n = Date.now();
      var l = JSON.parse(localStorage.getItem("aaa_sent") || "[]").filter(function (t) {
        return n - t < 3600000;
      });
      l.push(n);
      localStorage.setItem("aaa_sent", JSON.stringify(l));
    } catch (e) {}
  }

  $("f").addEventListener("submit", function (e) {
    e.preventDefault();
    var text = $("body").value.trim();
    if (!text) {
      show("Write something first 🙂");
      return;
    }
    if ($("hp").value) return;

    var m = MODES[mode];
    var p = { category: mode, body: text };
    if (recipientHandle) p.recipient_handle = recipientHandle;
    if (!m.anon) {
      p.name = $("name").value.trim();
      p.email = $("email").value.trim();
      p.subject = $("subject").value.trim();
      if (p.email && !/^\S+@\S+\.\S+$/.test(p.email)) {
        show("That email doesn’t look right.");
        return;
      }
    }

    if (!SUPABASE_URL) {
      show("This preview isn’t connected to an inbox yet, so nothing was sent.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      show("Verification isn’t ready yet — wait a second and try again.");
      return;
    }
    if (isRateLimited()) {
      show("You’ve sent 25 messages in the last hour. Please try again later.");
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
          if (!r.ok) {
            var reason = d.error || d.message || ("Server returned HTTP " + r.status + ".");
            throw new Error(reason);
          }
          recordSend();
          success(m.anon);
        });
      })
      .catch(function (err) {
        var msg = (err && err.message) ? err.message : "Network error — please check your connection.";
        show("Not sent: " + msg);
        $("out").scrollIntoView({ behavior: "smooth", block: "nearest" });
        $("send").disabled = false;
      })
      .then(function () {
        turnstileToken = "";
        if (window.turnstile && turnstileWidgetId !== null) {
          window.turnstile.reset(turnstileWidgetId);
        }
      });
  });

  window.addEventListener("hashchange", function () {
    var k = location.hash.slice(1).toLowerCase();
    if (MODES[k] && k !== mode) setMode(k);
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      setTimeout(function () {
        navigator.serviceWorker.register("../sw.js").catch(function () {});
      }, 1500);
    });
  }
})();
