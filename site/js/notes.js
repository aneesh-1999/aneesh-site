(function () {
  var $ = function (id) { return document.getElementById(id); };
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";
  var notes = [];

  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleDateString("en-GB", { dateStyle: "medium" });
    } catch (e) {
      return "";
    }
  }

  function appendInline(parent, text) {
    var re = /(`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
    var last = 0;
    var m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) {
        parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      }
      var tok = m[0];
      if (tok.charAt(0) === "`") {
        var code = document.createElement("code");
        code.textContent = tok.slice(1, -1);
        parent.appendChild(code);
      } else {
        var split = tok.indexOf("](");
        var label = tok.slice(1, split);
        var url = tok.slice(split + 2, -1);
        var a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = label;
        parent.appendChild(a);
      }
      last = re.lastIndex;
    }
    if (last < text.length) {
      parent.appendChild(document.createTextNode(text.slice(last)));
    }
  }

  function renderMarkdownSafe(container, md) {
    container.replaceChildren();
    var lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    var ul = null;

    function flushList() {
      if (ul) {
        container.appendChild(ul);
        ul = null;
      }
    }

    lines.forEach(function (raw) {
      var line = raw.trimEnd();
      if (!line.trim()) {
        flushList();
        return;
      }
      if (/^###\s+/.test(line)) {
        flushList();
        var h3 = document.createElement("h3");
        appendInline(h3, line.replace(/^###\s+/, ""));
        container.appendChild(h3);
      } else if (/^##\s+/.test(line)) {
        flushList();
        var h2 = document.createElement("h2");
        appendInline(h2, line.replace(/^##\s+/, ""));
        container.appendChild(h2);
      } else if (/^#\s+/.test(line)) {
        flushList();
        var h2b = document.createElement("h2");
        appendInline(h2b, line.replace(/^#\s+/, ""));
        container.appendChild(h2b);
      } else if (/^[-*]\s+/.test(line)) {
        if (!ul) ul = document.createElement("ul");
        var li = document.createElement("li");
        appendInline(li, line.replace(/^[-*]\s+/, ""));
        ul.appendChild(li);
      } else {
        flushList();
        var p = document.createElement("p");
        appendInline(p, line);
        container.appendChild(p);
      }
    });
    flushList();
  }

  function showList() {
    $("notesListView").hidden = false;
    $("notePostView").hidden = true;
    var list = $("notesList");
    list.replaceChildren();

    if (!notes.length) {
      var empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = "No notes published yet. Check back soon.";
      list.appendChild(empty);
      return;
    }

    notes.forEach(function (n) {
      var card = document.createElement("article");
      card.className = "msg-card";

      var head = document.createElement("div");
      head.className = "msg-head";
      var a = document.createElement("a");
      a.href = "#" + encodeURIComponent(n.slug);
      a.className = "note-link-title";
      a.textContent = n.title;
      var t = document.createElement("time");
      t.textContent = formatDate(n.published_at || n.created_at);
      head.appendChild(a);
      head.appendChild(t);
      card.appendChild(head);

      var excerpt = document.createElement("p");
      excerpt.className = "msg-body";
      var plain = String(n.body || "").replace(/[#*`]/g, "").trim();
      excerpt.textContent = plain.length > 160 ? plain.slice(0, 157) + "…" : plain;
      card.appendChild(excerpt);

      list.appendChild(card);
    });
  }

  function showPost(slug) {
    var post = notes.find(function (n) { return n.slug === slug; });
    if (!post) {
      showList();
      return;
    }
    $("notesListView").hidden = true;
    $("notePostView").hidden = false;
    $("noteTitle").textContent = post.title;
    $("noteDate").textContent = formatDate(post.published_at || post.created_at);
    renderMarkdownSafe($("noteBody"), post.body);
  }

  function syncRoute() {
    var h = decodeURIComponent((location.hash || "").slice(1));
    if (h && h !== "list") showPost(h);
    else showList();
  }

  if ($("noteBackBtn")) {
    $("noteBackBtn").addEventListener("click", function (e) {
      e.preventDefault();
      try { history.replaceState(null, "", "#list"); } catch (err) {}
      showList();
    });
  }
  window.addEventListener("hashchange", syncRoute);

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    showList();
    return;
  }

  fetch(SUPABASE_URL + "/rest/v1/notes?is_published=eq.true&select=id,slug,title,body,published_at,created_at&order=published_at.desc.nullslast,created_at.desc", {
    cache: "no-store",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + SUPABASE_ANON_KEY
    }
  })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) {
      notes = Array.isArray(rows) ? rows : [];
      syncRoute();
    })
    .catch(function () { showList(); });

  (function recordVisit() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    try {
      if (sessionStorage.getItem("v_/notes/")) return;
      sessionStorage.setItem("v_/notes/", "1");
    } catch (e) {}
    fetch(SUPABASE_URL + "/rest/v1/rpc/record_visit", {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      },
      body: JSON.stringify({ visit_path: "/notes/" })
    }).catch(function () {});
  })();
})();
