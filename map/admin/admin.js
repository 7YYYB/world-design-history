(function () {
  "use strict";

  var state = {
    tab: "pins",
    pins: [],
    comments: [],
    selectedPins: new Set(),
    selectedComments: new Set()
  };

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtTime(ts) {
    if (!ts) return "--";
    var d = new Date(ts);
    return (
      d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0") + " " +
      String(d.getHours()).padStart(2, "0") + ":" +
      String(d.getMinutes()).padStart(2, "0")
    );
  }

  function fmtBytes(bytes) {
    if (!bytes) return "0 KB";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $("adminToast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function statusLabel(st) {
    var map = {
      active: "展示中",
      text_only: "纯文字标记",
      expired_time: "定时到期",
      expired_no_likes: "12h 零赞消散",
      expired_votes: "踩比例消散",
      removed_admin: "管理员已删图"
    };
    return map[st] || st;
  }

  function updateSelectionUI() {
    var set = state.tab === "pins" ? state.selectedPins : state.selectedComments;
    var total = state.tab === "pins" ? state.pins.length : state.comments.length;
    $("selectedCount").textContent = "已选 " + set.size + " 项";
    $("selectAllCheck").checked = total > 0 && set.size === total;
    $("batchDeletePhotosBtn").disabled = state.selectedPins.size === 0;
    $("batchHardDeletePinsBtn").disabled = state.selectedPins.size === 0;
    $("batchDeleteCommentsBtn").disabled = state.selectedComments.size === 0;
  }

  function renderPins() {
    var grid = $("pinsGrid");
    if (!state.pins.length) {
      grid.innerHTML = '<div class="empty-state">当前条件下暂无照片图钉记录</div>';
      updateSelectionUI();
      return;
    }

    grid.innerHTML = state.pins
      .map(function (p) {
        var checked = state.selectedPins.has(p.id);
        var isActive = p.photoStatus === "active" && p.photoUrl;
        var isTextOnly = p.photoStatus === "text_only";
        var retLabel = isTextOnly ? "永久文字" : (p.retentionMode === "infinite" ? "无限期(社区评议)" : ("定时 " + p.retentionMode));
        var authorText = p.authorName ? ("@" + p.authorName) : ("游客 " + p.authorIpDisplay);
        return (
          '<article class="pin-card' + (checked ? " is-selected" : "") + '" data-pin-id="' + esc(p.id) + '">' +
            '<div class="pin-media">' +
              '<input class="pin-check" type="checkbox" data-check-pin="' + esc(p.id) + '"' + (checked ? " checked" : "") + " />" +
              '<span class="pin-status-tag ' + (isActive ? "is-active" : "is-expired") + '">' + esc(statusLabel(p.photoStatus)) + "</span>" +
              (isActive
                ? '<img src="' + esc(p.thumbUrl || p.photoUrl) + '" data-preview="' + esc(p.photoUrl) + '" data-cap="' + esc(p.id + " / " + authorText + " / " + p.authorIpRaw) + '" alt="" loading="lazy" />'
                : '<div class="pin-expired-box">' + (isTextOnly ? "纯文字坐标标记" : ("照片已不可见（仅保留坐标与 " + p.commentsCount + " 条评论）")) + "</div>") +
            "</div>" +
            '<div class="pin-body">' +
              '<div class="pin-head">' +
                '<span class="pin-author">' + esc(authorText) + "</span>" +
                '<span class="pin-time">' + esc(fmtTime(p.createdAt)) + "</span>" +
              "</div>" +
              (p.caption ? '<div class="pin-caption">' + esc(p.caption) + "</div>" : "") +
              '<div class="pin-meta">' +
                "ID: " + esc(p.id) + " / " + esc(p.placeLabel || "未命名地点") + "<br>" +
                "坐标: " + p.lat.toFixed(4) + ", " + p.lng.toFixed(4) + " / " + esc(retLabel) + "<br>" +
                "真实 IP: " + esc(p.authorIpRaw) + " (" + esc(p.authorIpDisplay) + ")" +
                (p.photoSize ? " / " + esc(fmtBytes(p.photoSize)) : "") +
              "</div>" +
              '<div class="pin-metrics">' +
                "<span>赞 " + p.likesCount + "</span>" +
                '<span class="' + (p.dislikesCount > 0 ? "m-bad" : "") + '">踩 ' + p.dislikesCount + "</span>" +
                "<span>藏 " + p.bookmarksCount + "</span>" +
                "<span>评 " + p.commentsCount + "</span>" +
              "</div>" +
            "</div>" +
            '<div class="pin-foot">' +
              '<a class="btn-ghost" href="../?pin=' + encodeURIComponent(p.id) + '" target="_blank">地图查看 ↗</a>' +
              (isActive ? '<button class="btn-warn" type="button" data-one-photo="' + esc(p.id) + '">仅删图</button>' : "") +
              '<button class="btn-danger" type="button" data-one-hard="' + esc(p.id) + '">删图钉</button>' +
            "</div>" +
          "</article>"
        );
      })
      .join("");

    grid.querySelectorAll("[data-check-pin]").forEach(function (cb) {
      cb.addEventListener("change", function () {
        var id = cb.getAttribute("data-check-pin");
        if (cb.checked) state.selectedPins.add(id);
        else state.selectedPins.delete(id);
        var card = cb.closest(".pin-card");
        if (card) card.classList.toggle("is-selected", cb.checked);
        updateSelectionUI();
      });
    });

    grid.querySelectorAll("[data-preview]").forEach(function (img) {
      img.addEventListener("click", function () {
        $("previewImg").src = img.getAttribute("data-preview");
        $("previewCaption").textContent = img.getAttribute("data-cap") || "";
        $("previewModal").hidden = false;
      });
    });

    grid.querySelectorAll("[data-one-photo]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        runBatch("delete_photos_keep_comments", [btn.getAttribute("data-one-photo")], "确定仅隐藏并清除该照片文件？（保留所有评论）");
      });
    });

    grid.querySelectorAll("[data-one-hard]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        runBatch("delete_pins_hard", [btn.getAttribute("data-one-hard")], "确定彻底删除该图钉及其全部评论与照片？");
      });
    });

    updateSelectionUI();
  }

  function renderComments() {
    var list = $("commentsList");
    if (!state.comments.length) {
      list.innerHTML = '<div class="empty-state">当前条件下暂无留言记录</div>';
      updateSelectionUI();
      return;
    }

    list.innerHTML = state.comments
      .map(function (c) {
        var checked = state.selectedComments.has(c.id);
        var who = c.authorName ? ("@" + c.authorName + " (" + c.ipDisplay + ")") : ("游客 " + c.ipDisplay);
        return (
          '<div class="cmt-row' + (checked ? " is-selected" : "") + '">' +
            '<input type="checkbox" data-check-cmt="' + esc(c.id) + '"' + (checked ? " checked" : "") + " />" +
            '<div>' +
              '<div class="cmt-meta">' +
                "<span>" + esc(who) + "</span>" +
                "<span>真实 IP: " + esc(c.ipRaw) + "</span>" +
                "<span>图钉: " + esc(c.pinId) + " " + esc(c.placeLabel || "") + "</span>" +
                "<span>" + esc(fmtTime(c.createdAt)) + "</span>" +
              "</div>" +
              '<div class="cmt-text">' + esc(c.body) + "</div>" +
            "</div>" +
            '<div class="cmt-actions">' +
              '<a class="btn-ghost" href="../?pin=' + encodeURIComponent(c.pinId) + '" target="_blank">定位 ↗</a>' +
              '<button class="btn-danger" type="button" data-del-cmt="' + esc(c.id) + '">删除</button>' +
            "</div>" +
          "</div>"
        );
      })
      .join("");

    list.querySelectorAll("[data-check-cmt]").forEach(function (cb) {
      cb.addEventListener("change", function () {
        var id = cb.getAttribute("data-check-cmt");
        if (cb.checked) state.selectedComments.add(id);
        else state.selectedComments.delete(id);
        var row = cb.closest(".cmt-row");
        if (row) row.classList.toggle("is-selected", cb.checked);
        updateSelectionUI();
      });
    });

    list.querySelectorAll("[data-del-cmt]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        runBatch("delete_comments", [btn.getAttribute("data-del-cmt")], "确定删除该条留言？");
      });
    });

    updateSelectionUI();
  }

  function loadOverview() {
    var q = encodeURIComponent($("adminSearchInput").value.trim());
    var status = encodeURIComponent($("statusFilter").value);
    var sort = encodeURIComponent($("sortSelect").value);

    return fetch("/api/admin/overview?q=" + q + "&status=" + status + "&sort=" + sort, { credentials: "same-origin" })
      .then(function (r) {
        if (r.status === 401) {
          $("authGate").hidden = false;
          $("adminConsole").hidden = true;
          throw new Error("unauth");
        }
        return r.json();
      })
      .then(function (data) {
        $("authGate").hidden = true;
        $("adminConsole").hidden = false;
        var s = data.stats || {};
        $("statPins").textContent = String(s.totalPins || 0);
        $("statActive").textContent = String(s.activePhotos || 0);
        $("statExpired").textContent = String(s.expiredPhotos || 0);
        $("statComments").textContent = String(s.totalComments || 0);
        $("statUsers").textContent = String(s.totalUsers || 0);
        $("statStorage").textContent = fmtBytes(s.totalBytes || 0);

        state.pins = data.pins || [];
        state.comments = data.comments || [];
        state.selectedPins.clear();
        state.selectedComments.clear();

        $("tabPinsCount").textContent = String(state.pins.length);
        $("tabCommentsCount").textContent = String(state.comments.length);

        renderPins();
        renderComments();
      })
      .catch(function (err) {
        if (err && err.message !== "unauth") {
          showToast("加载后台数据失败");
        }
      });
  }

  function runBatch(action, ids, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    fetch("/api/admin/batch", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: action, ids: ids })
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) {
          showToast(res.error || "操作失败");
          return;
        }
        showToast(action === "purge_expired_r2" ? ("已清理 " + (res.purged || 0) + " 张过期照片") : ("已处理 " + (res.affected || 0) + " 项"));
        loadOverview();
      })
      .catch(function () { showToast("请求失败"); });
  }

  function bindEvents() {
    $("opLoginForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var code = $("opCodeInput").value.trim();
      $("opLoginError").hidden = true;
      fetch("/api/admin/op", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code })
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (!res.ok) {
            $("opLoginError").textContent = res.d.error || "口令错误";
            $("opLoginError").hidden = false;
            return;
          }
          $("opCodeInput").value = "";
          loadOverview();
        });
    });

    $("adminLogoutBtn").addEventListener("click", function () {
      fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" }).then(function () {
        $("adminConsole").hidden = true;
        $("authGate").hidden = false;
      });
    });

    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.tab = btn.getAttribute("data-tab");
        document.querySelectorAll(".tab-btn").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        $("pinsGrid").hidden = state.tab !== "pins";
        $("commentsList").hidden = state.tab !== "comments";
        $("pinBatchActions").hidden = state.tab !== "pins";
        $("commentBatchActions").hidden = state.tab !== "comments";
        $("statusFilter").hidden = state.tab !== "pins";
        $("sortSelect").hidden = state.tab !== "pins";
        updateSelectionUI();
      });
    });

    var searchTimer = null;
    $("adminSearchInput").addEventListener("input", function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadOverview, 260);
    });
    $("statusFilter").addEventListener("change", loadOverview);
    $("sortSelect").addEventListener("change", loadOverview);
    $("refreshBtn").addEventListener("click", loadOverview);

    $("selectAllCheck").addEventListener("change", function () {
      var on = $("selectAllCheck").checked;
      if (state.tab === "pins") {
        state.selectedPins.clear();
        if (on) state.pins.forEach(function (p) { state.selectedPins.add(p.id); });
        renderPins();
      } else {
        state.selectedComments.clear();
        if (on) state.comments.forEach(function (c) { state.selectedComments.add(c.id); });
        renderComments();
      }
    });

    $("batchDeletePhotosBtn").addEventListener("click", function () {
      var ids = Array.from(state.selectedPins);
      runBatch("delete_photos_keep_comments", ids, "确定批量隐藏并清理这 " + ids.length + " 张照片？（评论会继续保留）");
    });
    $("batchHardDeletePinsBtn").addEventListener("click", function () {
      var ids = Array.from(state.selectedPins);
      runBatch("delete_pins_hard", ids, "确定彻底删除这 " + ids.length + " 个图钉及所有关联评论？此操作不可恢复。");
    });
    $("batchDeleteCommentsBtn").addEventListener("click", function () {
      var ids = Array.from(state.selectedComments);
      runBatch("delete_comments", ids, "确定批量删除这 " + ids.length + " 条留言？");
    });
    $("purgeExpiredBtn").addEventListener("click", function () {
      runBatch("purge_expired_r2", [], "立即扫描并清理所有到期/未通过留存评议的 R2 图片文件？");
    });

    $("previewBackdrop").addEventListener("click", function () { $("previewModal").hidden = true; });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") $("previewModal").hidden = true;
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindEvents();
    loadOverview();
  });
})();
