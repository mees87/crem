/* CREM — mobile menu and site search (works offline, no libraries) */
(function () {
  "use strict";

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      nav.classList.toggle("is-open", open);
    };
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setOpen(false); toggle.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (nav.classList.contains("is-open") && !nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
    });
    window.matchMedia("(min-width: 961px)").addEventListener("change", function (mq) { if (mq.matches) setOpen(false); });
  }

  /* ---------- Search page ---------- */
  var form = document.getElementById("search-form");
  var input = document.getElementById("search-input");
  var list = document.getElementById("search-results");
  var status = document.getElementById("search-status");
  if (!form || !input || !list || !window.CREM_SEARCH) return;

  var root = document.body.getAttribute("data-root") || "";
  var t = JSON.parse(document.getElementById("search-strings").textContent);
  var index = window.CREM_SEARCH.map(function (e) {
    return { e: e, title: fold(e.t), text: fold(e.x) };
  });

  function fold(s) {
    return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  function esc(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function highlight(text, terms) {
    var out = esc(text);
    terms.forEach(function (term) {
      if (term.length < 2) return;
      var re = new RegExp("(" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
      out = out.replace(re, "<mark>$1</mark>");
    });
    return out;
  }
  function snippet(e, terms) {
    var text = e.x, low = fold(text), pos = -1;
    for (var i = 0; i < terms.length && pos < 0; i++) pos = low.indexOf(terms[i]);
    if (pos < 0) return text.slice(0, 200) + (text.length > 200 ? "…" : "");
    var start = Math.max(0, pos - 80);
    return (start > 0 ? "…" : "") + text.slice(start, start + 220) + (start + 220 < text.length ? "…" : "");
  }

  function run(q) {
    var terms = fold(q).split(/\s+/).filter(Boolean);
    list.innerHTML = "";
    if (!terms.length) { status.textContent = t.prompt; return; }
    var hits = [];
    index.forEach(function (item) {
      var score = 0;
      for (var i = 0; i < terms.length; i++) {
        var inTitle = item.title.indexOf(terms[i]) >= 0;
        var inText = item.text.indexOf(terms[i]) >= 0;
        if (!inTitle && !inText) return;
        score += inTitle ? 10 : 1;
      }
      hits.push({ item: item, score: score });
    });
    hits.sort(function (a, b) { return b.score - a.score || (b.item.e.s || 0) - (a.item.e.s || 0); });
    status.textContent = hits.length === 0 ? t.none : hits.length === 1 ? t.one : t.many.replace("{n}", hits.length);
    var raw = q.trim().split(/\s+/);
    list.innerHTML = hits.slice(0, 60).map(function (h) {
      var e = h.item.e;
      return '<li class="result"><span class="result-kind">' + esc(e.k) + (e.d ? " · " + esc(e.d) : "") + "</span>" +
        '<h2><a href="' + esc(root + e.u) + '">' + highlight(e.t, raw) + "</a></h2>" +
        "<p>" + highlight(snippet(e, terms), raw) + "</p></li>";
    }).join("");
  }

  var timer;
  input.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      run(input.value);
      var url = new URL(window.location.href);
      if (input.value.trim()) url.searchParams.set("q", input.value.trim()); else url.searchParams.delete("q");
      try { history.replaceState(null, "", url); } catch (err) { /* file:// may refuse */ }
    }, 150);
  });
  form.addEventListener("submit", function (e) { e.preventDefault(); run(input.value); });

  var initial = new URLSearchParams(window.location.search).get("q") || "";
  input.value = initial;
  run(initial);
})();
