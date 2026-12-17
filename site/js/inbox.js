(function () {
  var $ = function (id) { return document.getElementById(id); };
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";
  var SESSION_KEY = "aaa_owner_session";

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

      var actions = document.createElement("div");
      actions.className = "msg-actions";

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
