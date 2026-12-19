(function () {
  var $ = function (id) { return document.getElementById(id); };
  var config = window.APP_CONFIG || {};
  var SUPABASE_URL = config.SUPABASE_URL || "";
  var SUPABASE_ANON_KEY = config.SUPABASE_ANON_KEY || "";

  function formatUpdated(iso) {
    try {
      return "Last updated " + new Date(iso).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short"
      });
    } catch (e) {
      return "Updated recently";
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
        if (Array.isArray(rows) && rows[0]) {
          if (rows[0].building && $("nowText")) {
            $("nowText").textContent = rows[0].building;
          }
          if (rows[0].updated_at && $("nowUpdated")) {
            $("nowUpdated").textContent = formatUpdated(rows[0].updated_at);
          }
          ["building", "learning", "listening"].forEach(function (k) {
            var el = document.querySelector('[data-now="' + k + '"]');
            if (el && rows[0][k]) el.textContent = rows[0][k];
          });
        }
      })
      .catch(function () {});
  }

  loadNowStatus();

  function recordVisit() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    try {
      if (sessionStorage.getItem("v_/now/")) return;
      sessionStorage.setItem("v_/now/", "1");
    } catch (e) {}
    fetch(SUPABASE_URL + "/rest/v1/rpc/record_visit", {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      },
      body: JSON.stringify({ visit_path: "/now/" })
    }).catch(function () {});
  }
  window.addEventListener("load", function () { setTimeout(recordVisit, 400); });

  var VOTED_KEY = "aaa_voted_polls";
  var polls = [];

  function getVoted() {
    try {
      return JSON.parse(localStorage.getItem(VOTED_KEY) || "{}");
    } catch (e) {
      return {};
    }
  }

  function setVoted(pollId, idx) {
    try {
      var v = getVoted();
      v[pollId] = idx;
      localStorage.setItem(VOTED_KEY, JSON.stringify(v));
    } catch (e) {}
  }

  function renderPolls() {
    var list = $("pollsList");
    if (!list) return;
    list.innerHTML = "";

    if (!polls.length) {
      var empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = "No active polls right now.";
      list.appendChild(empty);
      return;
    }

    var voted = getVoted();
    polls.forEach(function (poll) {
      var card = document.createElement("article");
      card.className = "poll-card";

      var q = document.createElement("h3");
      q.className = "poll-q";
      q.textContent = poll.question;
      card.appendChild(q);

      var opts = Array.isArray(poll.options) ? poll.options : [];
      var counts = Array.isArray(poll.votes) ? poll.votes : [];
      var total = counts.reduce(function (sum, c) { return sum + (Number(c) || 0); }, 0);
      var hasVoted = Object.prototype.hasOwnProperty.call(voted, poll.id);
      var chosenIdx = voted[poll.id];

      var optBox = document.createElement("div");
      optBox.className = "poll-opts";

      opts.forEach(function (label, idx) {
        var count = Number(counts[idx]) || 0;
        var pct = total > 0 ? Math.round((count / total) * 100) : 0;

        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "poll-opt" + (hasVoted && chosenIdx === idx ? " chosen" : "");
        btn.disabled = hasVoted;

        var bar = document.createElement("span");
        bar.className = "poll-bar";
        bar.style.width = hasVoted ? pct + "%" : "0%";
        btn.appendChild(bar);

        var txt = document.createElement("span");
        txt.className = "poll-opt-text";
        txt.textContent = label;
        btn.appendChild(txt);

        if (hasVoted) {
          var stat = document.createElement("span");
          stat.className = "poll-stat";
          stat.textContent = pct + "% (" + count + ")";
          btn.appendChild(stat);
        }

        btn.onclick = function () { castVote(poll, idx, btn); };
        optBox.appendChild(btn);
      });

      card.appendChild(optBox);

      var foot = document.createElement("div");
      foot.className = "poll-foot";
      foot.textContent = hasVoted
        ? total + (total === 1 ? " vote" : " votes") + " · Thanks for voting!"
        : total + (total === 1 ? " vote" : " votes") + " · Tap to vote";
      card.appendChild(foot);

      list.appendChild(card);
    });
  }

  function castVote(poll, idx, btn) {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    btn.disabled = true;
    fetch(SUPABASE_URL + "/rest/v1/rpc/vote_poll", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      },
      body: JSON.stringify({ poll_id: poll.id, option_index: idx })
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Vote failed");
        return r.json();
      })
      .then(function (newVotes) {
        if (Array.isArray(newVotes)) poll.votes = newVotes;
        setVoted(poll.id, idx);
        renderPolls();
      })
      .catch(function () {
        btn.disabled = false;
      });
  }

  function loadPolls() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(SUPABASE_URL + "/rest/v1/polls?select=*&order=created_at.desc", {
      cache: "no-store",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + SUPABASE_ANON_KEY
      }
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        polls = Array.isArray(rows) ? rows : [];
        renderPolls();
      })
      .catch(function () {});
  }

  loadPolls();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("../sw.js").catch(function () {});
  }
})();
