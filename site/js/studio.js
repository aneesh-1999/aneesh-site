(function () {
  var $ = function (id) { return document.getElementById(id); };

  var STYLES = [
    { id: "sunset", name: "Sunset", bg: ["#ec4899", "#f97316"], bubble: "#ffffff", bubbleHead: "#ec4899", bubbleText: "#1c1730", defaultLightText: true },
    { id: "bubblegum", name: "Bubblegum", bg: ["#f472b6", "#a855f7"], bubble: "#fff5fb", bubbleHead: "#db2777", bubbleText: "#23142e", defaultLightText: true },
    { id: "neon", name: "Neon night", bg: ["#090814", "#1b1136"], bubble: "#131024", bubbleHead: "#22d3ee", bubbleText: "#f3f0fa", border: "#22d3ee", defaultLightText: true },
    { id: "ocean", name: "Ocean", bg: ["#0284c7", "#0d9488"], bubble: "#ffffff", bubbleHead: "#0284c7", bubbleText: "#0f172a", defaultLightText: true },
    { id: "fire", name: "Fire", bg: ["#b91c1c", "#fb923c"], bubble: "#1c1012", bubbleHead: "#f97316", bubbleText: "#fff7ed", defaultLightText: true },
    { id: "mint", name: "Mint", bg: ["#a7f3d0", "#6ee7b7"], bubble: "#ffffff", bubbleHead: "#059669", bubbleText: "#064e3b", defaultLightText: false },
    { id: "grape", name: "Grape", bg: ["#0e0c14", "#2e1065"], bubble: "#16131f", bubbleHead: "#a78bfa", bubbleText: "#ece9f5", border: "#2a2538", defaultLightText: true },
    { id: "bw", name: "B&W minimal", bg: ["#fafafa", "#e5e5e5"], bubble: "#111111", bubbleHead: "#3f3f46", bubbleText: "#fafafa", defaultLightText: false },
    { id: "polaroid", name: "Polaroid", bg: ["#27272a", "#18181b"], bubble: "#ffffff", bubbleHead: "#18181b", bubbleText: "#18181b", polaroid: true, defaultLightText: true },
    { id: "chat", name: "Chat bubble", bg: ["#1e1b4b", "#312e81"], bubble: "#3730a3", bubbleHead: "#818cf8", bubbleText: "#ffffff", defaultLightText: true },
    { id: "paper", name: "Paper note", bg: ["#fef3c7", "#fde68a"], bubble: "#fffbeb", bubbleHead: "#d97706", bubbleText: "#451a03", pattern: "lines", defaultLightText: false },
    { id: "retro", name: "Retro grid", bg: ["#1e1b4b", "#701a75"], bubble: "#0f172a", bubbleHead: "#f43f5e", bubbleText: "#f8fafc", pattern: "grid", border: "#f43f5e", defaultLightText: true },
    { id: "confetti", name: "Confetti", bg: ["#4f46e5", "#ec4899"], bubble: "#ffffff", bubbleHead: "#7c3aed", bubbleText: "#1e1b4b", pattern: "confetti", defaultLightText: true },
    { id: "glass", name: "Glass blur", bg: ["#0f172a", "#3b0764"], bubble: "rgba(255,255,255,0.14)", bubbleHead: "rgba(255,255,255,0.24)", bubbleText: "#ffffff", border: "rgba(255,255,255,0.3)", defaultLightText: true }
  ];

  var FONTS = {
    display: "'Bricolage Grotesque', 'Helvetica Neue', Arial, sans-serif",
    sans: "'Instrument Sans', 'Helvetica Neue', Arial, sans-serif",
    mono: "'SFMono-Regular', Menlo, Consolas, monospace"
  };

  var state = {
    msg: null,
    styleId: "sunset",
    format: "story",
    font: "display",
    size: 46,
    sticker: "",
    showReply: true,
    lightText: true,
    replyText: ""
  };

  function getStyle(id) {
    for (var i = 0; i < STYLES.length; i++) {
      if (STYLES[i].id === id) return STYLES[i];
    }
    return STYLES[0];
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

  function drawPattern(ctx, style, W, H) {
    if (style.pattern === "grid") {
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 2;
      for (var x = 0; x < W; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (var y = 0; y < H; y += 64) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
    } else if (style.pattern === "lines") {
      ctx.strokeStyle = "rgba(180,83,9,0.12)";
      ctx.lineWidth = 2;
      for (var ly = 120; ly < H; ly += 72) {
        ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(W, ly); ctx.stroke();
      }
    } else if (style.pattern === "confetti") {
      var cols = ["#facc15", "#2dd4bf", "#ffffff", "#fb7185", "#a78bfa"];
      for (var i = 0; i < 42; i++) {
        ctx.save();
        ctx.fillStyle = cols[i % cols.length];
        var px = ((i * 257) % (W - 80)) + 40;
        var py = ((i * 389) % (H - 80)) + 40;
        ctx.translate(px, py);
        ctx.rotate((i * 37) * Math.PI / 180);
        ctx.fillRect(-10, -5, 20, 10);
        ctx.restore();
      }
    }
  }

  function fitBlock(ctx, text, maxW, maxH, startSize, fontFamily, weight) {
    var sz = startSize;
    var lines = [];
    var lineH = 0;
    while (sz >= 22) {
      ctx.font = weight + " " + sz + "px " + fontFamily;
      lineH = Math.round(sz * 1.38);
      lines = wrapLines(ctx, text, maxW);
      if (lines.length * lineH <= maxH) break;
      sz -= 3;
    }
    return { size: sz, lineH: lineH, lines: lines };
  }

  function renderCanvas() {
    var canvas = $("studioCanvas");
    if (!canvas || !state.msg) return;
    var style = getStyle(state.styleId);
    var W = 1080;
    var H = state.format === "square" ? 1080 : 1920;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    var grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, style.bg[0]);
    grad.addColorStop(1, style.bg[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    drawPattern(ctx, style, W, H);

    var fontFamily = FONTS[state.font] || FONTS.display;
    var cardX = 88;
    var cardW = W - 176;
    var padX = 52;
    var innerW = cardW - padX * 2;
    var headerH = 92;

    var maxBubbleTextH = state.format === "square" ? 360 : 620;
    var qFit = fitBlock(ctx, state.msg.body, innerW, maxBubbleTextH, state.size, FONTS.sans, "500");
    var polaroidBottom = style.polaroid ? 48 : 0;
    var qBoxH = headerH + 40 + qFit.lines.length * qFit.lineH + 44 + polaroidBottom;

    var rFit = { size: state.size, lineH: 0, lines: [] };
    var showReply = state.showReply && state.replyText.trim().length > 0;
    if (showReply) {
      var maxReplyH = H - qBoxH - (state.format === "square" ? 240 : 480);
      rFit = fitBlock(ctx, state.replyText.trim(), innerW, Math.max(160, maxReplyH), state.size + 2, fontFamily, "500");
    }

    var gap = showReply ? 64 : 0;
    var totalH = qBoxH + gap + (showReply ? rFit.lines.length * rFit.lineH : 0);
    var topMargin = state.format === "square" ? 72 : 160;
    var startY = Math.max(topMargin, Math.round((H - totalH - 110) / 2));

    // Question card
    ctx.save();
    roundRect(ctx, cardX, startY, cardW, qBoxH, style.polaroid ? 18 : 34);
    ctx.fillStyle = style.bubble;
    ctx.fill();
    if (style.border) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = style.border;
      ctx.stroke();
    }
    ctx.clip();
    ctx.fillStyle = style.bubbleHead;
    ctx.fillRect(cardX, startY, cardW, headerH);
    ctx.restore();

    // Header label
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 30px " + FONTS.display;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("anonymous message", cardX + padX, startY + headerH / 2);

    // Optional sticker
    if (state.sticker) {
      ctx.font = "54px " + FONTS.sans;
      ctx.textAlign = "right";
      ctx.fillText(state.sticker, cardX + cardW - padX, startY + headerH / 2);
      ctx.textAlign = "left";
    }

    // Question body
    ctx.fillStyle = style.bubbleText;
    ctx.font = "500 " + qFit.size + "px " + FONTS.sans;
    ctx.textBaseline = "top";
    var qY = startY + headerH + 40;
    qFit.lines.forEach(function (line, i) {
      ctx.fillText(line, cardX + padX, qY + i * qFit.lineH);
    });

    // Reply body
    var textColor = state.lightText ? "#ffffff" : "#1c1730";
    if (showReply) {
      ctx.fillStyle = textColor;
      ctx.font = "500 " + rFit.size + "px " + fontFamily;
      var rY = startY + qBoxH + gap;
      rFit.lines.forEach(function (line, i) {
        ctx.fillText(line, cardX + padX, rY + i * rFit.lineH);
      });
    }

    // Footer
    ctx.fillStyle = state.lightText ? "rgba(255,255,255,0.85)" : "rgba(28,23,48,0.75)";
    ctx.font = "600 28px " + FONTS.sans;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(state.footerText || "@aneesh · anishdallakoti.com.np/aaa", W / 2, H - 56);
    ctx.textAlign = "left";
  }

  function scheduleRender() {
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(renderCanvas).catch(renderCanvas);
    } else {
      renderCanvas();
    }
  }

  function setStudioStatus(text, kind) {
    var el = $("studioStatus");
    if (!el) return;
    el.textContent = text || "";
    el.className = "studio-status" + (kind ? " " + kind : "");
  }

  function buildStyleButtons() {
    var grid = $("studioStyles");
    if (!grid || grid.childElementCount > 0) return;
    STYLES.forEach(function (s) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "style-pill";
      btn.dataset.styleId = s.id;
      btn.textContent = s.name;
      btn.style.background = "linear-gradient(135deg," + s.bg[0] + "," + s.bg[1] + ")";
      btn.style.color = s.defaultLightText ? "#ffffff" : "#1c1730";
      btn.onclick = function () {
        state.styleId = s.id;
        state.lightText = s.defaultLightText;
        $("studioTextTone").value = s.defaultLightText ? "light" : "dark";
        updateActiveStylePill();
        scheduleRender();
      };
      grid.appendChild(btn);
    });
  }

  function updateActiveStylePill() {
    document.querySelectorAll(".style-pill").forEach(function (b) {
      b.classList.toggle("active", b.dataset.styleId === state.styleId);
    });
  }

  function canvasBlob() {
    return new Promise(function (resolve) {
      $("studioCanvas").toBlob(resolve, "image/png");
    });
  }

  function downloadBlob(blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "aneesh-" + state.format + "-" + String(state.msg.id).slice(0, 8) + ".png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function bindControls() {
    if ($("studioClose").dataset.bound) return;
    $("studioClose").dataset.bound = "1";

    $("studioClose").onclick = function () {
      $("studioModal").hidden = true;
    };

    $("studioFormat").onchange = function () {
      state.format = this.value;
      scheduleRender();
    };
    $("studioFont").onchange = function () {
      state.font = this.value;
      scheduleRender();
    };
    $("studioSize").oninput = function () {
      state.size = Number(this.value) || 46;
      scheduleRender();
    };
    $("studioSticker").onchange = function () {
      state.sticker = this.value;
      scheduleRender();
    };
    $("studioShowReply").onchange = function () {
      state.showReply = this.checked;
      scheduleRender();
    };
    $("studioTextTone").onchange = function () {
      state.lightText = this.value === "light";
      scheduleRender();
    };

    $("studioDownload").onclick = function () {
      canvasBlob().then(function (blob) {
        if (!blob) return;
        downloadBlob(blob);
        setStudioStatus("PNG downloaded.", "ok");
      });
    };

    $("studioShare").onclick = function () {
      canvasBlob().then(function (blob) {
        if (!blob) return;
        var file = new File([blob], "aneesh-story.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          return navigator.share({ files: [file], title: "Ask Aneesh Anything" }).then(function () {
            setStudioStatus("Shared!", "ok");
          });
        }
        downloadBlob(blob);
        setStudioStatus("Share not supported here — downloaded PNG instead.", "ok");
      }).catch(function () {});
    };

    $("studioCopy").onclick = function () {
      canvasBlob().then(function (blob) {
        if (!blob || !navigator.clipboard || !window.ClipboardItem) {
          setStudioStatus("Copy image isn’t supported in this browser.", "err");
          return;
        }
        return navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]).then(function () {
          setStudioStatus("Image copied to clipboard.", "ok");
        });
      }).catch(function () {
        setStudioStatus("Could not copy image.", "err");
      });
    };
  }

  window.ReplyPhotoStudio = {
    open: function (msg, draftReply, footerText) {
      try {
        var prefs = JSON.parse(localStorage.getItem("aaa_prefs") || "{}");
        if (prefs.storyStyle && getStyle(prefs.storyStyle)) {
          state.styleId = prefs.storyStyle;
        }
      } catch (e) {}
      buildStyleButtons();
      bindControls();
      state.msg = msg;
      state.footerText = footerText || "";
      state.replyText = (draftReply || msg.reply || "").trim();
      state.showReply = true;
      $("studioShowReply").checked = true;
      setStudioStatus("", "");
      updateActiveStylePill();
      $("studioModal").hidden = false;
      scheduleRender();
    }
  };
})();
