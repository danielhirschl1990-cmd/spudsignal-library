/* Library (home) v2 prototype: audience filter (as live audience/library.js) + search + hide entries whose deadline has passed.
   Without JS: every entry is shown, search and toggle stay hidden (live behaviour). */
(function () {
  if (!window.SpudAudience) return;
  var cards = [].slice.call(document.querySelectorAll(".libcard"));
  var buttons = [].slice.call(document.querySelectorAll("#audience-bar .audchip[data-v]"));
  var all = document.getElementById("aud-all");
  var q = document.getElementById("ss-q"), tog = document.getElementById("ss-past");
  var tools = document.getElementById("ss-tools"); if (tools) tools.hidden = false;
  var selected = {}, selC = {}, now = Date.now();
  /* country chips: plain jump links without JS, a filter that combines with the audience filter with JS */
  var chips = [].slice.call(document.querySelectorAll(".ss-chips a.ss-chip[href^='#lib-']"));
  var chipNav = chips.length ? chips[0].parentNode : null, allC = null, cnote = null;
  chips.forEach(function (a) { a._cid = a.getAttribute("href").slice(1); a.setAttribute("role", "button"); a.setAttribute("aria-pressed", "false"); });
  if (chipNav) {
    allC = document.createElement("a"); allC.className = "ss-chip ss-chip-all"; allC.href = "#liblist"; allC.textContent = "All";
    allC.setAttribute("role", "button"); allC.setAttribute("aria-pressed", "true"); chipNav.insertBefore(allC, chips[0]);
    cnote = document.createElement("p"); cnote.className = "audcount ss-cnote"; cnote.setAttribute("role", "status"); cnote.hidden = true;
    chipNav.parentNode.insertBefore(cnote, chipNav.nextSibling);
  }
  (function () { var cur = ""; [].forEach.call(document.querySelectorAll('h2[id^="lib-"], .libcard'), function (n) { if (n.tagName === "H2") cur = n.id; else n._cid = cur; }); })();
  cards.forEach(function (c) {
    var d = c.getAttribute("data-deadline");
    var past = c.getAttribute("data-past-build") === "1" || !!(d && Date.parse(d) < now);
    c.classList.toggle("is-past", past);
    var t = c.querySelector(".ss-past"); if (t) t.hidden = !past;
    c._past = past; c._txt = c.textContent.toLowerCase();
  });
  var nPast = cards.filter(function (c) { return c._past; }).length;
  var hc = document.getElementById("ss-hcount");
  function header() {
    if (!hc) return;
    var current = cards.length - nPast, showPast = tog && tog.checked;
    hc.textContent = "";
    if (!nPast) { hc.textContent = cards.length + " entries"; return; }
    hc.appendChild(document.createTextNode(showPast ? cards.length + " entries (" + nPast + " expired shown · " : current + " current entries (" + nPast + " expired hidden · "));
    var b = document.createElement("button"); b.type = "button"; b.className = "ss-hbtn";
    b.textContent = showPast ? "hide" : "show"; b.setAttribute("aria-controls", "liblist");
    b.setAttribute("aria-label", (showPast ? "Hide " : "Show ") + nPast + " expired entries");
    b.addEventListener("click", function () { tog.checked = !tog.checked; refresh(); var nb = hc.querySelector("button"); if (nb) nb.focus(); });
    hc.appendChild(b); hc.appendChild(document.createTextNode(")"));
  }
  var np = document.getElementById("ss-npast"); if (np) np.textContent = nPast;
  function labelsOf(card) { return (card.getAttribute("data-audience") || "").split("|").filter(Boolean); }
  function refresh() {
    var keys = Object.keys(selected), term = q ? q.value.trim().toLowerCase() : "", showPast = tog && tog.checked;
    var ckeys = Object.keys(selC), perC = {};
    cards.forEach(function (card) {
      var ok = window.SpudAudience.audienceMatch(labelsOf(card), keys);
      if (ok && term) ok = card._txt.indexOf(term) >= 0;
      if (ok && card._past && !showPast) ok = false;
      if (ok) perC[card._cid] = (perC[card._cid] || 0) + 1;
      if (ok && ckeys.length && !selC[card._cid]) ok = false;
      card.hidden = !ok;
    });
    chips.forEach(function (a) {
      var on = !!selC[a._cid], none = !perC[a._cid];
      a.setAttribute("aria-pressed", on ? "true" : "false");
      a.classList.toggle("is-empty", none && !on);
      if (none && !on) a.setAttribute("aria-disabled", "true"); else a.removeAttribute("aria-disabled");
    });
    if (allC) allC.setAttribute("aria-pressed", ckeys.length ? "false" : "true");
    [].forEach.call(document.querySelectorAll('h2[id^="lib-"]'), function (heading) {
      var node = heading.nextElementSibling, any = false;
      while (node && !(node.tagName === "H2" && node.id && node.id.indexOf("lib-") === 0)) {
        if (node.classList && node.classList.contains("libcard") && !node.hidden) any = true;
        node = node.nextElementSibling;
      }
      heading.hidden = !any;
    });
    if (all) all.setAttribute("aria-pressed", keys.length ? "false" : "true");
    buttons.forEach(function (b) { b.setAttribute("aria-pressed", selected[b.dataset.v] ? "true" : "false"); });
    var shown = cards.filter(function (c) { return !c.hidden; }).length;
    var count = document.getElementById("aud-count");
    var cnames = chips.filter(function (a) { return selC[a._cid]; }).map(function (a) { return a.textContent; });
    if (count) count.textContent = shown + " of " + cards.length + " entries shown" + (keys.length ? " · audience: any of " + keys.join(", ") : " · All audiences") + (cnames.length ? " · " + cnames.join(", ") : "");
    if (cnote) {
      cnote.hidden = !cnames.length; cnote.textContent = "";
      if (cnames.length) {
        cnote.appendChild(document.createTextNode(shown + (shown === 1 ? " entry" : " entries") + " in " + cnames.join(", ") + (keys.length ? " for " + keys.join(", ") : "") + ". "));
        var j = document.createElement("a"); j.href = "#liblist"; j.textContent = "Jump to the list"; cnote.appendChild(j);
      }
    }
    var empty = document.getElementById("aud-empty"); if (empty) empty.hidden = shown > 0;
    header();
  }
  buttons.forEach(function (b) { b.addEventListener("click", function () { var v = b.dataset.v; if (selected[v]) delete selected[v]; else selected[v] = 1; refresh(); }); });
  if (all) all.addEventListener("click", function () { selected = {}; refresh(); });
  chips.forEach(function (a) { a.addEventListener("click", function (e) {
    e.preventDefault();
    if (selC[a._cid]) delete selC[a._cid]; else if (a.getAttribute("aria-disabled") !== "true") selC[a._cid] = 1;
    refresh();
  }); });
  if (allC) allC.addEventListener("click", function (e) { e.preventDefault(); selC = {}; refresh(); });
  if (q) q.addEventListener("input", refresh);
  if (tog) tog.addEventListener("change", refresh);
  refresh();
})();
