(function () {
  var $ = function (id) { return document.getElementById(id); };
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";
  var VAPID_PUBLIC_KEY = config.VAPID_PUBLIC_KEY || "";
  var pollTimer = null;
  var SESSION_KEY = "aaa_creator_session";
  var currentProfile = null;
  var currentUser = null;
  var messages = [];
  var toastTimer = null;
  var initQuery = new URLSearchParams(location.search);
  var queryHandle = (initQuery.get("u") || initQuery.get("handle") || "").trim().toLowerCase().replace(/^@/, "");
  if (queryHandle) {
    location.replace("/u/?handle=" + encodeURIComponent(queryHandle));
    return;
  }

  var deferredInstall = null;

  function toast(text) {
    var el = $("appToast");
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (e) { return null; }
  }
  function saveSession(s) {
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }
  function authHeaders(token) {
    return {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + (token || SUPABASE_ANON_KEY)
    };
  }
  function showAlert(el, kind, text) {
    if (!el) return;
    el.replaceChildren();
    if (!text) return;
    var box = document.createElement("div");
    box.className = "msg-alert" + (kind === "err" ? " err" : "");
    box.textContent = text;
    el.appendChild(box);
  }

  var DEFAULT_AVATAR = "/icons/avatars/default.svg";
  var AVATARS = [
    { id: "default", cat: "fun", label: "Spark (Default)", url: "/icons/avatars/default.svg" },
    { id: "cat", cat: "animals", label: "Cat", url: "/icons/avatars/cat.svg" },
    { id: "fox", cat: "animals", label: "Fox", url: "/icons/avatars/fox.svg" },
    { id: "panda", cat: "animals", label: "Panda", url: "/icons/avatars/panda.svg" },
    { id: "bunny", cat: "animals", label: "Bunny", url: "/icons/avatars/bunny.svg" },
    { id: "frog", cat: "animals", label: "Frog", url: "/icons/avatars/frog.svg" },
    { id: "human-cool", cat: "humans", label: "Cool Shades", url: "/icons/avatars/human-cool.svg" },
    { id: "human-girl", cat: "humans", label: "Classic Girl", url: "/icons/avatars/human-girl.svg" },
    { id: "human-dev", cat: "humans", label: "Headphones", url: "/icons/avatars/human-dev.svg" },
    { id: "anime-hero", cat: "anime", label: "Anime Hero", url: "/icons/avatars/anime-hero.svg" },
    { id: "anime-neko", cat: "anime", label: "Anime Neko", url: "/icons/avatars/anime-neko.svg" },
    { id: "anime-cyber", cat: "anime", label: "Cyber Visor", url: "/icons/avatars/anime-cyber.svg" },
    { id: "robot", cat: "fun", label: "Bot", url: "/icons/avatars/robot.svg" }
  ];
  var onboardAvatar = DEFAULT_AVATAR;
  var settingsAvatar = DEFAULT_AVATAR;
  var settingsCat = "all";

  function safeAvatarUrl(url) {
    if (url && /^(\/icons\/avatars\/[a-z0-9-]+\.svg|https?:\/\/)/i.test(url)) return url;
    return DEFAULT_AVATAR;
  }

  function renderAvatarGrid(gridEl, cat, selectedUrl, onPick) {
    if (!gridEl) return;
    gridEl.replaceChildren();
    AVATARS.filter(function (a) { return !cat || cat === "all" || a.cat === cat; }).forEach(function (a) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "avatar-opt" + (selectedUrl === a.url ? " is-selected" : "");
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", selectedUrl === a.url ? "true" : "false");
      btn.setAttribute("aria-label", a.label);
      btn.title = a.label;
      var img = document.createElement("img");
      img.src = a.url;
      img.alt = a.label;
      img.width = 48;
      img.height = 48;
      btn.appendChild(img);
      btn.onclick = function () { onPick(a.url); };
      gridEl.appendChild(btn);
    });
  }

  var PREFS_KEY = "aaa_prefs";
  var ACCENTS = {
    violet: ["#7c3aed", "#a855f7", "rgba(124, 58, 237, .18)"],
    pink: ["#ec1187", "#ff5c39", "rgba(236, 17, 135, .18)"],
    blue: ["#2563eb", "#0ea5e9", "rgba(37, 99, 235, .18)"],
    teal: ["#0d9488", "#14b8a6", "rgba(13, 148, 136, .18)"],
    orange: ["#f97316", "#fb923c", "rgba(249, 115, 22, .18)"]
  };
  var inboxFilter = "all";

  function loadPrefs() {
    try {
      return Object.assign({
        themeMode: localStorage.getItem("theme") || "system",
        accent: "violet",
        storyStyle: "sunset",
        fontSize: "default",
        reducedMotion: false,
        autoRead: true,
        confirmDelete: true,
        notifMessages: true,
        notifSecurity: true
      }, JSON.parse(localStorage.getItem(PREFS_KEY) || "{}"));
    } catch (e) {
      return { themeMode: "system", accent: "violet", storyStyle: "sunset", fontSize: "default", reducedMotion: false, autoRead: true, confirmDelete: true, notifMessages: true, notifSecurity: true };
    }
  }

  function savePrefs(patch) {
    var next = Object.assign(loadPrefs(), patch || {});
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch (e) {}
    applyPrefs(next);
    return next;
  }

  function applyPrefs(p) {
    var root = document.documentElement;
    if (p.themeMode === "light" || p.themeMode === "dark") {
      root.setAttribute("data-theme", p.themeMode);
      try { localStorage.setItem("theme", p.themeMode); } catch (e) {}
    } else {
      root.removeAttribute("data-theme");
      try { localStorage.removeItem("theme"); } catch (e) {}
    }
    var ac = ACCENTS[p.accent] || ACCENTS.violet;
    root.style.setProperty("--accent", ac[0]);
    root.style.setProperty("--accent-2", ac[1]);
    root.style.setProperty("--glow", ac[2]);
    root.style.fontSize = p.fontSize === "small" ? "15px" : (p.fontSize === "large" ? "17.5px" : "16px");
    if (p.reducedMotion) root.setAttribute("data-reduce-motion", "true");
    else root.removeAttribute("data-reduce-motion");
  }
  applyPrefs(loadPrefs());

  function showView(which) {
    $("appLandingView").hidden = which !== "landing";
    $("appAuthView").hidden = which !== "auth";
    $("appOnboardView").hidden = which !== "onboard";
    $("appInboxView").hidden = which !== "inbox";
    if ($("appSettingsView")) $("appSettingsView").hidden = which !== "settings";
    $("appNavSignIn").hidden = which !== "landing";
    $("appLogoutBtn").hidden = which !== "inbox" && which !== "onboard" && which !== "settings";
    var inApp = which === "inbox" || which === "settings";
    $("appUserChip").hidden = !inApp;
    if ($("appSettingsBtn")) $("appSettingsBtn").hidden = !inApp;
    if ($("appBottomNav")) {
      $("appBottomNav").hidden = !inApp;
      document.body.classList.toggle("has-bottom-nav", inApp);
      $("appBottomNav").querySelectorAll("[data-bnav]").forEach(function (b) {
        b.classList.toggle("is-active", b.dataset.bnav === which);
      });
    }
  }

  // Theme toggle
  if ($("appThemeBtn")) {
    $("appThemeBtn").addEventListener("click", function () {
      var root = document.documentElement;
      var cur = root.getAttribute("data-theme") ||
        (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      var next = cur === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  // Live handle preview + unique availability check
  var RESERVED_HANDLES = {
    aaa: 1, admin: 1, api: 1, app: 1, u: 1, login: 1, signup: 1,
    privacy: 1, terms: 1, support: 1, help: 1, inbox: 1, settings: 1,
    notes: 1, askanything: 1
  };
  var handleCheckTimer = null;
  var handleCheckSeq = 0;
  var handleAvailable = false;

  function setHandleFeedback(state, text, suggestion) {
    var st = $("handleStatus");
    var sug = $("handleSuggest");
    if (st) {
      st.className = "handle-status" + (state ? " " + state : "");
      st.textContent = text || "";
    }
    if (sug) {
      if (suggestion) {
        sug.textContent = "Try @" + suggestion;
        sug.dataset.val = suggestion;
        sug.hidden = false;
      } else {
        sug.hidden = true;
        sug.dataset.val = "";
      }
    }
    if ($("onboardBtn")) $("onboardBtn").disabled = state !== "ok";
  }

  function checkHandleAvailability(raw) {
    var clean = String(raw || "").trim().toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]+/g, "");
    if ($("onboardPreview")) {
      $("onboardPreview").textContent = "anishdallakoti.com.np/Askanything/" + (clean || "yourname");
    }
    handleAvailable = false;
    if (!clean) {
      setHandleFeedback("", "", "");
      if ($("onboardBtn")) $("onboardBtn").disabled = false;
      return Promise.resolve(false);
    }
    if (!/^[a-z0-9_]{3,24}$/.test(clean)) {
      setHandleFeedback("err", "Use 3–24 lowercase letters, numbers, or underscores.", "");
      return Promise.resolve(false);
    }
    if (RESERVED_HANDLES[clean]) {
      setHandleFeedback("err", "@" + clean + " is reserved. Pick another username.", clean.slice(0, 19) + "_" + Math.floor(10 + Math.random() * 89));
      return Promise.resolve(false);
    }
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      handleAvailable = true;
      setHandleFeedback("ok", "✓ @" + clean + " looks good.", "");
      return Promise.resolve(true);
    }
    var seq = ++handleCheckSeq;
    setHandleFeedback("", "Checking @" + clean + "…", "");
    return fetch(SUPABASE_URL + "/rest/v1/profiles?handle=eq." + encodeURIComponent(clean) + "&select=id&limit=1", {
      headers: authHeaders()
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (seq !== handleCheckSeq) return false;
        var taken = Array.isArray(rows) && rows.length > 0;
        if (taken) {
          handleAvailable = false;
          var alt = clean.slice(0, 19) + "_" + Math.floor(10 + Math.random() * 89);
          setHandleFeedback("err", "✕ @" + clean + " is already taken. Choose a different username.", alt);
          return false;
        }
        handleAvailable = true;
        setHandleFeedback("ok", "✓ @" + clean + " is available!", "");
        return true;
      })
      .catch(function () {
        if (seq !== handleCheckSeq) return false;
        handleAvailable = true;
        if ($("onboardBtn")) $("onboardBtn").disabled = false;
        return true;
      });
  }

  if ($("onboardHandle")) {
    $("onboardHandle").addEventListener("input", function () {
      clearTimeout(handleCheckTimer);
      var val = $("onboardHandle").value;
      handleCheckTimer = setTimeout(function () { checkHandleAvailability(val); }, 260);
    });
  }

  if ($("handleSuggest")) {
    $("handleSuggest").addEventListener("click", function () {
      var val = $("handleSuggest").dataset.val;
      if (!val || !$("onboardHandle")) return;
      $("onboardHandle").value = val;
      checkHandleAvailability(val);
    });
  }

  function parseHashSession() {
    if (!location.hash || location.hash.indexOf("access_token=") === -1) return null;
    var params = new URLSearchParams(location.hash.slice(1));
    var access = params.get("access_token");
    if (!access) return null;
    var sess = {
      access_token: access,
      refresh_token: params.get("refresh_token") || "",
      expires_at: Math.floor(Date.now() / 1000) + (parseInt(params.get("expires_in") || "3600", 10))
    };
    saveSession(sess);
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    return sess;
  }

  function ensureSession() {
    var hashSess = parseHashSession();
    var sess = hashSess || getSession();
    if (!sess || !sess.access_token) return Promise.resolve(null);
    return fetch(SUPABASE_URL + "/auth/v1/user", { headers: authHeaders(sess.access_token) })
      .then(function (r) {
        if (r.ok) return r.json().then(function (u) { currentUser = u; return sess; });
        if (!sess.refresh_token) return null;
        return fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ refresh_token: sess.refresh_token })
        }).then(function (rr) { return rr.ok ? rr.json() : null; }).then(function (ns) {
          if (!ns || !ns.access_token) return null;
          saveSession(ns);
          return fetch(SUPABASE_URL + "/auth/v1/user", { headers: authHeaders(ns.access_token) })
            .then(function (ur) { return ur.ok ? ur.json() : null; })
            .then(function (u) { currentUser = u; return u ? ns : null; });
        });
      })
      .catch(function () { return null; });
  }

  function loadProfileAndEnter(sess) {
    fetch(SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(currentUser.id) + "&select=*", {
      headers: authHeaders(sess.access_token)
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var prof = Array.isArray(rows) && rows[0];
        if (!prof) {
          var meta = (currentUser && currentUser.user_metadata) || {};
          var guessName = meta.full_name || meta.name || (currentUser.email || "").split("@")[0] || "";
          var guessHandle = guessName.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24);
          if ($("onboardName") && guessName) $("onboardName").value = guessName;
          if ($("onboardHandle") && guessHandle.length >= 3) {
            $("onboardHandle").value = guessHandle;
            checkHandleAvailability(guessHandle);
          }
          onboardAvatar = safeAvatarUrl(meta.avatar_url || meta.picture || DEFAULT_AVATAR);
          function pickOnboardAvatar(url) {
            onboardAvatar = url;
            renderAvatarGrid($("onboardAvatarGrid"), "all", onboardAvatar, pickOnboardAvatar);
          }
          renderAvatarGrid($("onboardAvatarGrid"), "all", onboardAvatar, pickOnboardAvatar);
          showView("onboard");
          return;
        }
        currentProfile = prof;
        enterInbox(sess);
      })
      .catch(function () { showView("landing"); });
  }

  function enterInbox(sess) {
    showView("inbox");
    var shareUrl = location.origin + "/Askanything/" + currentProfile.handle;
    var av = safeAvatarUrl(currentProfile.avatar_url);
    $("appHandleTitle").textContent = "@" + currentProfile.handle;
    $("appUserHandle").textContent = "@" + currentProfile.handle;
    if ($("dashDisplayName")) $("dashDisplayName").textContent = currentProfile.display_name || currentProfile.handle;
    $("appUserAvatar").src = av;
    if ($("dashAvatarImg")) $("dashAvatarImg").src = av;
    $("appShareUrl").textContent = shareUrl;
    var isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    $("appOpenPublic").href = isLocal
      ? "/u/?handle=" + encodeURIComponent(currentProfile.handle)
      : "/Askanything/" + encodeURIComponent(currentProfile.handle);
    $("appPauseToggle").checked = !!currentProfile.is_paused;
    messages = [];
    loadMessages(sess);
    if ("Notification" in window && Notification.permission === "granted") {
      subscribeCreatorPush();
    }
    clearInterval(pollTimer);
    var pollOwnerId = currentProfile.id;
    pollTimer = setInterval(function () {
      var s = getSession();
      if (!s || !currentProfile || currentProfile.id !== pollOwnerId) return;
      fetch(SUPABASE_URL + "/rest/v1/messages?recipient_id=eq." + encodeURIComponent(pollOwnerId) + "&select=*&order=created_at.desc", {
        headers: authHeaders(s.access_token)
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (rows) {
          if (!Array.isArray(rows) || !currentProfile || currentProfile.id !== pollOwnerId) return;
          if (rows.length > messages.length && messages.length >= 0) {
            var newest = rows[0];
            var wasPresent = messages.some(function (m) { return m.id === newest.id; });
            if (newest && !wasPresent) {
              toast("New anonymous message!");
              if (loadPrefs().notifMessages && "Notification" in window && Notification.permission === "granted") {
                try {
                  new Notification("New " + newest.category + " message", {
                    body: newest.body.slice(0, 110),
                    icon: "/icons/icon-192.png"
                  });
                } catch (e) {}
              }
            }
          }
          messages = rows;
          renderMessages();
        })
        .catch(function () {});
    }, 30000);
  }

  function showSkeletons() {
    var list = $("appMsgList");
    if (!list) return;
    list.replaceChildren();
    for (var i = 0; i < 3; i++) {
      var sk = document.createElement("div");
      sk.className = "skeleton";
      list.appendChild(sk);
    }
  }

  function loadMessages(sess) {
    var s = sess || getSession();
    if (!s || !currentProfile) return;
    var targetId = currentProfile.id;
    messages = [];
    showSkeletons();
    fetch(SUPABASE_URL + "/rest/v1/messages?recipient_id=eq." + encodeURIComponent(targetId) + "&select=*&order=created_at.desc", {
      headers: authHeaders(s.access_token)
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!currentProfile || currentProfile.id !== targetId) return;
        messages = Array.isArray(rows) ? rows : [];
        renderMessages();
      })
      .catch(function () {
        if (!currentProfile || currentProfile.id !== targetId) return;
        renderMessages();
      });
  }

  function renderMessages() {
    var list = $("appMsgList");
    list.replaceChildren();
    var unread = messages.filter(function (m) { return !m.is_read && !m.is_archived; }).length;
    $("appStatTotal").textContent = String(messages.filter(function (m) { return !m.is_archived; }).length);
    $("appStatUnread").textContent = String(unread);
    if ($("bottomUnreadBadge")) {
      $("bottomUnreadBadge").textContent = unread > 99 ? "99+" : String(unread);
      $("bottomUnreadBadge").hidden = unread === 0;
    }

    var filtered = messages.filter(function (m) {
      if (inboxFilter === "unread") return !m.is_read && !m.is_archived;
      if (inboxFilter === "archived") return !!m.is_archived;
      return !m.is_archived;
    });

    if (!filtered.length) {
      var empty = document.createElement("div");
      empty.className = "empty-card";
      var h3 = document.createElement("h3");
      h3.textContent = inboxFilter === "all" ? "Your inbox is waiting" : "Nothing in " + inboxFilter;
      var p = document.createElement("p");
      p.textContent = inboxFilter === "all"
        ? "Copy your personal link above and share it on Instagram or Snapchat to get your first anonymous message."
        : "No messages match this filter right now.";
      empty.appendChild(h3);
      empty.appendChild(p);
      if (inboxFilter === "all") {
        var copyCta = document.createElement("button");
        copyCta.type = "button";
        copyCta.className = "btn primary sm";
        copyCta.textContent = "Copy your link";
        copyCta.onclick = function () { $("appCopyBtn").click(); };
        empty.appendChild(copyCta);
      }
      list.appendChild(empty);
      return;
    }

    filtered.forEach(function (m) {
      var card = document.createElement("article");
      card.className = "msg-card" + (m.is_read ? "" : " unread");

      var head = document.createElement("div");
      head.className = "msg-head";
      var badge = document.createElement("span");
      badge.className = "anon-badge";
      if (!m.is_read) {
        var dot = document.createElement("span");
        dot.className = "unread-dot";
        badge.appendChild(dot);
      }
      badge.appendChild(document.createTextNode("Anonymous · " + m.category));
      head.appendChild(badge);
      var time = document.createElement("time");
      try { time.textContent = new Date(m.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }); } catch (e) {}
      head.appendChild(time);
      card.appendChild(head);

      var body = document.createElement("p");
      body.className = "msg-body";
      body.textContent = m.body;
      card.appendChild(body);

      var replyInput = document.createElement("textarea");
      replyInput.rows = 2;
      replyInput.placeholder = "Write a reply…";
      replyInput.value = m.reply || "";
      card.appendChild(replyInput);

      var actions = document.createElement("div");
      actions.className = "msg-actions";

      var saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn sm";
      saveBtn.textContent = m.reply ? "Update reply" : "Save reply";
      saveBtn.onclick = function () {
        var s = getSession();
        if (!s) return;
        fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(m.id), {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(s.access_token)),
          body: JSON.stringify({ reply: replyInput.value.trim() || null, is_read: true })
        }).then(function (r) {
          if (r.ok) {
            m.reply = replyInput.value.trim();
            m.is_read = true;
            renderMessages();
            toast("Reply saved");
          }
        });
      };

      var photoBtn = document.createElement("button");
      photoBtn.type = "button";
      photoBtn.className = "btn primary sm";
      photoBtn.textContent = "Reply as Story";
      photoBtn.onclick = function () {
        if (loadPrefs().autoRead && !m.is_read) {
          var s = getSession();
          if (s) {
            fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(m.id), {
              method: "PATCH",
              headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(s.access_token)),
              body: JSON.stringify({ is_read: true })
            }).then(function (r) { if (r.ok) { m.is_read = true; renderMessages(); } });
          }
        }
        if (window.ReplyPhotoStudio && currentProfile) {
          window.ReplyPhotoStudio.open(
            m,
            replyInput.value,
            "@" + currentProfile.handle + " · anishdallakoti.com.np/Askanything/" + currentProfile.handle
          );
        }
      };

      var readBtn = document.createElement("button");
      readBtn.type = "button";
      readBtn.className = "btn sm";
      readBtn.textContent = m.is_read ? "Mark unread" : "Mark read";
      readBtn.onclick = function () {
        var s = getSession();
        if (!s) return;
        var nextRead = !m.is_read;
        fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(m.id), {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(s.access_token)),
          body: JSON.stringify({ is_read: nextRead })
        }).then(function (r) {
          if (r.ok) { m.is_read = nextRead; renderMessages(); }
        });
      };

      var archBtn = document.createElement("button");
      archBtn.type = "button";
      archBtn.className = "btn sm";
      archBtn.textContent = m.is_archived ? "Unarchive" : "Archive";
      archBtn.onclick = function () {
        var s = getSession();
        if (!s) return;
        var nextArch = !m.is_archived;
        fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(m.id), {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(s.access_token)),
          body: JSON.stringify({ is_archived: nextArch })
        }).then(function (r) {
          if (r.ok) {
            m.is_archived = nextArch;
            renderMessages();
            toast(nextArch ? "Archived" : "Moved to inbox");
          }
        });
      };

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn danger sm";
      delBtn.textContent = "Delete";
      delBtn.onclick = function () {
        if (loadPrefs().confirmDelete && !window.confirm("Delete this message?")) return;
        var s = getSession();
        if (!s) return;
        fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(m.id), {
          method: "DELETE",
          headers: authHeaders(s.access_token)
        }).then(function (r) {
          if (r.ok) {
            messages = messages.filter(function (x) { return x.id !== m.id; });
            renderMessages();
            toast("Message deleted");
          }
        });
      };

      actions.appendChild(photoBtn);
      actions.appendChild(saveBtn);
      actions.appendChild(readBtn);
      actions.appendChild(archBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  // Navigation buttons
  $("heroGetLinkBtn").addEventListener("click", function () { showView("auth"); });
  if ($("heroGetLinkBtn2")) $("heroGetLinkBtn2").addEventListener("click", function () { showView("auth"); });
  $("appNavSignIn").addEventListener("click", function () { showView("auth"); });
  $("authBackBtn").addEventListener("click", function () { showView("landing"); });

  // Interactive landing mode preview
  var NGL_MODES = {
    ask: {
      pill: "💬 Ask me anything",
      prompt: "“Honestly, your playlists are undefeated. Drop the link already.”",
      reply: "Working on a fresh one tonight — sending the link soon! 🎧",
      title: "Ask me anything",
      sub: "Curious about something? Spill it. Totally anonymous, zero login needed."
    },
    roast: {
      pill: "🔥 Roast me",
      prompt: "“Your sleep schedule is just a suggestion at this point 💀”",
      reply: "Guilty as charged. Coffee is doing all the heavy lifting today ☕",
      title: "Roast me (keep it fun)",
      sub: "Give me your best honest roast. Don’t hold back — I can take it."
    },
    feedback: {
      pill: "🚀 Feedback",
      prompt: "“Love the new dark mode, makes reading at night way easier!”",
      reply: "Thank you! More clean polish coming this week 🚀",
      title: "Drop some feedback",
      sub: "What should I build, fix, or improve next? Honest thoughts welcome."
    },
    contact: {
      pill: "💌 Say hi",
      prompt: "“Hey! Saw your story and wanted to collab on a weekend project.”",
      reply: "Always down to build cool stuff — just sent you an email back!",
      title: "Say hi",
      sub: "A direct message. Add your email if you want a reply."
    }
  };
  if ($("nglModeSwitch")) {
    $("nglModeSwitch").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      var k = btn.dataset.mode;
      var cfg = NGL_MODES[k];
      if (!cfg) return;
      $("nglModeSwitch").querySelectorAll("[data-mode]").forEach(function (b) {
        var active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      if ($("nglModeBanner")) $("nglModeBanner").dataset.mode = k;
      if ($("nglBannerTitle")) $("nglBannerTitle").textContent = cfg.title;
      if ($("nglBannerSub")) $("nglBannerSub").textContent = cfg.sub;
      if ($("mockModePill")) $("mockModePill").textContent = cfg.pill;
      if ($("mockPromptText")) $("mockPromptText").textContent = cfg.prompt;
      if ($("mockReplyText")) $("mockReplyText").textContent = cfg.reply;
    });
  }

  $("googleLoginBtn").addEventListener("click", function () {
    if (!SUPABASE_URL) {
      showAlert($("appLoginOut"), "err", "Supabase config missing.");
      return;
    }
    var redirectTo = location.origin + "/Askanything/";
    location.href = SUPABASE_URL + "/auth/v1/authorize?provider=google&prompt=select_account&redirect_to=" + encodeURIComponent(redirectTo);
  });

  function emailAuth(isSignUp) {
    var email = $("authEmail").value.trim();
    var password = $("authPassword").value;
    if (!email || password.length < 6) {
      showAlert($("appLoginOut"), "err", "Enter a valid email and a password (6+ characters).");
      return;
    }
    showAlert($("appLoginOut"), "", "");
    var endpoint = isSignUp
      ? SUPABASE_URL + "/auth/v1/signup"
      : SUPABASE_URL + "/auth/v1/token?grant_type=password";
    fetch(endpoint, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ email: email, password: password })
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) throw new Error(d.error_description || d.msg || "Authentication failed.");
          return d;
        });
      })
      .then(function (d) {
        if (d.access_token) {
          saveSession(d);
          return ensureSession().then(function (sess) {
            if (sess && currentUser) loadProfileAndEnter(sess);
          });
        }
        showAlert($("appLoginOut"), "ok", "Check your email to confirm your account, then sign in.");
      })
      .catch(function (err) {
        showAlert($("appLoginOut"), "err", err && err.message ? err.message : "Could not sign in.");
      });
  }

  $("emailAuthForm").addEventListener("submit", function (e) {
    e.preventDefault();
    emailAuth(false);
  });
  $("emailSignUpBtn").addEventListener("click", function () { emailAuth(true); });

  $("onboardForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var sess = getSession();
    if (!sess || !currentUser) return;
    var handle = $("onboardHandle").value.trim().toLowerCase().replace(/^@/, "");
    var name = $("onboardName").value.trim();
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) {
      showAlert($("onboardOut"), "err", "Handle must be 3–24 lowercase letters, numbers, or underscores.");
      return;
    }
    if (RESERVED_HANDLES[handle]) {
      showAlert($("onboardOut"), "err", "@" + handle + " is reserved. Pick a different username.");
      return;
    }
    if (!name) {
      showAlert($("onboardOut"), "err", "Enter a display name.");
      return;
    }
    $("onboardBtn").disabled = true;
    showAlert($("onboardOut"), "", "");
    var meta = currentUser.user_metadata || {};
    checkHandleAvailability(handle).then(function (ok) {
      if (!ok) {
        showAlert($("onboardOut"), "err", "That username (@" + handle + ") is already taken. Pick a different one.");
        return;
      }
      return fetch(SUPABASE_URL + "/rest/v1/profiles", {
        method: "POST",
        headers: Object.assign({ Prefer: "return=representation" }, authHeaders(sess.access_token)),
        body: JSON.stringify({
          id: currentUser.id,
          handle: handle,
          display_name: name,
          avatar_url: onboardAvatar || DEFAULT_AVATAR
        })
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok) {
              var msg = (d && (d.message || d.error_description || d.details)) || "";
              if (r.status === 409 || /duplicate|unique|23505/i.test(msg)) {
                throw new Error("That username (@" + handle + ") is already taken. Pick a different one.");
              }
              throw new Error(msg || "Could not create profile.");
            }
            currentProfile = Array.isArray(d) ? d[0] : d;
            enterInbox(sess);
          });
        });
    })
      .catch(function (err) {
        showAlert($("onboardOut"), "err", err && err.message ? err.message : "Could not create profile.");
      })
      .then(function () { $("onboardBtn").disabled = !handleAvailable; });
  });

  $("appCopyBtn").addEventListener("click", function () {
    if (!currentProfile) return;
    var url = location.origin + "/Askanything/" + currentProfile.handle;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () { toast("Link copied!"); }).catch(function () {});
    }
  });

  $("appShareBtn").addEventListener("click", function () {
    if (!currentProfile) return;
    var url = location.origin + "/Askanything/" + currentProfile.handle;
    if (navigator.share) {
      navigator.share({ title: "Ask @" + currentProfile.handle + " anything", url: url }).catch(function () {});
    } else {
      $("appCopyBtn").click();
    }
  });

  $("appRefreshBtn").addEventListener("click", function () {
    loadMessages();
    toast("Refreshed");
  });

  $("appPauseToggle").addEventListener("change", function () {
    var sess = getSession();
    if (!sess || !currentProfile) return;
    var nextPaused = $("appPauseToggle").checked;
    fetch(SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(currentProfile.id), {
      method: "PATCH",
      headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(sess.access_token)),
      body: JSON.stringify({ is_paused: nextPaused })
    }).then(function (r) {
      if (r.ok) {
        currentProfile.is_paused = nextPaused;
        toast(nextPaused ? "Messages paused" : "Messages resumed");
      }
    });
  });

  $("appLogoutBtn").addEventListener("click", function () {
    clearInterval(pollTimer);
    var sess = getSession();
    if (sess && "serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then(function (reg) { return reg.pushManager && reg.pushManager.getSubscription(); })
        .then(function (sub) {
          if (!sub || !sub.endpoint) return;
          return fetch(SUPABASE_URL + "/rest/v1/rpc/unclaim_push_subscription", {
            method: "POST",
            headers: authHeaders(sess.access_token),
            body: JSON.stringify({ p_endpoint: sub.endpoint })
          });
        })
        .catch(function () {});
    }
    if (sess && sess.access_token && SUPABASE_URL) {
      fetch(SUPABASE_URL + "/auth/v1/logout", {
        method: "POST",
        headers: authHeaders(sess.access_token)
      }).catch(function () {});
    }
    saveSession(null);
    currentProfile = null;
    currentUser = null;
    messages = [];
    if ($("appMsgList")) $("appMsgList").replaceChildren();
    if ($("appStatTotal")) $("appStatTotal").textContent = "0";
    if ($("appStatUnread")) $("appStatUnread").textContent = "0";
    if ($("bottomUnreadBadge")) $("bottomUnreadBadge").hidden = true;
    showView("landing");
    toast("Signed out");
  });

  function isStandaloneMode() {
    return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  }

  function updateInstallUi() {
    var standalone = isStandaloneMode();
    if ($("appInstallBtn")) $("appInstallBtn").hidden = standalone;
    if ($("pwaInstallBtn")) $("pwaInstallBtn").hidden = standalone;
    var dismissed = false;
    try { dismissed = localStorage.getItem("aaa_install_dismissed") === "1"; } catch (e) {}
    if ($("pwaInstallBanner")) $("pwaInstallBanner").hidden = standalone || dismissed;
  }

  function showInstallHelp() {
    var ua = navigator.userAgent || "";
    var isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if ($("installHelpSteps")) {
      $("installHelpSteps").textContent = isIos
        ? "On iPhone/iPad Safari: tap the Share button at the bottom of your screen, then choose “Add to Home Screen”."
        : "In Chrome or Edge: open the browser menu (⋮) and tap “Install app” or “Add to Home Screen”.";
    }
    if ($("installHelpModal")) $("installHelpModal").hidden = false;
  }

  function triggerInstall() {
    if (deferredInstall) {
      try {
        Promise.resolve(deferredInstall.prompt())
          .then(function () { return deferredInstall && deferredInstall.userChoice; })
          .then(function (res) {
            if (res && res.outcome === "accepted") {
              deferredInstall = null;
              if ($("pwaInstallBanner")) $("pwaInstallBanner").hidden = true;
              if ($("appInstallBtn")) $("appInstallBtn").hidden = true;
            }
          })
          .catch(function () { showInstallHelp(); });
        return;
      } catch (e) {
        showInstallHelp();
        return;
      }
    }
    showInstallHelp();
  }

  updateInstallUi();
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstall = e;
    updateInstallUi();
  });
  window.addEventListener("appinstalled", function () {
    deferredInstall = null;
    if ($("appInstallBtn")) $("appInstallBtn").hidden = true;
    if ($("pwaInstallBanner")) $("pwaInstallBanner").hidden = true;
    toast("Ask Anythings installed!");
  });

  if ($("appInstallBtn")) $("appInstallBtn").addEventListener("click", triggerInstall);
  if ($("pwaBannerInstallBtn")) $("pwaBannerInstallBtn").addEventListener("click", triggerInstall);
  if ($("pwaBannerCloseBtn")) {
    $("pwaBannerCloseBtn").addEventListener("click", function () {
      if ($("pwaInstallBanner")) $("pwaInstallBanner").hidden = true;
      try { localStorage.setItem("aaa_install_dismissed", "1"); } catch (e) {}
    });
  }
  if ($("installHelpClose")) {
    $("installHelpClose").addEventListener("click", function () { $("installHelpModal").hidden = true; });
  }
  if ($("installHelpModal")) {
    $("installHelpModal").addEventListener("click", function (e) {
      if (e.target === $("installHelpModal")) $("installHelpModal").hidden = true;
    });
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      setTimeout(function () { navigator.serviceWorker.register("../sw.js").catch(function () {}); }, 1500);
    });
  }

  // Full Grouped Settings & Profile Management
  var settingsHandleTimer = null;
  var settingsHandleSeq = 0;
  var settingsHandleOk = true;

  if ($("inboxFilterBar")) {
    $("inboxFilterBar").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-filter]");
      if (!btn) return;
      inboxFilter = btn.dataset.filter || "all";
      $("inboxFilterBar").querySelectorAll("[data-filter]").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      renderMessages();
    });
  }

  function markAllMessagesRead() {
    var s = getSession();
    if (!s || !currentProfile) return;
    fetch(SUPABASE_URL + "/rest/v1/messages?recipient_id=eq." + encodeURIComponent(currentProfile.id) + "&is_read=eq.false", {
      method: "PATCH",
      headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(s.access_token)),
      body: JSON.stringify({ is_read: true })
    }).then(function (r) {
      if (r.ok) {
        messages.forEach(function (m) { m.is_read = true; });
        renderMessages();
        toast("All messages marked as read");
      }
    });
  }

  if ($("inboxMarkAllReadBtn")) $("inboxMarkAllReadBtn").addEventListener("click", markAllMessagesRead);
  if ($("settingsMarkAllReadBtn")) $("settingsMarkAllReadBtn").addEventListener("click", markAllMessagesRead);

  function setSettingsHandleFeedback(state, text, suggestion) {
    var st = $("settingsHandleStatus");
    var sug = $("settingsHandleSuggest");
    if (st) {
      st.className = "handle-status" + (state ? " " + state : "");
      st.textContent = text || "";
    }
    if (sug) {
      if (suggestion) {
        sug.textContent = "Try @" + suggestion;
        sug.dataset.val = suggestion;
        sug.hidden = false;
      } else {
        sug.hidden = true;
        sug.dataset.val = "";
      }
    }
    settingsHandleOk = state === "ok";
    if ($("settingsSaveBtn")) $("settingsSaveBtn").disabled = !settingsHandleOk;
  }

  function checkSettingsHandle(raw) {
    var clean = String(raw || "").trim().toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]+/g, "");
    if (currentProfile && clean === currentProfile.handle) {
      setSettingsHandleFeedback("ok", "✓ Your current username", "");
      return Promise.resolve(true);
    }
    if (!/^[a-z0-9_]{3,24}$/.test(clean)) {
      setSettingsHandleFeedback("err", "Use 3–24 lowercase letters, numbers, or underscores.", "");
      return Promise.resolve(false);
    }
    if (RESERVED_HANDLES[clean]) {
      setSettingsHandleFeedback("err", "@" + clean + " is reserved.", clean.slice(0, 19) + "_" + Math.floor(10 + Math.random() * 89));
      return Promise.resolve(false);
    }
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      setSettingsHandleFeedback("ok", "✓ @" + clean + " looks good.", "");
      return Promise.resolve(true);
    }
    var seq = ++settingsHandleSeq;
    setSettingsHandleFeedback("", "Checking @" + clean + "…", "");
    return fetch(SUPABASE_URL + "/rest/v1/profiles?handle=eq." + encodeURIComponent(clean) + "&select=id&limit=1", {
      headers: authHeaders()
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (seq !== settingsHandleSeq) return false;
        var taken = Array.isArray(rows) && rows.length > 0 && (!currentProfile || rows[0].id !== currentProfile.id);
        if (taken) {
          var alt = clean.slice(0, 19) + "_" + Math.floor(10 + Math.random() * 89);
          setSettingsHandleFeedback("err", "✕ @" + clean + " is already taken.", alt);
          return false;
        }
        setSettingsHandleFeedback("ok", "✓ @" + clean + " is available!", "");
        return true;
      })
      .catch(function () {
        if (seq !== settingsHandleSeq) return false;
        setSettingsHandleFeedback("ok", "", "");
        return true;
      });
  }

  function refreshSettingsAvatars() {
    if ($("settingsAvatarPreview")) $("settingsAvatarPreview").src = safeAvatarUrl(settingsAvatar);
    renderAvatarGrid($("settingsAvatarGrid"), settingsCat, settingsAvatar, function (url) {
      settingsAvatar = url;
      if ($("settingsAvatarUrl")) $("settingsAvatarUrl").value = "";
      refreshSettingsAvatars();
    });
  }

  function syncSettingsControls() {
    var prefs = loadPrefs();
    if ($("prefAutoRead")) $("prefAutoRead").checked = !!prefs.autoRead;
    if ($("prefConfirmDelete")) $("prefConfirmDelete").checked = !!prefs.confirmDelete;
    if ($("prefStoryStyle")) $("prefStoryStyle").value = prefs.storyStyle || "sunset";
    if ($("prefFontSize")) $("prefFontSize").value = prefs.fontSize || "default";
    if ($("prefReducedMotion")) $("prefReducedMotion").checked = !!prefs.reducedMotion;
    if ($("prefNotifMessages")) $("prefNotifMessages").checked = !!prefs.notifMessages;
    if ($("prefNotifSecurity")) $("prefNotifSecurity").checked = !!prefs.notifSecurity;
    if ($("prefThemeControl")) {
      $("prefThemeControl").querySelectorAll("[data-theme-val]").forEach(function (b) {
        b.classList.toggle("is-active", b.dataset.themeVal === (prefs.themeMode || "system"));
      });
    }
    if ($("prefAccentRow")) {
      $("prefAccentRow").querySelectorAll("[data-accent]").forEach(function (b) {
        b.classList.toggle("is-active", b.dataset.accent === (prefs.accent || "violet"));
      });
    }
    if ($("notifPermStatus")) {
      $("notifPermStatus").textContent = ("Notification" in window) ? Notification.permission : "Unsupported in this browser";
    }
    if ($("pwaStandaloneStatus")) {
      var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
      $("pwaStandaloneStatus").textContent = standalone ? "Installed (Standalone App)" : "Browser tab";
    }
    if ($("pwaOnlineStatus")) {
      $("pwaOnlineStatus").textContent = navigator.onLine ? "Online" : "Offline";
    }
    if ($("pwaInstallBtn")) {
      $("pwaInstallBtn").hidden = isStandaloneMode();
    }
  }

  function openSettings() {
    if (!currentProfile) return;
    showView("settings");
    selectSettingsTab("sec-profile");
    settingsAvatar = safeAvatarUrl(currentProfile.avatar_url);
    settingsCat = "all";
    if ($("avatarCatTabs")) {
      $("avatarCatTabs").querySelectorAll(".av-cat").forEach(function (b) {
        var on = b.dataset.cat === "all";
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
    }
    if ($("settingsAvatarUrl")) {
      $("settingsAvatarUrl").value = /^https?:\/\//i.test(currentProfile.avatar_url || "") ? currentProfile.avatar_url : "";
    }
    if ($("settingsDisplayName")) $("settingsDisplayName").value = currentProfile.display_name || "";
    if ($("settingsHandle")) $("settingsHandle").value = currentProfile.handle || "";
    if ($("settingsBio")) $("settingsBio").value = currentProfile.bio || "";
    if ($("settingsProfileTheme")) $("settingsProfileTheme").value = currentProfile.profile_theme || "default";
    if ($("settingsBlockedWords")) {
      $("settingsBlockedWords").value = Array.isArray(currentProfile.blocked_words) ? currentProfile.blocked_words.join(", ") : "";
    }
    if ($("settingsWordsOut")) $("settingsWordsOut").textContent = "";
    if ($("settingsPauseToggle")) $("settingsPauseToggle").checked = !!currentProfile.is_paused;
    var isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    var pubHref = isLocal ? "/u/?handle=" + encodeURIComponent(currentProfile.handle) : "/Askanything/" + encodeURIComponent(currentProfile.handle);
    if ($("settingsPreviewPublicBtn")) $("settingsPreviewPublicBtn").href = pubHref;
    if ($("settingsPublicUrl")) $("settingsPublicUrl").textContent = location.origin + "/Askanything/" + currentProfile.handle;
    if ($("secAccountEmail")) $("secAccountEmail").textContent = (currentUser && currentUser.email) || "—";
    if ($("secProviders")) {
      var provs = (currentUser && currentUser.app_metadata && currentUser.app_metadata.providers) || [];
      $("secProviders").textContent = provs.length ? provs.join(", ") : "email";
    }
    if ($("settingsUploadStatus")) $("settingsUploadStatus").textContent = "";
    showAlert($("settingsOut"), "", "");
    setSettingsHandleFeedback("ok", "✓ Your current username", "");
    refreshSettingsAvatars();
    syncSettingsControls();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeSettings() {
    showView("inbox");
  }

  function selectSettingsTab(secId) {
    if ($("settingsNav")) {
      $("settingsNav").querySelectorAll(".s-nav-item").forEach(function (a) {
        var on = a.dataset.sec === secId;
        a.classList.toggle("is-active", on);
        a.setAttribute("aria-selected", on ? "true" : "false");
      });
    }
    document.querySelectorAll("#appSettingsView .s-card").forEach(function (c) {
      c.classList.toggle("is-active", c.id === secId);
    });
  }

  if ($("appSettingsBtn")) $("appSettingsBtn").addEventListener("click", openSettings);
  if ($("dashEditProfileBtn")) $("dashEditProfileBtn").addEventListener("click", openSettings);
  if ($("settingsBackBtn")) $("settingsBackBtn").addEventListener("click", closeSettings);
  if ($("settingsNav")) {
    $("settingsNav").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sec]");
      if (!btn) return;
      selectSettingsTab(btn.dataset.sec);
    });
  }
  if ($("appBottomNav")) {
    $("appBottomNav").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-bnav]");
      if (!btn) return;
      var target = btn.dataset.bnav;
      if (target === "inbox") {
        closeSettings();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (target === "share") {
        showView("inbox");
        $("appShareBtn").click();
      } else if (target === "settings") {
        openSettings();
      }
    });
  }

  if ($("settingsAvatarFile")) {
    $("settingsAvatarFile").addEventListener("change", function () {
      var file = $("settingsAvatarFile").files && $("settingsAvatarFile").files[0];
      var st = $("settingsUploadStatus");
      if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
        if (st) { st.className = "handle-status err"; st.textContent = "Choose a PNG, JPEG, or WebP image."; }
        $("settingsAvatarFile").value = "";
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        if (st) { st.className = "handle-status err"; st.textContent = "Image must be under 2 MB."; }
        $("settingsAvatarFile").value = "";
        return;
      }
      var sess = getSession();
      if (!sess || !currentUser || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
        if (st) { st.className = "handle-status err"; st.textContent = "Sign in to upload a photo."; }
        $("settingsAvatarFile").value = "";
        return;
      }
      var ext = file.type === "image/png" ? "png" : (file.type === "image/webp" ? "webp" : "jpg");
      var objectPath = currentUser.id + "/avatar-" + Date.now() + "." + ext;
      if (st) { st.className = "handle-status"; st.textContent = "Uploading photo…"; }
      fetch(SUPABASE_URL + "/storage/v1/object/avatars/" + objectPath, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: "Bearer " + sess.access_token,
          "Content-Type": file.type,
          "x-upsert": "true"
        },
        body: file
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok) throw new Error((d && (d.message || d.error)) || "Upload failed.");
            return SUPABASE_URL + "/storage/v1/object/public/avatars/" + objectPath;
          });
        })
        .then(function (publicUrl) {
          settingsAvatar = publicUrl;
          if ($("settingsAvatarUrl")) $("settingsAvatarUrl").value = publicUrl;
          if ($("settingsAvatarPreview")) $("settingsAvatarPreview").src = publicUrl;
          return fetch(SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(currentUser.id), {
            method: "PATCH",
            headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(sess.access_token)),
            body: JSON.stringify({ avatar_url: publicUrl })
          }).then(function (pr) {
            if (pr.ok && currentProfile) {
              currentProfile.avatar_url = publicUrl;
              if ($("appUserAvatar")) $("appUserAvatar").src = publicUrl;
              if ($("dashAvatarImg")) $("dashAvatarImg").src = publicUrl;
            }
          });
        })
        .then(function () {
          refreshSettingsAvatars();
          if (st) { st.className = "handle-status ok"; st.textContent = "✓ Photo uploaded and saved!"; }
          toast("Avatar updated");
        })
        .catch(function (err) {
          if (st) { st.className = "handle-status err"; st.textContent = (err && err.message) || "Upload failed."; }
        })
        .then(function () { $("settingsAvatarFile").value = ""; });
    });
  }

  if ($("settingsRemoveAvatarBtn")) {
    $("settingsRemoveAvatarBtn").addEventListener("click", function () {
      settingsAvatar = DEFAULT_AVATAR;
      if ($("settingsAvatarUrl")) $("settingsAvatarUrl").value = "";
      refreshSettingsAvatars();
      toast("Avatar reset to default (save to apply)");
    });
  }

  if ($("settingsCopyLinkBtn")) {
    $("settingsCopyLinkBtn").addEventListener("click", function () { $("appCopyBtn").click(); });
  }
  if ($("settingsShareLinkBtn")) {
    $("settingsShareLinkBtn").addEventListener("click", function () { $("appShareBtn").click(); });
  }

  if ($("avatarCatTabs")) {
    $("avatarCatTabs").addEventListener("click", function (e) {
      var btn = e.target.closest(".av-cat");
      if (!btn) return;
      settingsCat = btn.dataset.cat || "all";
      $("avatarCatTabs").querySelectorAll(".av-cat").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      refreshSettingsAvatars();
    });
  }

  if ($("settingsAvatarUrl")) {
    $("settingsAvatarUrl").addEventListener("input", function () {
      var val = $("settingsAvatarUrl").value.trim();
      if (/^https?:\/\//i.test(val)) {
        settingsAvatar = val;
        if ($("settingsAvatarPreview")) $("settingsAvatarPreview").src = val;
      }
    });
  }

  if ($("settingsHandle")) {
    $("settingsHandle").addEventListener("input", function () {
      clearTimeout(settingsHandleTimer);
      var val = $("settingsHandle").value;
      settingsHandleTimer = setTimeout(function () { checkSettingsHandle(val); }, 260);
    });
  }

  if ($("settingsHandleSuggest")) {
    $("settingsHandleSuggest").addEventListener("click", function () {
      var val = $("settingsHandleSuggest").dataset.val;
      if (!val || !$("settingsHandle")) return;
      $("settingsHandle").value = val;
      checkSettingsHandle(val);
    });
  }

  if ($("settingsPauseToggle")) {
    $("settingsPauseToggle").addEventListener("change", function () {
      $("appPauseToggle").checked = $("settingsPauseToggle").checked;
      $("appPauseToggle").dispatchEvent(new Event("change"));
    });
  }

  if ($("settingsSaveWordsBtn")) {
    $("settingsSaveWordsBtn").addEventListener("click", function () {
      var sess = getSession();
      if (!sess || !currentProfile) return;
      var raw = ($("settingsBlockedWords") ? $("settingsBlockedWords").value : "") || "";
      var list = raw.split(",").map(function (w) { return w.trim().toLowerCase(); }).filter(Boolean);
      var out = $("settingsWordsOut");
      $("settingsSaveWordsBtn").disabled = true;
      fetch(SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(currentProfile.id), {
        method: "PATCH",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(sess.access_token)),
        body: JSON.stringify({ blocked_words: list })
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not save blocked words.");
          currentProfile.blocked_words = list;
          if (out) { out.className = "handle-status ok"; out.textContent = "✓ Blocked words saved (" + list.length + ")"; }
          toast("Blocked words updated");
        })
        .catch(function (err) {
          if (out) { out.className = "handle-status err"; out.textContent = (err && err.message) || "Save failed."; }
        })
        .then(function () { $("settingsSaveWordsBtn").disabled = false; });
    });
  }

  if ($("settingsForm")) {
    $("settingsForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var sess = getSession();
      if (!sess || !currentProfile) return;
      var nextName = ($("settingsDisplayName").value || "").trim();
      var nextHandle = ($("settingsHandle").value || "").trim().toLowerCase().replace(/^@/, "");
      var nextBio = ($("settingsBio") ? $("settingsBio").value : "").trim().slice(0, 160);
      var nextTheme = ($("settingsProfileTheme") ? $("settingsProfileTheme").value : "default") || "default";
      var customUrl = ($("settingsAvatarUrl") ? $("settingsAvatarUrl").value : "").trim();
      var nextAvatar = /^https?:\/\//i.test(customUrl) ? customUrl : safeAvatarUrl(settingsAvatar);
      var nextPaused = !!$("settingsPauseToggle").checked;
      if (!nextName) {
        showAlert($("settingsOut"), "err", "Enter a display name.");
        return;
      }
      $("settingsSaveBtn").disabled = true;
      showAlert($("settingsOut"), "", "");
      checkSettingsHandle(nextHandle).then(function (ok) {
        if (!ok) {
          showAlert($("settingsOut"), "err", "Please choose an available username.");
          return;
        }
        return fetch(SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(currentProfile.id), {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=representation" }, authHeaders(sess.access_token)),
          body: JSON.stringify({
            display_name: nextName,
            handle: nextHandle,
            bio: nextBio,
            profile_theme: nextTheme,
            avatar_url: nextAvatar,
            is_paused: nextPaused
          })
        })
          .then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (d) {
              if (!r.ok) {
                var msg = (d && (d.message || d.details)) || "";
                if (r.status === 409 || /duplicate|unique|23505/i.test(msg)) {
                  throw new Error("That username (@" + nextHandle + ") is already taken.");
                }
                throw new Error(msg || "Could not save profile.");
              }
              currentProfile = Array.isArray(d) && d[0] ? d[0] : Object.assign({}, currentProfile, {
                display_name: nextName,
                handle: nextHandle,
                bio: nextBio,
                profile_theme: nextTheme,
                avatar_url: nextAvatar,
                is_paused: nextPaused
              });
              enterInbox(sess);
              showView("settings");
              if ($("settingsPublicUrl")) $("settingsPublicUrl").textContent = location.origin + "/Askanything/" + currentProfile.handle;
              showAlert($("settingsOut"), "ok", "Profile saved!");
              toast("Profile updated");
            });
          });
      })
        .catch(function (err) {
          showAlert($("settingsOut"), "err", err && err.message ? err.message : "Could not save profile.");
        })
        .then(function () { $("settingsSaveBtn").disabled = !settingsHandleOk; });
    });
  }

  // Preferences & Appearance listeners
  if ($("prefAutoRead")) $("prefAutoRead").addEventListener("change", function () { savePrefs({ autoRead: $("prefAutoRead").checked }); toast("Preference saved"); });
  if ($("prefConfirmDelete")) $("prefConfirmDelete").addEventListener("change", function () { savePrefs({ confirmDelete: $("prefConfirmDelete").checked }); toast("Preference saved"); });
  if ($("prefReducedMotion")) $("prefReducedMotion").addEventListener("change", function () { savePrefs({ reducedMotion: $("prefReducedMotion").checked }); toast("Motion preference saved"); });
  if ($("prefStoryStyle")) $("prefStoryStyle").addEventListener("change", function () { savePrefs({ storyStyle: $("prefStoryStyle").value }); toast("Default Story theme saved"); });
  if ($("prefFontSize")) $("prefFontSize").addEventListener("change", function () { savePrefs({ fontSize: $("prefFontSize").value }); toast("Font size updated"); });
  if ($("prefNotifMessages")) $("prefNotifMessages").addEventListener("change", function () { savePrefs({ notifMessages: $("prefNotifMessages").checked }); toast("Saved"); });
  if ($("prefNotifSecurity")) $("prefNotifSecurity").addEventListener("change", function () { savePrefs({ notifSecurity: $("prefNotifSecurity").checked }); toast("Saved"); });

  if ($("prefThemeControl")) {
    $("prefThemeControl").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-theme-val]");
      if (!btn) return;
      savePrefs({ themeMode: btn.dataset.themeVal });
      syncSettingsControls();
      toast("Theme updated");
    });
  }
  if ($("prefAccentRow")) {
    $("prefAccentRow").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-accent]");
      if (!btn) return;
      savePrefs({ accent: btn.dataset.accent });
      syncSettingsControls();
      toast("Accent colour updated");
    });
  }

  function urlBase64ToUint8Array(base64String) {
    var padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    var base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    var rawData = atob(base64);
    var outputArray = new Uint8Array(rawData.length);
    for (var i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
    return outputArray;
  }

  function subscribeCreatorPush() {
    var sess = getSession();
    if (!sess || !currentUser || !VAPID_PUBLIC_KEY || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      return Promise.resolve(false);
    }
    return navigator.serviceWorker.ready
      .then(function (reg) {
        return reg.pushManager.getSubscription().then(function (sub) {
          if (sub) return sub;
          return reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
          });
        });
      })
      .then(function (sub) {
        var json = sub.toJSON();
        var keys = (json && json.keys) || {};
        if (!json || !json.endpoint || !keys.p256dh || !keys.auth) return false;
        return fetch(SUPABASE_URL + "/rest/v1/rpc/claim_push_subscription", {
          method: "POST",
          headers: authHeaders(sess.access_token),
          body: JSON.stringify({
            p_endpoint: json.endpoint,
            p_p256dh: keys.p256dh,
            p_auth: keys.auth
          })
        }).then(function (r) { return r.ok; });
      })
      .catch(function () { return false; });
  }

  if ($("notifEnableBtn")) {
    $("notifEnableBtn").addEventListener("click", function () {
      if (!("Notification" in window)) {
        toast("Notifications not supported in this browser");
        return;
      }
      Notification.requestPermission().then(function (perm) {
        syncSettingsControls();
        if (perm === "granted") {
          subscribeCreatorPush().then(function (ok) {
            toast(ok ? "Push notifications enabled!" : "Browser notifications enabled");
          });
        } else {
          toast("Permission: " + perm);
        }
      });
    });
  }

  if ($("secPasswordForm")) {
    $("secPasswordForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var sess = getSession();
      if (!sess) return;
      var p1 = ($("secNewPassword").value || "");
      var p2 = ($("secConfirmPassword").value || "");
      if (p1.length < 6) {
        showAlert($("secPasswordOut"), "err", "Password must be at least 6 characters.");
        return;
      }
      if (p1 !== p2) {
        showAlert($("secPasswordOut"), "err", "Passwords do not match.");
        return;
      }
      $("secSavePasswordBtn").disabled = true;
      showAlert($("secPasswordOut"), "", "");
      fetch(SUPABASE_URL + "/auth/v1/user", {
        method: "PUT",
        headers: authHeaders(sess.access_token),
        body: JSON.stringify({ password: p1 })
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok) throw new Error(d.msg || d.error_description || "Could not update password.");
            $("secNewPassword").value = "";
            $("secConfirmPassword").value = "";
            showAlert($("secPasswordOut"), "ok", "Password updated.");
            toast("Password updated");
          });
        })
        .catch(function (err) {
          showAlert($("secPasswordOut"), "err", err && err.message ? err.message : "Could not update password.");
        })
        .then(function () { $("secSavePasswordBtn").disabled = false; });
    });
  }

  if ($("secExportBtn")) {
    $("secExportBtn").addEventListener("click", function () {
      if (!currentProfile) return;
      var payload = {
        exported_at: new Date().toISOString(),
        profile: currentProfile,
        messages: messages
      };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "askanythings-" + currentProfile.handle + ".json";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast("Data exported");
    });
  }

  if ($("secLogoutBtn")) {
    $("secLogoutBtn").addEventListener("click", function () {
      $("appLogoutBtn").click();
    });
  }

  window.addEventListener("online", function () { if ($("pwaOnlineStatus")) $("pwaOnlineStatus").textContent = "Online"; });
  window.addEventListener("offline", function () { if ($("pwaOnlineStatus")) $("pwaOnlineStatus").textContent = "Offline"; });

  if ($("pwaInstallBtn")) {
    $("pwaInstallBtn").addEventListener("click", function () { $("appInstallBtn").click(); });
  }
  if ($("pwaUpdateBtn")) {
    $("pwaUpdateBtn").addEventListener("click", function () {
      var st = $("pwaStatusOut");
      if (!("serviceWorker" in navigator)) {
        if (st) st.textContent = "Service Worker not supported here.";
        return;
      }
      navigator.serviceWorker.getRegistration().then(function (reg) {
        if (!reg) {
          if (st) st.textContent = "No active Service Worker registration found.";
          return;
        }
        return reg.update().then(function () {
          if (st) {
            st.className = "handle-status ok";
            st.textContent = reg.waiting ? "Update ready — reload to apply." : "You’re on the latest version.";
          }
        });
      }).catch(function () {});
    });
  }
  if ($("pwaClearCacheBtn")) {
    $("pwaClearCacheBtn").addEventListener("click", function () {
      var st = $("pwaStatusOut");
      if (!("caches" in window)) {
        if (st) st.textContent = "Cache Storage API unavailable.";
        return;
      }
      caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }).then(function () {
        if (st) {
          st.className = "handle-status ok";
          st.textContent = "App cache cleared (your login session and preferences were preserved).";
        }
        toast("App cache cleared");
      }).catch(function () {});
    });
  }

  ensureSession().then(function (sess) {
    if (sess && currentUser) loadProfileAndEnter(sess);
    else showView("landing");
  });
})();
