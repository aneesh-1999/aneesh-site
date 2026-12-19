(function () {
  var $ = function (id) { return document.getElementById(id); };
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";
  var SESSION_KEY = "aaa_creator_session";
  var currentProfile = null;
  var currentUser = null;
  var messages = [];
  var deferredInstall = null;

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
  function showStatus(el, kind, text) {
    if (!el) return;
    el.replaceChildren();
    if (!text) return;
    var box = document.createElement("div");
    box.className = "msg " + kind;
    box.textContent = text;
    el.appendChild(box);
  }
  function showView(which) {
    $("appLoginView").hidden = which !== "login";
    $("appOnboardView").hidden = which !== "onboard";
    $("appInboxView").hidden = which !== "inbox";
    $("appLogoutBtn").hidden = which === "login";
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
          if ($("onboardHandle") && guessHandle.length >= 3) $("onboardHandle").value = guessHandle;
          showView("onboard");
          return;
        }
        currentProfile = prof;
        enterInbox(sess);
      })
      .catch(function () { showView("login"); });
  }

  function enterInbox(sess) {
    showView("inbox");
    var shareUrl = location.origin + "/u/" + currentProfile.handle;
    $("appHandleTitle").textContent = "@" + currentProfile.handle;
    $("appShareUrl").textContent = shareUrl;
    $("appOpenPublic").href = "/u/" + encodeURIComponent(currentProfile.handle);
    $("appPauseToggle").checked = !!currentProfile.is_paused;
    loadMessages(sess);
  }

  function loadMessages(sess) {
    var s = sess || getSession();
    if (!s || !currentProfile) return;
    fetch(SUPABASE_URL + "/rest/v1/messages?recipient_id=eq." + encodeURIComponent(currentProfile.id) + "&select=*&order=created_at.desc", {
      headers: authHeaders(s.access_token)
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        messages = Array.isArray(rows) ? rows : [];
        renderMessages();
      })
      .catch(function () {});
  }

  function renderMessages() {
    var list = $("appMsgList");
    list.replaceChildren();
    var unread = messages.filter(function (m) { return !m.is_read; }).length;
    var replied = messages.filter(function (m) { return Boolean(m.reply && m.reply.trim()); }).length;
    $("appStatUnread").textContent = String(unread);
    $("appStatTotal").textContent = String(messages.length);
    $("appStatReplied").textContent = String(replied);

    if (!messages.length) {
      var empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = "No messages yet. Share your link to start receiving anonymous questions!";
      list.appendChild(empty);
      return;
    }

    messages.forEach(function (m) {
      var card = document.createElement("article");
      card.className = "msg-card" + (m.is_read ? "" : " unread");

      var head = document.createElement("div");
      head.className = "msg-head";
      var tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = m.category;
      head.appendChild(tag);
      var time = document.createElement("time");
      try { time.textContent = new Date(m.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }); } catch (e) {}
      head.appendChild(time);
      card.appendChild(head);

      var body = document.createElement("p");
      body.className = "msg-body";
      body.textContent = m.body;
      card.appendChild(body);

      var replyBox = document.createElement("div");
      replyBox.className = "msg-reply-box";
      var replyInput = document.createElement("textarea");
      replyInput.className = "reply-input";
      replyInput.rows = 2;
      replyInput.placeholder = "Write a reply…";
      replyInput.value = m.reply || "";
      replyBox.appendChild(replyInput);
      card.appendChild(replyBox);

      var actions = document.createElement("div");
      actions.className = "msg-actions";

      var saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn-sm primary";
      saveBtn.textContent = "Save reply";
      saveBtn.onclick = function () {
        var s = getSession();
        if (!s) return;
        fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(m.id), {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(s.access_token)),
          body: JSON.stringify({ reply: replyInput.value.trim() || null, is_read: true })
        }).then(function (r) {
          if (r.ok) { m.reply = replyInput.value.trim(); m.is_read = true; renderMessages(); }
        });
      };

      var photoBtn = document.createElement("button");
      photoBtn.type = "button";
      photoBtn.className = "btn-sm";
      photoBtn.textContent = "Reply as photo";
      photoBtn.onclick = function () {
        if (window.ReplyPhotoStudio && currentProfile) {
          window.ReplyPhotoStudio.open(m, replyInput.value, "@" + currentProfile.handle + " · anishdallakoti.com.np/u/" + currentProfile.handle);
        }
      };

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-sm danger";
      delBtn.textContent = "Delete";
      delBtn.onclick = function () {
        if (!window.confirm("Delete this message?")) return;
        var s = getSession();
        if (!s) return;
        fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(m.id), {
          method: "DELETE",
          headers: authHeaders(s.access_token)
        }).then(function (r) {
          if (r.ok) { messages = messages.filter(function (x) { return x.id !== m.id; }); renderMessages(); }
        });
      };

      actions.appendChild(saveBtn);
      actions.appendChild(photoBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  $("googleLoginBtn").addEventListener("click", function () {
    if (!SUPABASE_URL) {
      showStatus($("appLoginOut"), "err", "Supabase config missing.");
      return;
    }
    var redirectTo = location.origin + "/Askanything/";
    location.href = SUPABASE_URL + "/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent(redirectTo);
  });

  $("onboardForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var sess = getSession();
    if (!sess || !currentUser) return;
    var handle = $("onboardHandle").value.trim().toLowerCase().replace(/^@/, "");
    var name = $("onboardName").value.trim();
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) {
      showStatus($("onboardOut"), "err", "Handle must be 3–24 lowercase letters, numbers, or underscores.");
      return;
    }
    if (!name) {
      showStatus($("onboardOut"), "err", "Enter a display name.");
      return;
    }
    $("onboardBtn").disabled = true;
    var meta = currentUser.user_metadata || {};
    fetch(SUPABASE_URL + "/rest/v1/profiles", {
      method: "POST",
      headers: Object.assign({ Prefer: "return=representation" }, authHeaders(sess.access_token)),
      body: JSON.stringify({
        id: currentUser.id,
        handle: handle,
        display_name: name,
        avatar_url: meta.avatar_url || meta.picture || null
      })
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) throw new Error(d.message || "Handle may already be taken.");
          currentProfile = Array.isArray(d) ? d[0] : d;
          enterInbox(sess);
        });
      })
      .catch(function (err) {
        showStatus($("onboardOut"), "err", err && err.message ? err.message : "Could not create profile.");
      })
      .then(function () { $("onboardBtn").disabled = false; });
  });

  $("appCopyBtn").addEventListener("click", function () {
    if (!currentProfile) return;
    var url = location.origin + "/u/" + currentProfile.handle;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () {
        showStatus($("appOut"), "ok", "Link copied!");
      }).catch(function () {});
    }
  });

  $("appShareBtn").addEventListener("click", function () {
    if (!currentProfile) return;
    var url = location.origin + "/u/" + currentProfile.handle;
    if (navigator.share) {
      navigator.share({ title: "Ask @" + currentProfile.handle + " anything", url: url }).catch(function () {});
    } else {
      $("appCopyBtn").click();
    }
  });

  $("appRefreshBtn").addEventListener("click", function () { loadMessages(); });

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
        showStatus($("appOut"), "ok", nextPaused ? "Messages paused." : "Messages resumed.");
      }
    });
  });

  $("appLogoutBtn").addEventListener("click", function () {
    saveSession(null);
    currentProfile = null;
    currentUser = null;
    showView("login");
  });

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstall = e;
    $("appInstallBtn").hidden = false;
  });
  $("appInstallBtn").addEventListener("click", function () {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    deferredInstall = null;
    $("appInstallBtn").hidden = true;
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      setTimeout(function () { navigator.serviceWorker.register("../sw.js").catch(function () {}); }, 1500);
    });
  }

  ensureSession().then(function (sess) {
    if (sess && currentUser) loadProfileAndEnter(sess);
    else showView("login");
  });
})();
