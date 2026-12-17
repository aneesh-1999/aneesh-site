(function () {
  var $ = function (id) { return document.getElementById(id); };
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";
  var VAPID_PUBLIC_KEY = config.VAPID_PUBLIC_KEY || "";
  var SESSION_KEY = "aaa_owner_session";
  var deferredInstallPrompt = null;

  var messages = [];
  var activeCategory = "all";

  var CATEGORY_LABELS = {
    ask: "Ask me anything",
    roast: "Roast me",
    feedback: "Project feedback",
    contact: "Contact me"
  };

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch (e) {
      return null;
    }
  }

  function saveSession(session) {
    try {
      if (session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {}
  }

  function showStatus(el, kind, text) {
    el.innerHTML = "";
    if (!text) return;
    var box = document.createElement("div");
    box.className = "msg " + kind;
    box.textContent = text;
    el.appendChild(box);
  }

  function showLoginOnly() {
    $("loginView").hidden = false;
    $("inboxView").hidden = true;
    $("logoutBtn").hidden = true;
    messages = [];
    $("list").innerHTML = "";
  }

  function showInboxView() {
    $("loginView").hidden = true;
    $("inboxView").hidden = false;
    $("logoutBtn").hidden = false;
    initPushUi();
    loadNowStatus();
    loadPolls();
  }

  function loadNowStatus() {
    var input = $("statusInput");
    if (!input || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/site_status?id=eq.1&select=status_text", {
      headers: authHeaders()
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (Array.isArray(rows) && rows[0] && rows[0].status_text) {
          input.value = rows[0].status_text;
        }
      })
      .catch(function () {});
  }

  function authHeaders(token) {
    return {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + (token || SUPABASE_ANON_KEY)
    };
  }

  function refreshAccessToken(session) {
    if (!session || !session.refresh_token) return Promise.resolve(null);
    return fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ refresh_token: session.refresh_token })
    })
      .then(function (r) {
        if (!r.ok) return null;
        return r.json();
      })
      .then(function (data) {
        if (!data || !data.access_token) return null;
        saveSession(data);
        return data;
      })
      .catch(function () { return null; });
  }

  function ensureValidSession() {
    var session = getSession();
    if (!session || !session.access_token || !SUPABASE_URL) {
      return Promise.resolve(null);
    }
    return fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: authHeaders(session.access_token)
    })
      .then(function (r) {
        if (r.ok) return session;
        return refreshAccessToken(session);
      })
      .catch(function () { return null; });
  }

  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short"
      });
    } catch (e) {
      return iso || "";
    }
  }

  function updateUnreadBadge() {
    var unread = messages.filter(function (m) { return !m.is_read; }).length;
    var badge = $("unreadBadge");
    if (unread > 0) {
      badge.textContent = unread + " unread";
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  function renderMessages() {
    var list = $("list");
    list.innerHTML = "";
    updateUnreadBadge();

    var filtered = activeCategory === "all"
      ? messages
      : messages.filter(function (m) { return m.category === activeCategory; });

    if (!filtered.length) {
      var empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = activeCategory === "all"
        ? "No messages yet."
        : "No messages in this category.";
      list.appendChild(empty);
      return;
    }

    filtered.forEach(function (m) {
      var card = document.createElement("article");
      card.className = "msg-card" + (m.is_read ? "" : " unread");

      var head = document.createElement("div");
      head.className = "msg-head";

      var meta = document.createElement("div");
      meta.className = "msg-meta";

      var tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = CATEGORY_LABELS[m.category] || m.category;
      meta.appendChild(tag);

      if (!m.is_read) {
        var unreadTag = document.createElement("span");
        unreadTag.className = "unread-pill";
        unreadTag.textContent = "Unread";
        meta.appendChild(unreadTag);
      }

      var time = document.createElement("time");
      time.dateTime = m.created_at;
      time.textContent = formatDate(m.created_at);

      head.appendChild(meta);
      head.appendChild(time);
      card.appendChild(head);

      if (m.sender_location || m.sender_ip) {
        var originInfo = document.createElement("div");
        originInfo.className = "msg-origin";
        var parts = [];
        if (m.sender_location) parts.push(m.sender_location);
        if (m.sender_ip) parts.push(m.sender_ip);
        originInfo.textContent = "From: " + parts.join(" · ");
        card.appendChild(originInfo);
      }

      if (m.category === "contact" && (m.name || m.email || m.subject)) {
        var contactBox = document.createElement("div");
        contactBox.className = "msg-contact";
        if (m.subject) {
          var subj = document.createElement("b");
          subj.textContent = m.subject;
          contactBox.appendChild(subj);
        }
        var fromParts = [];
        if (m.name) fromParts.push(m.name);
        if (m.email) fromParts.push(m.email);
        if (fromParts.length) {
          var from = document.createElement("span");
          from.textContent = fromParts.join(" · ");
          contactBox.appendChild(from);
        }
        card.appendChild(contactBox);
      }

      var body = document.createElement("p");
      body.className = "msg-body";
      body.textContent = m.body;
      card.appendChild(body);

      var replyBox = document.createElement("div");
      replyBox.className = "msg-reply-box";

      var replyLabel = document.createElement("label");
      var replyId = "reply-" + m.id;
      replyLabel.setAttribute("for", replyId);
      replyLabel.textContent = "Your reply";

      var replyInput = document.createElement("textarea");
      replyInput.id = replyId;
      replyInput.className = "reply-input";
      replyInput.rows = 2;
      replyInput.placeholder = "Write a reply…";
      replyInput.value = m.reply || "";

      replyBox.appendChild(replyLabel);
      replyBox.appendChild(replyInput);
      card.appendChild(replyBox);

      var actions = document.createElement("div");
      actions.className = "msg-actions";

      var saveReplyBtn = document.createElement("button");
      saveReplyBtn.type = "button";
      saveReplyBtn.className = "btn-sm primary";
      saveReplyBtn.textContent = m.reply ? "Update reply" : "Save reply";
      saveReplyBtn.onclick = function () { saveReply(m, replyInput.value, saveReplyBtn); };

      var shareBtn = document.createElement("button");
      shareBtn.type = "button";
      shareBtn.className = "btn-sm";
      shareBtn.textContent = "Reply as photo";
      shareBtn.onclick = function () {
        if (window.ReplyPhotoStudio) {
          window.ReplyPhotoStudio.open(m, replyInput.value);
        }
      };

      var toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "btn-sm";
      toggleBtn.textContent = m.is_read ? "Mark unread" : "Mark read";
      toggleBtn.onclick = function () { toggleRead(m, toggleBtn); };

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-sm danger";
      delBtn.textContent = "Delete";
      delBtn.onclick = function () { deleteMessage(m, delBtn); };

      actions.appendChild(saveReplyBtn);
      actions.appendChild(shareBtn);
      actions.appendChild(toggleBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);

      list.appendChild(card);
    });
  }

  function loadMessages() {
    var session = getSession();
    if (!session || !session.access_token) {
      showLoginOnly();
      return;
    }
    showStatus($("inboxOut"), "", "");
    fetch(SUPABASE_URL + "/rest/v1/messages?select=*&order=created_at.desc", {
      headers: authHeaders(session.access_token)
    })
      .then(function (r) {
        if (r.status === 401) {
          return refreshAccessToken(session).then(function (next) {
            if (!next) throw new Error("Session expired. Please sign in again.");
            return fetch(SUPABASE_URL + "/rest/v1/messages?select=*&order=created_at.desc", {
              headers: authHeaders(next.access_token)
            });
          });
        }
        return r;
      })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not load messages.");
        return r.json();
      })
      .then(function (rows) {
        messages = Array.isArray(rows) ? rows : [];
        renderMessages();
      })
      .catch(function (err) {
        if (err && err.message && err.message.indexOf("Session expired") === 0) {
          saveSession(null);
          showLoginOnly();
          showStatus($("loginOut"), "err", err.message);
          return;
        }
        showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not load messages.");
      });
  }

  function saveReply(msg, rawReply, btn) {
    var session = getSession();
    if (!session) return;
    var replyText = rawReply.trim();
    btn.disabled = true;
    fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(msg.id), {
      method: "PATCH",
      headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
      body: JSON.stringify({ reply: replyText || null, is_read: true })
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not save reply.");
        msg.reply = replyText || null;
        msg.is_read = true;
        renderMessages();
        showStatus($("inboxOut"), "ok", replyText ? "Reply saved." : "Reply cleared.");
      })
      .catch(function (err) {
        btn.disabled = false;
        showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not save reply.");
      });
  }

  function wrapLines(ctx, text, maxWidth) {
    var paragraphs = String(text || "").split(/\r?\n/);
    var lines = [];
    paragraphs.forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean);
      if (!words.length) {
        lines.push("");
        return;
      }
      var line = "";
      words.forEach(function (word) {
        var test = line ? line + " " + word : word;
        if (ctx.measureText(test).width <= maxWidth) {
          line = test;
        } else {
          if (line) lines.push(line);
          if (ctx.measureText(word).width <= maxWidth) {
            line = word;
          } else {
            var chunk = "";
            for (var i = 0; i < word.length; i++) {
              var next = chunk + word[i];
              if (ctx.measureText(next).width > maxWidth && chunk) {
                lines.push(chunk);
                chunk = word[i];
              } else {
                chunk = next;
              }
            }
            line = chunk;
          }
        }
      });
      if (line) lines.push(line);
    });
    return lines;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function shareAsStory(msg, draftReply) {
    var replyText = (draftReply || msg.reply || "").trim();
    if (!replyText) {
      showStatus($("inboxOut"), "err", "Write a reply first before sharing as a story.");
      return;
    }

    var W = 1080;
    var H = 1920;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    // Background + purple radial glow matching DESIGN.md
    ctx.fillStyle = "#0e0c14";
    ctx.fillRect(0, 0, W, H);
    var glow = ctx.createRadialGradient(W * 0.85, H * 0.14, 40, W * 0.85, H * 0.14, 720);
    glow.addColorStop(0, "rgba(139, 92, 246, 0.34)");
    glow.addColorStop(1, "rgba(14, 12, 20, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    var cardX = 96;
    var cardW = W - 192;
    var padX = 56;
    var innerW = cardW - padX * 2;

    // Measure question text
    ctx.font = "500 44px 'Instrument Sans', 'Helvetica Neue', Arial, sans-serif";
    var qLines = wrapLines(ctx, msg.body, innerW);
    var qLineH = 62;
    var headerH = 112;
    var qBoxH = headerH + 48 + qLines.length * qLineH + 52;

    // Measure reply text
    ctx.font = "500 48px 'Bricolage Grotesque', 'Helvetica Neue', Arial, sans-serif";
    var rLines = wrapLines(ctx, replyText, innerW);
    var rLineH = 68;
    var totalContentH = qBoxH + 84 + rLines.length * rLineH;
    var startY = Math.max(180, Math.round((H - totalContentH - 140) / 2));

    // Question card
    roundRect(ctx, cardX, startY, cardW, qBoxH, 36);
    ctx.fillStyle = "#16131f";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#2a2538";
    ctx.stroke();

    // Accent header bar
    ctx.save();
    roundRect(ctx, cardX, startY, cardW, qBoxH, 36);
    ctx.clip();
    ctx.fillStyle = "#a78bfa";
    ctx.fillRect(cardX, startY, cardW, headerH);
    ctx.restore();

    ctx.fillStyle = "#17102e";
    ctx.font = "700 34px 'Bricolage Grotesque', 'Helvetica Neue', Arial, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(CATEGORY_LABELS[msg.category] || "Ask me anything", cardX + padX, startY + headerH / 2);

    // Question text
    ctx.fillStyle = "#ece9f5";
    ctx.font = "500 44px 'Instrument Sans', 'Helvetica Neue', Arial, sans-serif";
    ctx.textBaseline = "top";
    var qY = startY + headerH + 48;
    qLines.forEach(function (line, i) {
      ctx.fillText(line, cardX + padX, qY + i * qLineH);
    });

    // Reply text
    var rY = startY + qBoxH + 84;
    ctx.fillStyle = "#ece9f5";
    ctx.font = "500 48px 'Bricolage Grotesque', 'Helvetica Neue', Arial, sans-serif";
    rLines.forEach(function (line, i) {
      ctx.fillText(line, cardX + padX, rY + i * rLineH);
    });

    // Footer signature
    ctx.fillStyle = "#a19cb5";
    ctx.font = "500 30px 'Instrument Sans', 'Helvetica Neue', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Aneesh Dallakoti · anishdallakoti.com.np", W / 2, H - 110);

    canvas.toBlob(function (blob) {
      if (!blob) {
        showStatus($("inboxOut"), "err", "Could not generate story image.");
        return;
      }
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "aaa-story-" + String(msg.id).slice(0, 8) + ".png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showStatus($("inboxOut"), "ok", "Story image downloaded (1080×1920).");
    }, "image/png");
  }

  function toggleRead(msg, btn) {
    var session = getSession();
    if (!session) return;
    btn.disabled = true;
    var nextRead = !msg.is_read;
    fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(msg.id), {
      method: "PATCH",
      headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
      body: JSON.stringify({ is_read: nextRead })
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not update message.");
        msg.is_read = nextRead;
        renderMessages();
      })
      .catch(function (err) {
        btn.disabled = false;
        showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not update message.");
      });
  }

  function deleteMessage(msg, btn) {
    if (!window.confirm("Delete this message? This cannot be undone.")) return;
    var session = getSession();
    if (!session) return;
    btn.disabled = true;
    fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(msg.id), {
      method: "DELETE",
      headers: authHeaders(session.access_token)
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not delete message.");
        messages = messages.filter(function (item) { return item.id !== msg.id; });
        renderMessages();
      })
      .catch(function (err) {
        btn.disabled = false;
        showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not delete message.");
      });
  }

  $("loginForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var email = $("loginEmail").value.trim();
    var password = $("loginPassword").value;
    if (!email || !password) {
      showStatus($("loginOut"), "err", "Enter your email and password.");
      return;
    }
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      showStatus($("loginOut"), "err", "Supabase config is missing.");
      return;
    }
    $("loginBtn").disabled = true;
    showStatus($("loginOut"), "", "");
    fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ email: email, password: password })
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok || !d.access_token) {
            throw new Error(d.error_description || d.msg || "Invalid email or password.");
          }
          return d;
        });
      })
      .then(function (session) {
        saveSession(session);
        $("loginForm").reset();
        showInboxView();
        loadMessages();
      })
      .catch(function (err) {
        showStatus($("loginOut"), "err", err && err.message ? err.message : "Sign in failed.");
      })
      .then(function () {
        $("loginBtn").disabled = false;
      });
  });

  $("logoutBtn").addEventListener("click", function () {
    var session = getSession();
    if (session && session.access_token) {
      fetch(SUPABASE_URL + "/auth/v1/logout", {
        method: "POST",
        headers: authHeaders(session.access_token)
      }).catch(function () {});
    }
    saveSession(null);
    showLoginOnly();
  });

  $("refreshBtn").addEventListener("click", loadMessages);

  document.querySelectorAll(".tab[data-cat]").forEach(function (t) {
    t.onclick = function () {
      activeCategory = t.dataset.cat;
      document.querySelectorAll(".tab[data-cat]").forEach(function (btn) {
        btn.setAttribute("aria-selected", btn.dataset.cat === activeCategory ? "true" : "false");
      });
      renderMessages();
    };
  });

  function urlBase64ToUint8Array(base64String) {
    var padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    var base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    var raw = window.atob(base64);
    var output = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) {
      output[i] = raw.charCodeAt(i);
    }
    return output;
  }

  function arrayBufferToBase64Url(buf) {
    var bytes = new Uint8Array(buf);
    var str = "";
    for (var i = 0; i < bytes.length; i++) {
      str += String.fromCharCode(bytes[i]);
    }
    return window.btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function initPushUi() {
    var btn = $("notifyBtn");
    if (!btn || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window) || !VAPID_PUBLIC_KEY) {
      return;
    }
    btn.hidden = false;
    navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription();
    }).then(function (sub) {
      btn.textContent = sub ? "Notifications on" : "Enable notifications";
    }).catch(function () {});
  }

  function togglePushNotifications() {
    var btn = $("notifyBtn");
    var session = getSession();
    if (!btn || !session) return;
    btn.disabled = true;

    navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (existing) {
        if (existing) {
          var endpoint = existing.endpoint;
          return existing.unsubscribe().then(function () {
            return fetch(SUPABASE_URL + "/rest/v1/push_subscriptions?endpoint=eq." + encodeURIComponent(endpoint), {
              method: "DELETE",
              headers: authHeaders(session.access_token)
            });
          }).then(function () {
            btn.textContent = "Enable notifications";
            showStatus($("inboxOut"), "ok", "Push notifications turned off.");
          });
        }

        return Notification.requestPermission().then(function (perm) {
          if (perm !== "granted") {
            throw new Error("Notification permission was not granted.");
          }
          return reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
          });
        }).then(function (sub) {
          var p256dh = arrayBufferToBase64Url(sub.getKey("p256dh"));
          var auth = arrayBufferToBase64Url(sub.getKey("auth"));
          return fetch(SUPABASE_URL + "/rest/v1/push_subscriptions", {
            method: "POST",
            headers: Object.assign({ Prefer: "resolution=merge-duplicates,return=minimal" }, authHeaders(session.access_token)),
            body: JSON.stringify({
              endpoint: sub.endpoint,
              p256dh: p256dh,
              auth: auth
            })
          });
        }).then(function (r) {
          if (!r.ok) throw new Error("Could not save notification subscription.");
          btn.textContent = "Notifications on";
          showStatus($("inboxOut"), "ok", "Push notifications enabled.");
        });
      });
    }).catch(function (err) {
      showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not update notifications.");
    }).then(function () {
      btn.disabled = false;
    });
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    if ($("installBtn")) $("installBtn").hidden = false;
  });

  window.addEventListener("appinstalled", function () {
    deferredInstallPrompt = null;
    if ($("installBtn")) $("installBtn").hidden = true;
  });

  if ($("installBtn")) {
    $("installBtn").addEventListener("click", function () {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function () {
        deferredInstallPrompt = null;
        $("installBtn").hidden = true;
      }).catch(function () {});
    });
  }

  if ($("notifyBtn")) {
    $("notifyBtn").addEventListener("click", togglePushNotifications);
  }

  var polls = [];

  function renderInboxPolls() {
    var list = $("inboxPollsList");
    if (!list) return;
    list.innerHTML = "";
    if (!polls.length) {
      var empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = "No polls yet.";
      list.appendChild(empty);
      return;
    }
    polls.forEach(function (p) {
      var card = document.createElement("div");
      card.className = "msg-card";

      var q = document.createElement("b");
      q.textContent = p.question;
      card.appendChild(q);

      var opts = Array.isArray(p.options) ? p.options : [];
      var counts = Array.isArray(p.votes) ? p.votes : [];
      var summary = document.createElement("p");
      summary.className = "msg-origin";
      summary.style.marginTop = ".4rem";
      summary.textContent = opts.map(function (o, i) {
        return o + ": " + (Number(counts[i]) || 0);
      }).join(" · ");
      card.appendChild(summary);

      var actions = document.createElement("div");
      actions.className = "msg-actions";

      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-sm";
      editBtn.textContent = "Edit question";
      editBtn.onclick = function () { editPoll(p, editBtn); };

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-sm danger";
      delBtn.textContent = "Delete";
      delBtn.onclick = function () { deletePoll(p, delBtn); };

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  function loadPolls() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/polls?select=*&order=created_at.desc", {
      cache: "no-store",
      headers: authHeaders()
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        polls = Array.isArray(rows) ? rows : [];
        renderInboxPolls();
      })
      .catch(function () {});
  }

  function editPoll(poll, btn) {
    var next = window.prompt("Update poll question:", poll.question);
    if (next === null) return;
    next = next.trim();
    if (!next) return;
    var session = getSession();
    if (!session) return;
    btn.disabled = true;
    fetch(SUPABASE_URL + "/rest/v1/polls?id=eq." + encodeURIComponent(poll.id), {
      method: "PATCH",
      headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
      body: JSON.stringify({ question: next })
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not update poll.");
        poll.question = next;
        renderInboxPolls();
        showStatus($("inboxOut"), "ok", "Poll updated.");
      })
      .catch(function (err) {
        btn.disabled = false;
        showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not update poll.");
      });
  }

  function deletePoll(poll, btn) {
    if (!window.confirm("Delete this poll?")) return;
    var session = getSession();
    if (!session) return;
    btn.disabled = true;
    fetch(SUPABASE_URL + "/rest/v1/polls?id=eq." + encodeURIComponent(poll.id), {
      method: "DELETE",
      headers: authHeaders(session.access_token)
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not delete poll.");
        polls = polls.filter(function (x) { return x.id !== poll.id; });
        renderInboxPolls();
        showStatus($("inboxOut"), "ok", "Poll deleted.");
      })
      .catch(function (err) {
        btn.disabled = false;
        showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not delete poll.");
      });
  }

  if ($("pollForm")) {
    $("pollForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var session = getSession();
      if (!session) return;
      var q = $("pollQuestion").value.trim();
      var rawOpts = $("pollOptions").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      if (!q || rawOpts.length < 2) {
        showStatus($("inboxOut"), "err", "Enter a question and at least 2 comma-separated options.");
        return;
      }
      var btn = $("pollAddBtn");
      btn.disabled = true;
      var votes = rawOpts.map(function () { return 0; });
      fetch(SUPABASE_URL + "/rest/v1/polls", {
        method: "POST",
        headers: Object.assign({ Prefer: "return=representation" }, authHeaders(session.access_token)),
        body: JSON.stringify({ question: q, options: rawOpts, votes: votes })
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not create poll.");
          return r.json();
        })
        .then(function (created) {
          $("pollForm").reset();
          if (Array.isArray(created) && created[0]) {
            polls.unshift(created[0]);
            renderInboxPolls();
          } else {
            loadPolls();
          }
          showStatus($("inboxOut"), "ok", "Poll added to /now.");
        })
        .catch(function (err) {
          showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not create poll.");
        })
        .then(function () {
          btn.disabled = false;
        });
    });
  }

  if ($("statusForm")) {
    $("statusForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var session = getSession();
      if (!session) return;
      var text = $("statusInput").value.trim();
      if (!text) {
        showStatus($("inboxOut"), "err", "Write what you’re currently doing first.");
        return;
      }
      var btn = $("statusSaveBtn");
      btn.disabled = true;
      fetch(SUPABASE_URL + "/rest/v1/site_status?id=eq.1", {
        method: "PATCH",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
        body: JSON.stringify({ status_text: text, updated_at: new Date().toISOString() })
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not update status.");
          showStatus($("inboxOut"), "ok", "Live status updated.");
        })
        .catch(function (err) {
          showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not update status.");
        })
        .then(function () {
          btn.disabled = false;
        });
    });
  }

  ensureValidSession().then(function (session) {
    if (session) {
      showInboxView();
      loadMessages();
    } else {
      saveSession(null);
      showLoginOnly();
    }
  });
})();
