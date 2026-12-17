(function () {
  var $ = function (id) { return document.getElementById(id); };
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";
  var TURNSTILE_SITE_KEY = config.TURNSTILE_SITE_KEY || "";

  var turnstileToken = "";
  var turnstileWidgetId = null;
  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var MODES = {
    ask: {
      title: "Ask me anything",
      hint: "Questions, confessions, or random thoughts — totally anonymous.",
      label: "Your question",
      ph: "Ask me anything anonymously…",
      btn: "Send anonymously ✨",
      lock: "🔒 I can’t see who sends this",
      emoji: "🎉",
      themeColor: "#ec4899",
      anon: true,
      max: 300,
      ideas: [
        "What’s the best place you’ve seen in Malta?",
        "What’s your dream app to build?",
        "What do you miss most about Nepal?",
        "Tell me a secret you’ve never shared",
        "One habit you’re trying to build?",
        "Favorite old song right now?"
      ]
    },
    roast: {
      title: "Roast me",
      hint: "Brutally honest, in good fun. Don’t hold back 🔥",
      label: "Your roast",
      ph: "Go ahead, roast me… 🔥",
      btn: "Roast anonymously 🔥",
      lock: "🔒 Anonymous roast — no hard feelings",
      emoji: "🔥",
      themeColor: "#dc2626",
      anon: true,
      max: 300,
      ideas: [
        "Jack of all trades, master of…",
        "Your camera roll is just Malta walls",
        "How many unfinished side projects do you have?",
        "You listen to songs older than your laptop",
        "Still calling it ‘teaching myself full-stack’?"
      ]
    },
    feedback: {
      title: "Project feedback",
      hint: "Honest thoughts on Sur Music, Leftovers, or this site 💡",
      label: "Your feedback",
      ph: "Which app or idea, and what would make it better?",
      btn: "Send feedback 💡",
      lock: "🔒 Anonymous feedback — be honest",
      emoji: "💡",
      themeColor: "#2563eb",
      anon: true,
      max: 300,
      ideas: [
        "I’d love a feature that…",
        "The design could improve by…",
        "Sur Music needs…",
        "Leftovers would be awesome if…",
        "Something confusing on your site is…"
      ]
    },
    contact: {
      title: "Contact me",
      hint: "A direct message. Add your email if you’d like a reply 💌",
      label: "Your message",
      ph: "Hi Aneesh, let’s talk about…",
      btn: "Send message 💌",
      lock: "💌 Direct message to Aneesh",
      emoji: "💌",
      themeColor: "#7c3aed",
      anon: false,
      max: 1000,
      ideas: [
        "Let’s collaborate on an app!",
        "I have a project idea for you…",
        "Quick IT / tech question…"
      ]
    }
  };

  var mode = "ask";
  var currentIdeas = [];

  function buzz(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern || 15);
    } catch (e) {}
  }

  function pickIdeas(pool, prev) {
    if (pool.length <= 3) return pool.slice();
    var copy = pool.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    var picked = copy.slice(0, 3);
    if (prev && prev.length === 3 && picked.join("|") === prev.join("|")) {
      picked = copy.slice(1, 4);
    }
    return picked;
  }

  function renderChips() {
    var box = $("chips");
    box.innerHTML = "";
    currentIdeas.forEach(function (text) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = text;
      b.onclick = function () {
        $("body").value = text;
        $("n").textContent = String(text.length);
        $("body").focus();
        buzz(10);
      };
      box.appendChild(b);
    });
  }

  function showError(text) {
    var out = $("out");
    out.innerHTML = "";
    if (!text) return;
    var d = document.createElement("div");
    d.className = "msg err";
    d.textContent = text;
    out.appendChild(d);
  }

  function setMode(k, updateHash) {
    if (!MODES[k]) k = "ask";
    mode = k;
    var m = MODES[k];
    document.documentElement.setAttribute("data-mode", k);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", m.themeColor);

    document.querySelectorAll(".tab").forEach(function (t) {
      t.setAttribute("aria-selected", t.dataset.k === k ? "true" : "false");
    });

    $("modeTitle").textContent = m.title;
    $("lockBadge").textContent = m.lock;
    $("hint").textContent = m.hint;
    $("bodyLabel").textContent = m.label;
    $("body").placeholder = m.ph;
    $("body").maxLength = m.max;
    $("maxN").textContent = String(m.max);
    $("send").textContent = m.btn;
    $("contactFields").hidden = m.anon;
    $("n").textContent = String($("body").value.length);

    currentIdeas = pickIdeas(m.ideas);
    renderChips();
    showError("");

    $("formState").hidden = false;
    $("successState").hidden = true;

    if (updateHash && window.location.hash !== "#" + k) {
      if (history.replaceState) {
        history.replaceState(null, "", "#" + k);
      } else {
        window.location.hash = k;
      }
    }
  }

  function modeFromHash() {
    var h = (window.location.hash || "").replace(/^#/, "").toLowerCase();
    return MODES[h] ? h : "ask";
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
  window.addEventListener("load", renderTurnstile);
  renderTurnstile();

  function rateOk() {
    try {
      var n = Date.now();
      var list = JSON.parse(localStorage.getItem("aaa_sent") || "[]").filter(function (t) {
        return n - t < 3600000;
      });
      if (list.length >= 5) return false;
      list.push(n);
      localStorage.setItem("aaa_sent", JSON.stringify(list));
    } catch (e) {}
    return true;
  }

  function launchConfetti() {
    if (reducedMotion) return;
    var canvas = $("confetti");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var w = (canvas.width = window.innerWidth);
    var h = (canvas.height = window.innerHeight);
    var colors = ["#ec4899", "#f97316", "#facc15", "#2dd4bf", "#a78bfa", "#ffffff"];
    var pieces = [];
    for (var i = 0; i < 65; i++) {
      pieces.push({
        x: w / 2 + (Math.random() - 0.5) * 120,
        y: h * 0.45,
        vx: (Math.random() - 0.5) * 12,
        vy: -Math.random() * 11 - 4,
        size: Math.random() * 7 + 5,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25
      });
    }
    var frame = 0;
    function tick() {
      frame++;
      ctx.clearRect(0, 0, w, h);
      pieces.forEach(function (p) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.35;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      });
      if (frame < 95) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    }
    requestAnimationFrame(tick);
  }

  document.querySelectorAll(".tab").forEach(function (t) {
    t.onclick = function () {
      buzz(12);
      setMode(t.dataset.k, true);
    };
  });

  window.addEventListener("hashchange", function () {
    setMode(modeFromHash(), false);
  });

  $("shuffleBtn").addEventListener("click", function () {
    buzz(12);
    currentIdeas = pickIdeas(MODES[mode].ideas, currentIdeas);
    renderChips();
  });

  $("body").addEventListener("input", function () {
    $("n").textContent = String($("body").value.length);
  });

  $("anotherBtn").addEventListener("click", function () {
    buzz(12);
    $("formState").hidden = false;
    $("successState").hidden = true;
    $("body").focus();
  });

  $("f").addEventListener("submit", function (e) {
    e.preventDefault();
    var text = $("body").value.trim();
    if (!text) {
      showError("Write a message first.");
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
        showError("That email doesn’t look right.");
        return;
      }
    }

    if (!SUPABASE_URL) {
      showError("This preview isn’t connected to an inbox yet, so nothing was sent.");
      return;
    }

    if (!rateOk()) {
      showError("You’ve sent a few messages already. Please try again in an hour.");
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      showError("Please complete the verification check first.");
      return;
    }

    p.token = turnstileToken;
    $("send").disabled = true;
    showError("");

    fetch(SUPABASE_URL + "/functions/v1/send-message", {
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
          $("successEmoji").textContent = m.emoji;
          $("successText").textContent = m.anon
            ? "Your message is in Aneesh’s inbox. Your identity stays hidden."
            : "Your message was sent! I’ll get back to you soon.";
          $("formState").hidden = true;
          $("successState").hidden = false;
          buzz([20, 40, 30]);
          launchConfetti();
        });
      })
      .catch(function (err) {
        showError(err && err.message ? err.message : "Something went wrong. Please try again.");
      })
      .then(function () {
        turnstileToken = "";
        if (window.turnstile && turnstileWidgetId !== null) {
          window.turnstile.reset(turnstileWidgetId);
        }
        $("send").disabled = false;
      });
  });

  setMode(modeFromHash(), false);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("../sw.js").catch(function () {});
  }
})();
