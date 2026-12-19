(function () {
  var $ = function (i) { return document.getElementById(i); };
  var root = document.documentElement;
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";

  function syncThemeMeta(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#faf8ff" : "#0c0a12");
  }

  var initialTheme = root.getAttribute("data-theme") ||
    (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  syncThemeMeta(initialTheme);

  var tg = $("tg");
  if (tg) {
    tg.addEventListener("click", function () {
      var cur = root.getAttribute("data-theme") ||
        (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
      var next = cur === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      syncThemeMeta(next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  var els = document.querySelectorAll(".rv");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add("in"); });
  }

  function formatNowUpdated(iso) {
    try {
      return "Updated " + new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    } catch (e) {
      return "";
    }
  }

  function loadNowStatus() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/site_now?id=eq.1&select=building,learning,listening,updated_at", {
      cache: "no-store",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      }
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var row = Array.isArray(rows) && rows[0];
        if (!row) return;
        ["building", "learning", "listening"].forEach(function (key) {
          var el = document.querySelector('[data-now="' + key + '"]');
          if (el && row[key]) el.textContent = row[key];
        });
        var upd = document.querySelector('[data-now="updated"]');
        if (upd && row.updated_at) {
          var txt = formatNowUpdated(row.updated_at);
          if (txt) upd.textContent = txt;
        }
      })
      .catch(function () {});
  }
  loadNowStatus();

  function safeHref(url) {
    var s = String(url || "").trim();
    if (/^(https?:\/\/|mailto:)/i.test(s) || s.charAt(0) === "/") return s;
    return "#";
  }

  var photosSectionDisabled = false;

  function loadSiteSettings() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/site_settings?id=eq.1&select=hero_line,contact_links,visible_sections", {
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
        if (cfg.hero_line && $("heroLead")) {
          $("heroLead").textContent = cfg.hero_line;
        }
        if (cfg.contact_links && typeof cfg.contact_links === "object") {
          ["email", "whatsapp", "instagram", "snapchat", "github"].forEach(function (k) {
            var a = document.querySelector('[data-contact="' + k + '"]');
            var val = cfg.contact_links[k];
            if (a && val) {
              var href = safeHref(val);
              if (href !== "#") {
                a.href = href;
                a.hidden = false;
              }
            } else if (a && val === "") {
              a.hidden = true;
            }
          });
        }
        if (cfg.visible_sections && typeof cfg.visible_sections === "object") {
          ["now", "work", "tools", "ask", "story", "contact"].forEach(function (id) {
            var sec = $(id);
            if (sec && cfg.visible_sections[id] === false) sec.hidden = true;
          });
          if (cfg.visible_sections.photos === false) {
            photosSectionDisabled = true;
            if ($("photos")) $("photos").hidden = true;
          }
        }
      })
      .catch(function () {});
  }
  loadSiteSettings();

  function buildProjectTile(p) {
    var art = document.createElement("article");
    var style = p.style || "default";
    var cls = "t rv in ";
    if (style === "music") cls += "music s3";
    else if (style === "left") cls += "left s3";
    else if (style === "mini") cls += "mini s2";
    else cls += "s3";
    art.className = cls;

    var h3 = document.createElement("h3");
    h3.textContent = p.name || "";
    art.appendChild(h3);

    if (Array.isArray(p.platforms)) {
      p.platforms.forEach(function (plat) {
        var tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = plat;
        art.appendChild(tag);
      });
    }

    var desc = document.createElement("p");
    desc.className = style === "mini" ? "" : "tl";
    desc.textContent = p.description || "";
    art.appendChild(desc);

    if (Array.isArray(p.links) && p.links.length) {
      var linksWrap = document.createElement("div");
      linksWrap.className = "t-links";
      p.links.forEach(function (lnk) {
        if (!lnk || !lnk.label || !lnk.url) return;
        var a = document.createElement("a");
        a.className = "l";
        if (style === "mini" || style === "default") a.style.color = "var(--accent)";
        a.href = safeHref(lnk.url);
        if (/^https?:\/\//i.test(a.href)) {
          a.target = "_blank";
          a.rel = "noopener";
        }
        a.textContent = lnk.label;
        linksWrap.appendChild(a);
      });
      art.appendChild(linksWrap);
    }

    if (style === "music") {
      var bars = document.createElement("div");
      bars.className = "bars";
      bars.setAttribute("aria-hidden", "true");
      for (var i = 0; i < 7; i++) bars.appendChild(document.createElement("i"));
      art.appendChild(bars);
    } else if (style === "left") {
      var ring = document.createElement("div");
      ring.className = "ring";
      ring.setAttribute("aria-hidden", "true");
      art.appendChild(ring);
    }

    return art;
  }

  function loadProjects() {
    var grid = $("bentoGrid");
    var offTile = $("offClockTile");
    if (!grid || !offTile || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/projects?is_published=eq.true&select=id,name,platforms,description,links,style,sort_order&order=sort_order.asc,created_at.asc", {
      cache: "no-store",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      }
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) return;
        while (grid.firstChild && grid.firstChild !== offTile) {
          grid.removeChild(grid.firstChild);
        }
        rows.forEach(function (p) {
          grid.insertBefore(buildProjectTile(p), offTile);
        });
      })
      .catch(function () {});
  }
  loadProjects();

  function loadPhotos() {
    var sec = $("photos");
    var grid = $("photosGrid");
    if (!sec || !grid || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/photos?is_published=eq.true&select=id,public_url,caption,sort_order&order=sort_order.asc,created_at.desc", {
      cache: "no-store",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      }
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) {
          sec.hidden = true;
          return;
        }
        grid.replaceChildren();
        rows.forEach(function (p) {
          var url = safeHref(p.public_url);
          if (url === "#") return;
          var fig = document.createElement("figure");
          fig.className = "photo-card";
          var img = document.createElement("img");
          img.src = url;
          img.alt = p.caption || "Photo by Aneesh";
          img.loading = "lazy";
          img.decoding = "async";
          fig.appendChild(img);
          if (p.caption) {
            var cap = document.createElement("figcaption");
            cap.textContent = p.caption;
            fig.appendChild(cap);
          }
          grid.appendChild(fig);
        });
        sec.hidden = photosSectionDisabled || !grid.children.length;
      })
      .catch(function () {});
  }
  loadPhotos();

  function loadHomeNotes() {
    var sec = $("homeNotes");
    var list = $("homeNotesList");
    if (!sec || !list || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/notes?is_published=eq.true&select=slug,title,published_at,created_at&order=published_at.desc.nullslast,created_at.desc&limit=3", {
      cache: "no-store",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      }
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) {
          sec.hidden = true;
          return;
        }
        list.replaceChildren();
        rows.forEach(function (n) {
          var card = document.createElement("article");
          card.className = "msg-card";
          var head = document.createElement("div");
          head.className = "msg-head";
          var a = document.createElement("a");
          a.className = "note-link-title";
          a.href = "notes/#" + encodeURIComponent(n.slug);
          a.textContent = n.title;
          var t = document.createElement("time");
          try {
            t.textContent = new Date(n.published_at || n.created_at).toLocaleDateString("en-GB", { dateStyle: "medium" });
          } catch (e) {}
          head.appendChild(a);
          head.appendChild(t);
          card.appendChild(head);
          list.appendChild(card);
        });
        sec.hidden = false;
      })
      .catch(function () {});
  }
  loadHomeNotes();

  function recordVisit() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    try {
      if (sessionStorage.getItem("v_/")) return;
      sessionStorage.setItem("v_/", "1");
    } catch (e) {}
    fetch(SUPABASE_URL + "/rest/v1/rpc/record_visit", {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      },
      body: JSON.stringify({ visit_path: "/" })
    }).catch(function () {});
  }
  window.addEventListener("load", function () { setTimeout(recordVisit, 400); });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      setTimeout(function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      }, 1500);
    });
  }
})();
