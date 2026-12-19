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
  var searchQuery = "";
  var selectedIds = {};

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
    if (!el) return;
    el.replaceChildren();
    if (!text) return;
    var box = document.createElement("div");
    box.className = "msg " + kind;
    box.textContent = text;
    el.appendChild(box);
  }

  var pendingMfaFactorId = "";
  var enrollingFactorId = "";

  function getJwtAal(token) {
    try {
      var parts = (token || "").split(".");
      if (parts.length < 2) return "aal1";
      var b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      var payload = JSON.parse(atob(b64));
      return payload.aal || "aal1";
    } catch (e) {
      return "aal1";
    }
  }

  function showLoginOnly() {
    $("loginView").hidden = false;
    $("inboxView").hidden = true;
    $("logoutBtn").hidden = true;
    if ($("adminBottomNav")) $("adminBottomNav").hidden = true;
    closeMoreSheet();
    if ($("loginForm")) $("loginForm").hidden = false;
    if ($("mfaForm")) $("mfaForm").hidden = true;
    pendingMfaFactorId = "";
    messages = [];
    if ($("list")) $("list").replaceChildren();
  }

  function showMfaPrompt(factorId) {
    pendingMfaFactorId = factorId;
    $("loginView").hidden = false;
    $("inboxView").hidden = true;
    $("logoutBtn").hidden = true;
    if ($("adminBottomNav")) $("adminBottomNav").hidden = true;
    closeMoreSheet();
    if ($("loginForm")) $("loginForm").hidden = true;
    if ($("mfaForm")) $("mfaForm").hidden = false;
    if ($("mfaCode")) {
      $("mfaCode").value = "";
      $("mfaCode").focus();
    }
  }

  var ADMIN_TITLES = {
    inbox: "Inbox",
    now: "Right now",
    projects: "Projects",
    photos: "Photos",
    notes: "Notes",
    polls: "Polls",
    aaa: "AAA controls",
    settings: "2FA & Settings"
  };

  function closeMoreSheet() {
    if ($("adminMoreSheet")) $("adminMoreSheet").hidden = true;
    if ($("adminMoreBackdrop")) $("adminMoreBackdrop").hidden = true;
    if ($("adminMoreBtn")) $("adminMoreBtn").setAttribute("aria-expanded", "false");
  }

  function openMoreSheet() {
    if ($("adminMoreSheet")) $("adminMoreSheet").hidden = false;
    if ($("adminMoreBackdrop")) $("adminMoreBackdrop").hidden = false;
    if ($("adminMoreBtn")) $("adminMoreBtn").setAttribute("aria-expanded", "true");
  }

  function setAdminPanel(name) {
    var panels = ["inbox", "now", "projects", "photos", "notes", "polls", "aaa", "settings"];
    if (panels.indexOf(name) === -1) name = "inbox";
    panels.forEach(function (p) {
      var el = $("panel-" + p);
      if (el) el.hidden = p !== name;
    });
    if ($("adminSectionTitle")) {
      $("adminSectionTitle").textContent = ADMIN_TITLES[name] || "Admin";
    }
    document.querySelectorAll("#adminTabs .tab").forEach(function (btn) {
      btn.setAttribute("aria-selected", btn.dataset.panel === name ? "true" : "false");
    });
    var inMore = ["photos", "polls", "aaa", "settings"].indexOf(name) !== -1;
    document.querySelectorAll("#adminBottomNav .app-tab[data-panel]").forEach(function (btn) {
      btn.setAttribute("aria-selected", btn.dataset.panel === name ? "true" : "false");
    });
    if ($("adminMoreBtn")) {
      $("adminMoreBtn").setAttribute("aria-selected", inMore ? "true" : "false");
    }
    document.querySelectorAll("#adminMoreSheet .app-sheet-item[data-panel]").forEach(function (btn) {
      btn.setAttribute("aria-selected", btn.dataset.panel === name ? "true" : "false");
    });
    closeMoreSheet();
    window.scrollTo({ top: 0, behavior: "smooth" });
    try { history.replaceState(null, "", "#" + name); } catch (e) {}
  }

  function showInboxView() {
    $("loginView").hidden = true;
    $("inboxView").hidden = false;
    $("logoutBtn").hidden = false;
    if ($("adminBottomNav")) $("adminBottomNav").hidden = false;
    var initPanel = (location.hash || "").slice(1).toLowerCase();
    setAdminPanel(initPanel || "inbox");
    initPushUi();
    loadNowStatus();
    loadAdminProjects();
    loadAdminPhotos();
    loadAdminNotes();
    loadPolls();
    loadAaaControls();
    loadSiteSettingsAdmin();
    loadTrafficStats();
    loadMfaSettings();
  }

  function fetchFactors(token) {
    return fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: authHeaders(token)
    })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (u) {
        return Array.isArray(u && u.factors) ? u.factors : [];
      })
      .catch(function () { return []; });
  }

  function enterWithMfaCheck(session) {
    return fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: authHeaders(session.access_token)
    })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (u) {
        if (!u || !u.email || u.email.toLowerCase() !== "work.anishdallakoti@gmail.com") {
          saveSession(null);
          showLoginOnly();
          showStatus($("loginOut"), "err", "Only the site owner can access /admin. Use /Askanything for your own Ask Anything inbox.");
          return false;
        }
        var factors = Array.isArray(u.factors) ? u.factors : [];
        var verifiedTotp = factors.find(function (f) {
          return f.factor_type === "totp" && f.status === "verified";
        });
        if (verifiedTotp && getJwtAal(session.access_token) !== "aal2") {
          showMfaPrompt(verifiedTotp.id);
          return false;
        }
        showInboxView();
        loadMessages();
        return true;
      })
      .catch(function () {
        saveSession(null);
        showLoginOnly();
        return false;
      });
  }

  var adminProjects = [];

  function parseProjectLinks(raw) {
    return String(raw || "")
      .split(/\n+/)
      .map(function (line) {
        var parts = line.split("|");
        if (parts.length < 2) return null;
        var label = parts[0].trim();
        var url = parts.slice(1).join("|").trim();
        if (!label || !url) return null;
        return { label: label, url: url };
      })
      .filter(Boolean);
  }

  function formatProjectLinks(links) {
    if (!Array.isArray(links)) return "";
    return links
      .filter(function (l) { return l && l.label && l.url; })
      .map(function (l) { return l.label + " | " + l.url; })
      .join("\n");
  }

  function resetProjectForm() {
    if ($("projEditId")) $("projEditId").value = "";
    if ($("projFormTitle")) $("projFormTitle").textContent = "Add project";
    if ($("projectForm")) $("projectForm").reset();
    if ($("projPublished")) $("projPublished").checked = true;
    if ($("projFormCard")) $("projFormCard").hidden = true;
  }

  function renderAdminProjects() {
    var list = $("adminProjectsList");
    if (!list) return;
    list.replaceChildren();
    if (!adminProjects.length) {
      var empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = "No projects yet.";
      list.appendChild(empty);
      return;
    }

    adminProjects.forEach(function (p, idx) {
      var card = document.createElement("article");
      card.className = "msg-card";

      var head = document.createElement("div");
      head.className = "msg-head";
      var meta = document.createElement("div");
      meta.className = "msg-meta";
      var title = document.createElement("b");
      title.textContent = p.name;
      meta.appendChild(title);
      var vis = document.createElement("span");
      vis.className = "tag";
      vis.textContent = p.is_published ? "Published" : "Hidden";
      meta.appendChild(vis);
      head.appendChild(meta);
      card.appendChild(head);

      var desc = document.createElement("p");
      desc.className = "msg-body";
      desc.textContent = p.description;
      card.appendChild(desc);

      var actions = document.createElement("div");
      actions.className = "msg-actions";

      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-sm primary";
      editBtn.textContent = "Edit";
      editBtn.onclick = function () {
        $("projEditId").value = p.id;
        $("projFormTitle").textContent = "Edit " + p.name;
        $("projName").value = p.name || "";
        $("projPlatforms").value = Array.isArray(p.platforms) ? p.platforms.join(", ") : "";
        $("projDesc").value = p.description || "";
        $("projLinks").value = formatProjectLinks(p.links);
        $("projStyle").value = p.style || "default";
        $("projPublished").checked = !!p.is_published;
        if ($("projFormCard")) $("projFormCard").hidden = false;
        $("projName").focus();
      };

      var upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "btn-sm";
      upBtn.textContent = "↑";
      upBtn.disabled = idx === 0;
      upBtn.onclick = function () { swapProjectOrder(idx, idx - 1); };

      var downBtn = document.createElement("button");
      downBtn.type = "button";
      downBtn.className = "btn-sm";
      downBtn.textContent = "↓";
      downBtn.disabled = idx === adminProjects.length - 1;
      downBtn.onclick = function () { swapProjectOrder(idx, idx + 1); };

      var hideBtn = document.createElement("button");
      hideBtn.type = "button";
      hideBtn.className = "btn-sm";
      hideBtn.textContent = p.is_published ? "Hide" : "Publish";
      hideBtn.onclick = function () { toggleProjectPublished(p); };

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-sm danger";
      delBtn.textContent = "Delete";
      delBtn.onclick = function () { deleteProject(p); };

      actions.appendChild(editBtn);
      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(hideBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  function loadAdminProjects() {
    var session = getSession();
    if (!session || !session.access_token || !$("adminProjectsList")) return;
    fetch(SUPABASE_URL + "/rest/v1/projects?select=*&order=sort_order.asc,created_at.asc", {
      headers: authHeaders(session.access_token)
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        adminProjects = Array.isArray(rows) ? rows : [];
        renderAdminProjects();
      })
      .catch(function () {});
  }

  function swapProjectOrder(i, j) {
    var session = getSession();
    var a = adminProjects[i];
    var b = adminProjects[j];
    if (!session || !a || !b) return;
    var orderA = i + 1;
    var orderB = j + 1;
    Promise.all([
      fetch(SUPABASE_URL + "/rest/v1/projects?id=eq." + encodeURIComponent(a.id), {
        method: "PATCH",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
        body: JSON.stringify({ sort_order: orderB })
      }),
      fetch(SUPABASE_URL + "/rest/v1/projects?id=eq." + encodeURIComponent(b.id), {
        method: "PATCH",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
        body: JSON.stringify({ sort_order: orderA })
      })
    ])
      .then(function () { loadAdminProjects(); })
      .catch(function () {});
  }

  function toggleProjectPublished(p) {
    var session = getSession();
    if (!session) return;
    fetch(SUPABASE_URL + "/rest/v1/projects?id=eq." + encodeURIComponent(p.id), {
      method: "PATCH",
      headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
      body: JSON.stringify({ is_published: !p.is_published })
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not update project.");
        loadAdminProjects();
      })
      .catch(function (err) {
        showStatus($("projOut"), "err", err && err.message ? err.message : "Could not update project.");
      });
  }

  function deleteProject(p) {
    if (!window.confirm("Delete project “" + p.name + "”?")) return;
    var session = getSession();
    if (!session) return;
    fetch(SUPABASE_URL + "/rest/v1/projects?id=eq." + encodeURIComponent(p.id), {
      method: "DELETE",
      headers: authHeaders(session.access_token)
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not delete project.");
        loadAdminProjects();
      })
      .catch(function (err) {
        showStatus($("projOut"), "err", err && err.message ? err.message : "Could not delete project.");
      });
  }

  if ($("projNewToggle")) {
    $("projNewToggle").addEventListener("click", function () {
      resetProjectForm();
      if ($("projFormCard")) $("projFormCard").hidden = false;
      if ($("projName")) $("projName").focus();
    });
  }
  if ($("projCancelBtn")) {
    $("projCancelBtn").addEventListener("click", resetProjectForm);
  }

  if ($("projectForm")) {
    $("projectForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var session = getSession();
      if (!session) return;
      var editId = $("projEditId").value;
      var name = $("projName").value.trim();
      var desc = $("projDesc").value.trim();
      if (!name || !desc) {
        showStatus($("projOut"), "err", "Name and description are required.");
        return;
      }
      var platforms = $("projPlatforms").value
        .split(",")
        .map(function (s) { return s.trim(); })
        .filter(Boolean);
      var links = parseProjectLinks($("projLinks").value);
      var payload = {
        name: name,
        platforms: platforms,
        description: desc,
        links: links,
        style: $("projStyle").value || "default",
        is_published: $("projPublished").checked
      };
      if (!editId) payload.sort_order = adminProjects.length + 1;

      var btn = $("projSaveBtn");
      btn.disabled = true;
      showStatus($("projOut"), "", "");
      var url = editId
        ? SUPABASE_URL + "/rest/v1/projects?id=eq." + encodeURIComponent(editId)
        : SUPABASE_URL + "/rest/v1/projects";
      fetch(url, {
        method: editId ? "PATCH" : "POST",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
        body: JSON.stringify(payload)
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not save project.");
          resetProjectForm();
          showStatus($("projOut"), "ok", "Project saved.");
          loadAdminProjects();
        })
        .catch(function (err) {
          showStatus($("projOut"), "err", err && err.message ? err.message : "Could not save project.");
        })
        .then(function () {
          btn.disabled = false;
        });
    });
  }

  var adminPhotos = [];

  function renderAdminPhotos() {
    var list = $("adminPhotosList");
    if (!list) return;
    list.replaceChildren();
    if (!adminPhotos.length) {
      var empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = "No photos uploaded yet.";
      list.appendChild(empty);
      return;
    }

    adminPhotos.forEach(function (ph, idx) {
      var card = document.createElement("article");
      card.className = "msg-card";

      var head = document.createElement("div");
      head.className = "msg-head";
      var vis = document.createElement("span");
      vis.className = "tag";
      vis.textContent = ph.is_published ? "Published" : "Hidden";
      head.appendChild(vis);
      card.appendChild(head);

      var img = document.createElement("img");
      img.src = ph.public_url;
      img.alt = ph.caption || "Uploaded photo";
      img.loading = "lazy";
      img.style.width = "100%";
      img.style.maxHeight = "14rem";
      img.style.objectFit = "cover";
      img.style.borderRadius = "14px";
      img.style.marginBottom = ".75rem";
      card.appendChild(img);

      var capInput = document.createElement("input");
      capInput.className = "reply-input";
      capInput.maxLength = 200;
      capInput.placeholder = "Caption…";
      capInput.value = ph.caption || "";
      capInput.style.marginBottom = ".65rem";
      card.appendChild(capInput);

      var actions = document.createElement("div");
      actions.className = "msg-actions";

      var saveCapBtn = document.createElement("button");
      saveCapBtn.type = "button";
      saveCapBtn.className = "btn-sm primary";
      saveCapBtn.textContent = "Save caption";
      saveCapBtn.onclick = function () {
        var session = getSession();
        if (!session) return;
        fetch(SUPABASE_URL + "/rest/v1/photos?id=eq." + encodeURIComponent(ph.id), {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
          body: JSON.stringify({ caption: capInput.value.trim() })
        }).then(function (r) {
          if (!r.ok) throw new Error("Could not save caption.");
          showStatus($("photoOut"), "ok", "Caption saved.");
          loadAdminPhotos();
        }).catch(function (err) {
          showStatus($("photoOut"), "err", err && err.message ? err.message : "Could not save caption.");
        });
      };

      var upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "btn-sm";
      upBtn.textContent = "↑";
      upBtn.disabled = idx === 0;
      upBtn.onclick = function () { swapPhotoOrder(idx, idx - 1); };

      var downBtn = document.createElement("button");
      downBtn.type = "button";
      downBtn.className = "btn-sm";
      downBtn.textContent = "↓";
      downBtn.disabled = idx === adminPhotos.length - 1;
      downBtn.onclick = function () { swapPhotoOrder(idx, idx + 1); };

      var hideBtn = document.createElement("button");
      hideBtn.type = "button";
      hideBtn.className = "btn-sm";
      hideBtn.textContent = ph.is_published ? "Hide" : "Publish";
      hideBtn.onclick = function () {
        var session = getSession();
        if (!session) return;
        fetch(SUPABASE_URL + "/rest/v1/photos?id=eq." + encodeURIComponent(ph.id), {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
          body: JSON.stringify({ is_published: !ph.is_published })
        }).then(function (r) {
          if (r.ok) loadAdminPhotos();
        });
      };

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-sm danger";
      delBtn.textContent = "Delete";
      delBtn.onclick = function () { deletePhoto(ph); };

      actions.appendChild(saveCapBtn);
      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(hideBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  function loadAdminPhotos() {
    var session = getSession();
    if (!session || !session.access_token || !$("adminPhotosList")) return;
    fetch(SUPABASE_URL + "/rest/v1/photos?select=*&order=sort_order.asc,created_at.desc", {
      headers: authHeaders(session.access_token)
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        adminPhotos = Array.isArray(rows) ? rows : [];
        renderAdminPhotos();
      })
      .catch(function () {});
  }

  function swapPhotoOrder(i, j) {
    var session = getSession();
    var a = adminPhotos[i];
    var b = adminPhotos[j];
    if (!session || !a || !b) return;
    Promise.all([
      fetch(SUPABASE_URL + "/rest/v1/photos?id=eq." + encodeURIComponent(a.id), {
        method: "PATCH",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
        body: JSON.stringify({ sort_order: j + 1 })
      }),
      fetch(SUPABASE_URL + "/rest/v1/photos?id=eq." + encodeURIComponent(b.id), {
        method: "PATCH",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
        body: JSON.stringify({ sort_order: i + 1 })
      })
    ]).then(function () { loadAdminPhotos(); }).catch(function () {});
  }

  function deletePhoto(ph) {
    if (!window.confirm("Delete this photo?")) return;
    var session = getSession();
    if (!session) return;
    fetch(SUPABASE_URL + "/rest/v1/photos?id=eq." + encodeURIComponent(ph.id), {
      method: "DELETE",
      headers: authHeaders(session.access_token)
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not delete photo.");
        if (ph.storage_path) {
          fetch(SUPABASE_URL + "/storage/v1/object/photos/" + encodeURIComponent(ph.storage_path), {
            method: "DELETE",
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: "Bearer " + session.access_token
            }
          }).catch(function () {});
        }
        loadAdminPhotos();
      })
      .catch(function (err) {
        showStatus($("photoOut"), "err", err && err.message ? err.message : "Could not delete photo.");
      });
  }

  if ($("photoForm")) {
    $("photoForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var session = getSession();
      var fileInput = $("photoFile");
      var file = fileInput && fileInput.files && fileInput.files[0];
      if (!session || !file) {
        showStatus($("photoOut"), "err", "Choose an image file first.");
        return;
      }
      var ext = (file.name.split(".").pop() || "jpg").replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg";
      var path = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
      var btn = $("photoUploadBtn");
      btn.disabled = true;
      showStatus($("photoOut"), "", "");

      fetch(SUPABASE_URL + "/storage/v1/object/photos/" + encodeURIComponent(path), {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: "Bearer " + session.access_token,
          "Content-Type": file.type || "image/jpeg"
        },
        body: file
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not upload image.");
          var publicUrl = SUPABASE_URL + "/storage/v1/object/public/photos/" + encodeURIComponent(path);
          return fetch(SUPABASE_URL + "/rest/v1/photos", {
            method: "POST",
            headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
            body: JSON.stringify({
              storage_path: path,
              public_url: publicUrl,
              caption: $("photoCaption") ? $("photoCaption").value.trim() : "",
              is_published: $("photoPublished") ? $("photoPublished").checked : true,
              sort_order: adminPhotos.length + 1
            })
          });
        })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not save photo record.");
          $("photoForm").reset();
          if ($("photoPublished")) $("photoPublished").checked = true;
          if ($("photoFormCard")) $("photoFormCard").hidden = true;
          showStatus($("photoOut"), "ok", "Photo uploaded.");
          loadAdminPhotos();
        })
        .catch(function (err) {
          showStatus($("photoOut"), "err", err && err.message ? err.message : "Photo upload failed.");
        })
        .then(function () {
          btn.disabled = false;
        });
    });
  }

  var adminNotes = [];

  function slugifyNote(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
  }

  if ($("photoNewToggle")) {
    $("photoNewToggle").addEventListener("click", function () {
      if ($("photoFormCard")) $("photoFormCard").hidden = !$("photoFormCard").hidden;
    });
  }
  if ($("photoCloseBtn")) {
    $("photoCloseBtn").addEventListener("click", function () {
      if ($("photoFormCard")) $("photoFormCard").hidden = true;
    });
  }

  function resetNoteForm() {
    if ($("noteEditId")) $("noteEditId").value = "";
    if ($("noteFormTitle")) $("noteFormTitle").textContent = "Write note";
    if ($("noteForm")) $("noteForm").reset();
    if ($("noteFormCard")) $("noteFormCard").hidden = true;
  }

  function renderAdminNotes() {
    var list = $("adminNotesList");
    if (!list) return;
    list.replaceChildren();
    if (!adminNotes.length) {
      var empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = "No notes yet.";
      list.appendChild(empty);
      return;
    }

    adminNotes.forEach(function (n) {
      var card = document.createElement("article");
      card.className = "msg-card";

      var head = document.createElement("div");
      head.className = "msg-head";
      var meta = document.createElement("div");
      meta.className = "msg-meta";
      var title = document.createElement("b");
      title.textContent = n.title;
      meta.appendChild(title);
      var status = document.createElement("span");
      status.className = "tag";
      status.textContent = n.is_published ? "Published" : "Draft";
      meta.appendChild(status);
      head.appendChild(meta);
      var time = document.createElement("time");
      time.textContent = formatDate(n.updated_at || n.created_at);
      head.appendChild(time);
      card.appendChild(head);

      var actions = document.createElement("div");
      actions.className = "msg-actions";

      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-sm primary";
      editBtn.textContent = "Edit";
      editBtn.onclick = function () {
        $("noteEditId").value = n.id;
        $("noteFormTitle").textContent = "Edit note";
        $("noteTitleInput").value = n.title || "";
        $("noteSlugInput").value = n.slug || "";
        $("noteBodyInput").value = n.body || "";
        $("notePublishedInput").checked = !!n.is_published;
        if ($("noteFormCard")) $("noteFormCard").hidden = false;
        $("noteTitleInput").focus();
      };

      var pubBtn = document.createElement("button");
      pubBtn.type = "button";
      pubBtn.className = "btn-sm";
      pubBtn.textContent = n.is_published ? "Unpublish" : "Publish";
      pubBtn.onclick = function () {
        var session = getSession();
        if (!session) return;
        var nextPub = !n.is_published;
        fetch(SUPABASE_URL + "/rest/v1/notes?id=eq." + encodeURIComponent(n.id), {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
          body: JSON.stringify({
            is_published: nextPub,
            published_at: nextPub ? (n.published_at || new Date().toISOString()) : null,
            updated_at: new Date().toISOString()
          })
        }).then(function (r) {
          if (r.ok) loadAdminNotes();
        });
      };

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-sm danger";
      delBtn.textContent = "Delete";
      delBtn.onclick = function () {
        if (!window.confirm("Delete note “" + n.title + "”?")) return;
        var session = getSession();
        if (!session) return;
        fetch(SUPABASE_URL + "/rest/v1/notes?id=eq." + encodeURIComponent(n.id), {
          method: "DELETE",
          headers: authHeaders(session.access_token)
        }).then(function (r) {
          if (r.ok) loadAdminNotes();
        });
      };

      actions.appendChild(editBtn);
      actions.appendChild(pubBtn);
      if (n.is_published && n.slug) {
        var viewLink = document.createElement("a");
        viewLink.className = "btn-sm";
        viewLink.href = "../notes/#" + encodeURIComponent(n.slug);
        viewLink.target = "_blank";
        viewLink.rel = "noopener";
        viewLink.textContent = "View ↗";
        actions.appendChild(viewLink);
      }
      actions.appendChild(delBtn);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  function loadAdminNotes() {
    var session = getSession();
    if (!session || !session.access_token || !$("adminNotesList")) return;
    fetch(SUPABASE_URL + "/rest/v1/notes?select=*&order=updated_at.desc", {
      headers: authHeaders(session.access_token)
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        adminNotes = Array.isArray(rows) ? rows : [];
        renderAdminNotes();
      })
      .catch(function () {});
  }

  if ($("noteTitleInput") && $("noteSlugInput")) {
    $("noteTitleInput").addEventListener("input", function () {
      if (!$("noteEditId").value) {
        $("noteSlugInput").value = slugifyNote($("noteTitleInput").value);
      }
    });
  }

  if ($("noteNewToggle")) {
    $("noteNewToggle").addEventListener("click", function () {
      resetNoteForm();
      if ($("noteFormCard")) $("noteFormCard").hidden = false;
      if ($("noteTitleInput")) $("noteTitleInput").focus();
    });
  }
  if ($("noteCancelBtn")) {
    $("noteCancelBtn").addEventListener("click", resetNoteForm);
  }
  if ($("pollNewToggle")) {
    $("pollNewToggle").addEventListener("click", function () {
      if ($("pollFormCard")) $("pollFormCard").hidden = !$("pollFormCard").hidden;
    });
  }
  if ($("pollCloseBtn")) {
    $("pollCloseBtn").addEventListener("click", function () {
      if ($("pollFormCard")) $("pollFormCard").hidden = true;
    });
  }

  if ($("noteForm")) {
    $("noteForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var session = getSession();
      if (!session) return;
      var editId = $("noteEditId").value;
      var title = $("noteTitleInput").value.trim();
      var slug = slugifyNote($("noteSlugInput").value.trim() || title);
      var body = $("noteBodyInput").value.trim();
      var pub = $("notePublishedInput").checked;
      if (!title || !slug || !body) {
        showStatus($("noteOut"), "err", "Title, slug, and body are required.");
        return;
      }
      var btn = $("noteSaveBtn");
      btn.disabled = true;
      showStatus($("noteOut"), "", "");
      var nowIso = new Date().toISOString();
      var payload = {
        title: title,
        slug: slug,
        body: body,
        is_published: pub,
        updated_at: nowIso
      };
      if (pub) payload.published_at = nowIso;

      var url = editId
        ? SUPABASE_URL + "/rest/v1/notes?id=eq." + encodeURIComponent(editId)
        : SUPABASE_URL + "/rest/v1/notes";
      fetch(url, {
        method: editId ? "PATCH" : "POST",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
        body: JSON.stringify(payload)
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not save note (check slug is unique).");
          resetNoteForm();
          showStatus($("noteOut"), "ok", "Note saved.");
          loadAdminNotes();
        })
        .catch(function (err) {
          showStatus($("noteOut"), "err", err && err.message ? err.message : "Could not save note.");
        })
        .then(function () {
          btn.disabled = false;
        });
    });
  }

  function loadAaaControls() {
    var session = getSession();
    if (!session || !session.access_token || !$("aaaControlForm")) return;
    Promise.all([
      fetch(SUPABASE_URL + "/rest/v1/aaa_settings?id=eq.1&select=is_paused,pause_message,enabled_tabs", {
        headers: authHeaders(session.access_token)
      }).then(function (r) { return r.ok ? r.json() : []; }),
      fetch(SUPABASE_URL + "/rest/v1/aaa_moderation?id=eq.1&select=blocked_words,auto_delete_days", {
        headers: authHeaders(session.access_token)
      }).then(function (r) { return r.ok ? r.json() : []; })
    ])
      .then(function (res) {
        var cfg = Array.isArray(res[0]) && res[0][0];
        var mod = Array.isArray(res[1]) && res[1][0];
        if (cfg) {
          if ($("aaaPaused")) $("aaaPaused").checked = !!cfg.is_paused;
          if ($("aaaPauseMsg") && cfg.pause_message) $("aaaPauseMsg").value = cfg.pause_message;
          var t = cfg.enabled_tabs || {};
          if ($("aaaTabAsk")) $("aaaTabAsk").checked = t.ask !== false;
          if ($("aaaTabRoast")) $("aaaTabRoast").checked = t.roast !== false;
          if ($("aaaTabFeedback")) $("aaaTabFeedback").checked = t.feedback !== false;
          if ($("aaaTabContact")) $("aaaTabContact").checked = t.contact !== false;
        }
        if (mod) {
          if ($("aaaBlockedWords")) {
            $("aaaBlockedWords").value = Array.isArray(mod.blocked_words) ? mod.blocked_words.join(", ") : "";
          }
          if ($("aaaAutoDelete")) {
            $("aaaAutoDelete").value = mod.auto_delete_days != null ? String(mod.auto_delete_days) : "";
          }
        }
      })
      .catch(function () {});
  }

  if ($("aaaControlForm")) {
    $("aaaControlForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var session = getSession();
      if (!session) return;
      var btn = $("aaaSaveBtn");
      btn.disabled = true;
      showStatus($("aaaOut"), "", "");

      var words = ($("aaaBlockedWords") ? $("aaaBlockedWords").value : "")
        .split(/[\n,]+/)
        .map(function (w) { return w.trim(); })
        .filter(Boolean);
      var daysRaw = $("aaaAutoDelete") ? $("aaaAutoDelete").value.trim() : "";
      var daysVal = daysRaw ? parseInt(daysRaw, 10) : null;
      if (daysRaw && (isNaN(daysVal) || daysVal < 1 || daysVal > 3650)) {
        showStatus($("aaaOut"), "err", "Auto-delete days must be between 1 and 3650.");
        btn.disabled = false;
        return;
      }

      var settingsPayload = {
        is_paused: !!($("aaaPaused") && $("aaaPaused").checked),
        pause_message: ($("aaaPauseMsg") ? $("aaaPauseMsg").value.trim() : "") || "Taking a quick break — check back soon!",
        enabled_tabs: {
          ask: !($("aaaTabAsk") && !$("aaaTabAsk").checked),
          roast: !($("aaaTabRoast") && !$("aaaTabRoast").checked),
          feedback: !($("aaaTabFeedback") && !$("aaaTabFeedback").checked),
          contact: !($("aaaTabContact") && !$("aaaTabContact").checked)
        },
        updated_at: new Date().toISOString()
      };

      var modPayload = {
        blocked_words: words,
        auto_delete_days: daysVal,
        updated_at: new Date().toISOString()
      };

      Promise.all([
        fetch(SUPABASE_URL + "/rest/v1/aaa_settings?id=eq.1", {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
          body: JSON.stringify(settingsPayload)
        }),
        fetch(SUPABASE_URL + "/rest/v1/aaa_moderation?id=eq.1", {
          method: "PATCH",
          headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
          body: JSON.stringify(modPayload)
        })
      ])
        .then(function (rs) {
          if (!rs[0].ok || !rs[1].ok) throw new Error("Could not save AAA controls.");
          showStatus($("aaaOut"), "ok", "AAA controls saved.");
        })
        .catch(function (err) {
          showStatus($("aaaOut"), "err", err && err.message ? err.message : "Could not save AAA controls.");
        })
        .then(function () {
          btn.disabled = false;
        });
    });
  }

  function loadSiteSettingsAdmin() {
    var session = getSession();
    if (!session || !session.access_token || !$("siteSettingsForm")) return;
    fetch(SUPABASE_URL + "/rest/v1/site_settings?id=eq.1&select=hero_line,contact_links,visible_sections,analytics_url", {
      headers: authHeaders(session.access_token)
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var cfg = Array.isArray(rows) && rows[0];
        if (!cfg) return;
        if ($("setHeroLine") && cfg.hero_line) $("setHeroLine").value = cfg.hero_line;
        var cl = cfg.contact_links || {};
        if ($("setEmail")) $("setEmail").value = cl.email || "";
        if ($("setWhatsapp")) $("setWhatsapp").value = cl.whatsapp || "";
        if ($("setInstagram")) $("setInstagram").value = cl.instagram || "";
        if ($("setSnapchat")) $("setSnapchat").value = cl.snapchat || "";
        if ($("setGithub")) $("setGithub").value = cl.github || "";
        var vs = cfg.visible_sections || {};
        if ($("secNow")) $("secNow").checked = vs.now !== false;
        if ($("secWork")) $("secWork").checked = vs.work !== false;
        if ($("secPhotos")) $("secPhotos").checked = vs.photos !== false;
        if ($("secTools")) $("secTools").checked = vs.tools !== false;
        if ($("secAsk")) $("secAsk").checked = vs.ask !== false;
        if ($("secStory")) $("secStory").checked = vs.story !== false;
        if ($("secContact")) $("secContact").checked = vs.contact !== false;
        if ($("setAnalyticsUrl")) $("setAnalyticsUrl").value = cfg.analytics_url || "https://dash.cloudflare.com/";
        if ($("analyticsLink") && /^https?:\/\//i.test(cfg.analytics_url || "")) {
          $("analyticsLink").href = cfg.analytics_url;
        }
      })
      .catch(function () {});
  }

  if ($("siteSettingsForm")) {
    $("siteSettingsForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var session = getSession();
      if (!session) return;
      var hero = $("setHeroLine").value.trim();
      if (!hero) {
        showStatus($("siteSettingsOut"), "err", "Hero line cannot be empty.");
        return;
      }
      var analyticsUrl = $("setAnalyticsUrl").value.trim() || "https://dash.cloudflare.com/";
      var payload = {
        hero_line: hero,
        contact_links: {
          email: $("setEmail").value.trim(),
          whatsapp: $("setWhatsapp").value.trim(),
          instagram: $("setInstagram").value.trim(),
          snapchat: $("setSnapchat").value.trim(),
          github: $("setGithub").value.trim()
        },
        visible_sections: {
          now: $("secNow").checked,
          work: $("secWork").checked,
          photos: $("secPhotos").checked,
          tools: $("secTools").checked,
          ask: $("secAsk").checked,
          story: $("secStory").checked,
          contact: $("secContact").checked
        },
        analytics_url: analyticsUrl,
        updated_at: new Date().toISOString()
      };
      var btn = $("siteSettingsSaveBtn");
      btn.disabled = true;
      showStatus($("siteSettingsOut"), "", "");
      fetch(SUPABASE_URL + "/rest/v1/site_settings?id=eq.1", {
        method: "PATCH",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
        body: JSON.stringify(payload)
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not save site settings.");
          if ($("analyticsLink") && /^https?:\/\//i.test(analyticsUrl)) {
            $("analyticsLink").href = analyticsUrl;
          }
          showStatus($("siteSettingsOut"), "ok", "Site settings saved.");
        })
        .catch(function (err) {
          showStatus($("siteSettingsOut"), "err", err && err.message ? err.message : "Could not save site settings.");
        })
        .then(function () {
          btn.disabled = false;
        });
    });
  }

  function loadTrafficStats() {
    var session = getSession();
    if (!session || !session.access_token) return;
    fetch(SUPABASE_URL + "/rest/v1/page_views?select=day,path,views&order=day.desc", {
      headers: authHeaders(session.access_token)
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!Array.isArray(rows)) return;
        var todayStr = new Date().toISOString().slice(0, 10);
        var weekAgo = new Date(Date.now() - 6 * 86400_000).toISOString().slice(0, 10);
        var todaySum = 0;
        var weekSum = 0;
        var totalSum = 0;
        var byPath = { "/": 0, "/aaa/": 0, "/now/": 0, "/notes/": 0 };

        rows.forEach(function (row) {
          var v = Number(row.views) || 0;
          totalSum += v;
          if (row.day === todayStr) todaySum += v;
          if (row.day >= weekAgo) weekSum += v;
          byPath[row.path] = (byPath[row.path] || 0) + v;
        });

        if ($("statViewsToday")) $("statViewsToday").textContent = String(todaySum);
        if ($("trafficToday")) $("trafficToday").textContent = String(todaySum);
        if ($("traffic7d")) $("traffic7d").textContent = String(weekSum);
        if ($("trafficTotal")) $("trafficTotal").textContent = String(totalSum);

        var list = $("trafficPages");
        if (list) {
          list.replaceChildren();
          Object.keys(byPath).forEach(function (p) {
            var rowEl = document.createElement("div");
            rowEl.className = "switch-row";
            var lbl = document.createElement("span");
            lbl.textContent = p === "/" ? "Home (/)" : p;
            var val = document.createElement("strong");
            val.textContent = String(byPath[p]) + " views";
            rowEl.appendChild(lbl);
            rowEl.appendChild(val);
            list.appendChild(rowEl);
          });
        }
      })
      .catch(function () {});
  }

  function loadMfaSettings() {
    var session = getSession();
    var statusEl = $("mfaStatusText");
    var startBtn = $("mfaStartEnrollBtn");
    var disableBtn = $("mfaDisableBtn");
    var enrollBox = $("mfaEnrollBox");
    if (!statusEl || !session || !session.access_token) return;
    fetchFactors(session.access_token).then(function (factors) {
      var verified = factors.find(function (f) {
        return f.factor_type === "totp" && f.status === "verified";
      });
      if (enrollBox) enrollBox.hidden = true;
      if (verified) {
        statusEl.textContent = "Enabled (authenticator app active).";
        if (startBtn) startBtn.hidden = true;
        if (disableBtn) {
          disableBtn.hidden = false;
          disableBtn.dataset.factorId = verified.id;
        }
      } else {
        statusEl.textContent = "Not enabled yet. Recommended for owner security.";
        if (startBtn) startBtn.hidden = false;
        if (disableBtn) disableBtn.hidden = true;
      }
    });
  }

  function loadNowStatus() {
    var b = $("statusInput");
    var l = $("learningInput");
    var s = $("listeningInput");
    if (!b || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/site_now?id=eq.1&select=building,learning,listening", {
      headers: authHeaders()
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (Array.isArray(rows) && rows[0]) {
          if (rows[0].building) b.value = rows[0].building;
          if (l && rows[0].learning) l.value = rows[0].learning;
          if (s && rows[0].listening) s.value = rows[0].listening;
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
    var active = messages.filter(function (m) { return !m.is_archived; });
    var unread = active.filter(function (m) { return !m.is_read; }).length;
    var replied = active.filter(function (m) { return Boolean(m.reply && m.reply.trim()); }).length;
    var badge = $("unreadBadge");
    if (unread > 0) {
      badge.textContent = unread + " unread";
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
    if ($("bottomUnreadDot")) $("bottomUnreadDot").hidden = unread === 0;
    if ($("statUnread")) $("statUnread").textContent = String(unread);
    if ($("statTotal")) $("statTotal").textContent = String(active.length);
    if ($("statReplied")) $("statReplied").textContent = String(replied);
  }

  function getFilteredMessages() {
    var q = searchQuery.trim().toLowerCase();
    return messages.filter(function (m) {
      if (activeCategory === "archived") {
        if (!m.is_archived) return false;
      } else {
        if (m.is_archived) return false;
        if (activeCategory !== "all" && m.category !== activeCategory) return false;
      }
      if (!q) return true;
      var hay = [m.body, m.reply, m.name, m.email, m.subject, m.category]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function updateBulkBar(filtered) {
    var bar = $("bulkBar");
    var countEl = $("bulkCount");
    var selAll = $("bulkSelectAll");
    var archBtn = $("bulkArchiveBtn");
    if (!bar) return;
    var ids = Object.keys(selectedIds).filter(function (id) { return selectedIds[id]; });
    bar.hidden = !filtered.length;
    if (countEl) countEl.textContent = ids.length ? ids.length + " selected" : "Select";
    if (selAll) {
      selAll.checked = filtered.length > 0 && filtered.every(function (m) { return !!selectedIds[m.id]; });
    }
    if (archBtn) {
      archBtn.textContent = activeCategory === "archived" ? "Unarchive" : "Archive";
    }
  }

  function renderMessages() {
    var list = $("list");
    list.replaceChildren();
    updateUnreadBadge();

    var filtered = getFilteredMessages();
    updateBulkBar(filtered);

    if (!filtered.length) {
      var empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = searchQuery.trim()
        ? "No messages match your search."
        : activeCategory === "archived"
          ? "No archived messages."
          : activeCategory === "all"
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

      var sel = document.createElement("input");
      sel.type = "checkbox";
      sel.className = "msg-select";
      sel.setAttribute("aria-label", "Select message");
      sel.checked = !!selectedIds[m.id];
      sel.onchange = function () {
        if (sel.checked) selectedIds[m.id] = true;
        else delete selectedIds[m.id];
        updateBulkBar(filtered);
      };
      meta.appendChild(sel);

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

      var archiveBtn = document.createElement("button");
      archiveBtn.type = "button";
      archiveBtn.className = "btn-sm";
      archiveBtn.textContent = m.is_archived ? "Unarchive" : "Archive";
      archiveBtn.onclick = function () { toggleArchive(m, archiveBtn); };

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-sm danger";
      delBtn.textContent = "Delete";
      delBtn.onclick = function () { deleteMessage(m, delBtn); };

      actions.appendChild(saveReplyBtn);
      actions.appendChild(shareBtn);
      actions.appendChild(toggleBtn);
      actions.appendChild(archiveBtn);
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

  function toggleArchive(msg, btn) {
    var session = getSession();
    if (!session) return;
    btn.disabled = true;
    var nextArchived = !msg.is_archived;
    fetch(SUPABASE_URL + "/rest/v1/messages?id=eq." + encodeURIComponent(msg.id), {
      method: "PATCH",
      headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
      body: JSON.stringify({ is_archived: nextArchived })
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Could not update archive state.");
        msg.is_archived = nextArchived;
        delete selectedIds[msg.id];
        renderMessages();
      })
      .catch(function (err) {
        btn.disabled = false;
        showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not update message.");
      });
  }

  function selectedIdList() {
    return Object.keys(selectedIds).filter(function (id) { return selectedIds[id]; });
  }

  function bulkPatch(patchObj, onSuccess) {
    var session = getSession();
    var ids = selectedIdList();
    if (!session || !ids.length) return;
    var inList = "(" + ids.map(encodeURIComponent).join(",") + ")";
    fetch(SUPABASE_URL + "/rest/v1/messages?id=in." + inList, {
      method: "PATCH",
      headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
      body: JSON.stringify(patchObj)
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Bulk update failed.");
        onSuccess(ids);
        selectedIds = {};
        renderMessages();
      })
      .catch(function (err) {
        showStatus($("inboxOut"), "err", err && err.message ? err.message : "Bulk update failed.");
      });
  }

  if ($("inboxSearch")) {
    $("inboxSearch").addEventListener("input", function () {
      searchQuery = $("inboxSearch").value;
      renderMessages();
    });
  }

  if ($("bulkSelectAll")) {
    $("bulkSelectAll").addEventListener("change", function () {
      var checked = $("bulkSelectAll").checked;
      getFilteredMessages().forEach(function (m) {
        if (checked) selectedIds[m.id] = true;
        else delete selectedIds[m.id];
      });
      renderMessages();
    });
  }

  if ($("bulkReadBtn")) {
    $("bulkReadBtn").addEventListener("click", function () {
      bulkPatch({ is_read: true }, function (ids) {
        messages.forEach(function (m) {
          if (ids.indexOf(m.id) !== -1) m.is_read = true;
        });
      });
    });
  }

  if ($("bulkArchiveBtn")) {
    $("bulkArchiveBtn").addEventListener("click", function () {
      var nextArchived = activeCategory !== "archived";
      bulkPatch({ is_archived: nextArchived }, function (ids) {
        messages.forEach(function (m) {
          if (ids.indexOf(m.id) !== -1) m.is_archived = nextArchived;
        });
      });
    });
  }

  if ($("bulkDeleteBtn")) {
    $("bulkDeleteBtn").addEventListener("click", function () {
      var session = getSession();
      var ids = selectedIdList();
      if (!session || !ids.length) return;
      if (!window.confirm("Delete " + ids.length + " selected message(s)? This cannot be undone.")) return;
      var inList = "(" + ids.map(encodeURIComponent).join(",") + ")";
      fetch(SUPABASE_URL + "/rest/v1/messages?id=in." + inList, {
        method: "DELETE",
        headers: authHeaders(session.access_token)
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Bulk delete failed.");
          messages = messages.filter(function (m) { return ids.indexOf(m.id) === -1; });
          selectedIds = {};
          renderMessages();
        })
        .catch(function (err) {
          showStatus($("inboxOut"), "err", err && err.message ? err.message : "Bulk delete failed.");
        });
    });
  }

  function csvCell(val) {
    var s = String(val == null ? "" : val);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  if ($("exportCsvBtn")) {
    $("exportCsvBtn").addEventListener("click", function () {
      var rows = getFilteredMessages();
      if (!rows.length) {
        showStatus($("inboxOut"), "err", "No messages to export.");
        return;
      }
      var header = ["created_at", "category", "body", "reply", "name", "email", "subject", "is_read", "is_archived"];
      var lines = [header.join(",")];
      rows.forEach(function (m) {
        lines.push([
          csvCell(m.created_at),
          csvCell(m.category),
          csvCell(m.body),
          csvCell(m.reply),
          csvCell(m.name),
          csvCell(m.email),
          csvCell(m.subject),
          csvCell(m.is_read),
          csvCell(m.is_archived)
        ].join(","));
      });
      var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "aneesh-messages-" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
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
        return enterWithMfaCheck(session);
      })
      .catch(function (err) {
        showStatus($("loginOut"), "err", err && err.message ? err.message : "Sign in failed.");
      })
      .then(function () {
        $("loginBtn").disabled = false;
      });
  });

  if ($("mfaForm")) {
    $("mfaForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var session = getSession();
      var code = $("mfaCode").value.trim();
      if (!session || !pendingMfaFactorId || code.length !== 6) {
        showStatus($("mfaOut"), "err", "Enter the 6-digit code from your authenticator app.");
        return;
      }
      $("mfaBtn").disabled = true;
      showStatus($("mfaOut"), "", "");
      fetch(SUPABASE_URL + "/auth/v1/factors/" + encodeURIComponent(pendingMfaFactorId) + "/challenge", {
        method: "POST",
        headers: authHeaders(session.access_token)
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok || !d.id) throw new Error(d.message || "Could not start 2FA challenge.");
            return d.id;
          });
        })
        .then(function (challengeId) {
          return fetch(SUPABASE_URL + "/auth/v1/factors/" + encodeURIComponent(pendingMfaFactorId) + "/verify", {
            method: "POST",
            headers: authHeaders(session.access_token),
            body: JSON.stringify({ challenge_id: challengeId, code: code })
          });
        })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok || !d.access_token) throw new Error(d.message || "Invalid 2FA code.");
            saveSession(d);
            showInboxView();
            loadMessages();
          });
        })
        .catch(function (err) {
          showStatus($("mfaOut"), "err", err && err.message ? err.message : "2FA verification failed.");
        })
        .then(function () {
          $("mfaBtn").disabled = false;
        });
    });
  }

  if ($("mfaCancelBtn")) {
    $("mfaCancelBtn").addEventListener("click", function () {
      saveSession(null);
      showLoginOnly();
    });
  }

  if ($("mfaStartEnrollBtn")) {
    $("mfaStartEnrollBtn").addEventListener("click", function () {
      var session = getSession();
      if (!session) return;
      showStatus($("mfaSettingsOut"), "", "");
      fetch(SUPABASE_URL + "/auth/v1/factors", {
        method: "POST",
        headers: authHeaders(session.access_token),
        body: JSON.stringify({ factor_type: "totp", friendly_name: "Aneesh Admin " + Date.now() })
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok || !d.id || !d.totp) throw new Error(d.message || "Could not start 2FA setup.");
            enrollingFactorId = d.id;
            var qrWrap = $("mfaQrWrap");
            if (qrWrap) {
              qrWrap.replaceChildren();
              var qrRaw = String(d.totp.qr_code || "").trim();
              var svgText = qrRaw;
              var svgDataMatch = qrRaw.match(/^data:image\/svg\+xml[^,]*,([\s\S]*)$/i);
              if (svgDataMatch) {
                svgText = svgDataMatch[1];
                try {
                  if (svgText.indexOf("%3C") !== -1 || svgText.indexOf("%3c") !== -1) {
                    svgText = decodeURIComponent(svgText);
                  }
                } catch (e) {}
              }
              var renderedSvg = false;
              if (svgText.indexOf("<svg") !== -1 && window.DOMParser) {
                try {
                  var doc = new DOMParser().parseFromString(svgText.trim(), "image/svg+xml");
                  var svgEl = doc && doc.documentElement;
                  if (svgEl && svgEl.nodeName.toLowerCase() === "svg") {
                    svgEl.querySelectorAll("script").forEach(function (s) { s.remove(); });
                    if (!svgEl.getAttribute("viewBox")) {
                      var ow = parseFloat(svgEl.getAttribute("width")) || 200;
                      var oh = parseFloat(svgEl.getAttribute("height")) || ow;
                      svgEl.setAttribute("viewBox", "0 0 " + ow + " " + oh);
                    }
                    svgEl.setAttribute("width", "200");
                    svgEl.setAttribute("height", "200");
                    svgEl.style.display = "block";
                    svgEl.style.maxWidth = "100%";
                    svgEl.style.height = "auto";
                    qrWrap.appendChild(document.importNode(svgEl, true));
                    renderedSvg = true;
                  }
                } catch (e) {}
              }
              if (!renderedSvg && qrRaw) {
                var img = document.createElement("img");
                img.alt = "Authenticator QR code";
                img.width = 180;
                img.height = 180;
                img.style.display = "block";
                img.src = qrRaw;
                qrWrap.appendChild(img);
              }
            }
            if ($("mfaSecretText")) $("mfaSecretText").textContent = d.totp.secret || "";
            if ($("mfaUriLink")) {
              if (d.totp.uri && /^otpauth:\/\//i.test(d.totp.uri)) {
                $("mfaUriLink").href = d.totp.uri;
                $("mfaUriLink").hidden = false;
              } else {
                $("mfaUriLink").hidden = true;
              }
            }
            if ($("mfaEnrollBox")) $("mfaEnrollBox").hidden = false;
          });
        })
        .catch(function (err) {
          showStatus($("mfaSettingsOut"), "err", err && err.message ? err.message : "Could not start 2FA setup.");
        });
    });
  }

  if ($("mfaConfirmForm")) {
    $("mfaConfirmForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var session = getSession();
      var code = $("mfaConfirmCode").value.replace(/\s+/g, "").trim();
      if (!session || !enrollingFactorId || !/^\d{6}$/.test(code)) {
        showStatus($("mfaSettingsOut"), "err", "Enter the 6-digit code from your authenticator app (not the secret key).");
        return;
      }
      $("mfaConfirmBtn").disabled = true;
      showStatus($("mfaSettingsOut"), "", "");
      fetch(SUPABASE_URL + "/auth/v1/factors/" + encodeURIComponent(enrollingFactorId) + "/challenge", {
        method: "POST",
        headers: authHeaders(session.access_token),
        body: JSON.stringify({})
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok || !d.id) throw new Error(d.msg || d.error_description || d.message || "Challenge failed.");
            return d.id;
          });
        })
        .then(function (challengeId) {
          return fetch(SUPABASE_URL + "/auth/v1/factors/" + encodeURIComponent(enrollingFactorId) + "/verify", {
            method: "POST",
            headers: authHeaders(session.access_token),
            body: JSON.stringify({ challenge_id: challengeId, code: code })
          });
        })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok || !d.access_token) throw new Error(d.msg || d.error_description || d.message || "Invalid 6-digit code.");
            saveSession(d);
            enrollingFactorId = "";
            if ($("mfaConfirmCode")) $("mfaConfirmCode").value = "";
            showStatus($("mfaSettingsOut"), "ok", "2FA is now enabled.");
            loadMfaSettings();
          });
        })
        .catch(function (err) {
          showStatus($("mfaSettingsOut"), "err", err && err.message ? err.message : "Could not enable 2FA.");
        })
        .then(function () {
          $("mfaConfirmBtn").disabled = false;
        });
    });
  }

  if ($("mfaDisableBtn")) {
    $("mfaDisableBtn").addEventListener("click", function () {
      var session = getSession();
      var fid = $("mfaDisableBtn").dataset.factorId;
      if (!session || !fid) return;
      fetch(SUPABASE_URL + "/auth/v1/factors/" + encodeURIComponent(fid), {
        method: "DELETE",
        headers: authHeaders(session.access_token)
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not remove 2FA.");
          showStatus($("mfaSettingsOut"), "ok", "2FA removed.");
          loadMfaSettings();
        })
        .catch(function (err) {
          showStatus($("mfaSettingsOut"), "err", err && err.message ? err.message : "Could not remove 2FA.");
        });
    });
  }

  document.querySelectorAll("#adminTabs .tab").forEach(function (t) {
    t.addEventListener("click", function () {
      setAdminPanel(t.dataset.panel);
    });
  });

  document.querySelectorAll("#adminBottomNav .app-tab[data-panel], #adminMoreSheet .app-sheet-item[data-panel]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      try { navigator.vibrate && navigator.vibrate(10); } catch (e) {}
      setAdminPanel(btn.dataset.panel);
    });
  });

  if ($("adminMoreBtn")) {
    $("adminMoreBtn").addEventListener("click", function () {
      if ($("adminMoreSheet") && !$("adminMoreSheet").hidden) closeMoreSheet();
      else openMoreSheet();
    });
  }
  if ($("adminMoreBackdrop")) $("adminMoreBackdrop").addEventListener("click", closeMoreSheet);
  if ($("adminMoreClose")) $("adminMoreClose").addEventListener("click", closeMoreSheet);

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
    var swPath = location.pathname.indexOf("/admin") !== -1 ? "../sw.js" : "sw.js";
    navigator.serviceWorker.register(swPath).catch(function () {});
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
      var building = $("statusInput").value.trim();
      var learning = $("learningInput") ? $("learningInput").value.trim() : "";
      var listening = $("listeningInput") ? $("listeningInput").value.trim() : "";
      if (!building || !learning || !listening) {
        showStatus($("inboxOut"), "err", "Fill in Building, Learning, and Listening to.");
        return;
      }
      var btn = $("statusSaveBtn");
      btn.disabled = true;
      fetch(SUPABASE_URL + "/rest/v1/site_now?id=eq.1", {
        method: "PATCH",
        headers: Object.assign({ Prefer: "return=minimal" }, authHeaders(session.access_token)),
        body: JSON.stringify({
          building: building,
          learning: learning,
          listening: listening,
          updated_at: new Date().toISOString()
        })
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Could not update Right now.");
          showStatus($("inboxOut"), "ok", "Right now card updated.");
        })
        .catch(function (err) {
          showStatus($("inboxOut"), "err", err && err.message ? err.message : "Could not update Right now.");
        })
        .then(function () {
          btn.disabled = false;
        });
    });
  }

  ensureValidSession().then(function (session) {
    if (session) {
      enterWithMfaCheck(session);
    } else {
      saveSession(null);
      showLoginOnly();
    }
  });
})();
