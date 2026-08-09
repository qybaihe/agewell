/* ============================================================
   KakiSteps SG — shared UI behaviour (static hi-fi prototype)
   No backend. Everything is local, inert demo behaviour:
   language preference, read-aloud toggles, filter chips,
   char counters, phone normalization preview, bottom sheets.
   ============================================================ */
(function () {
  "use strict";

  var LANG_KEY = "ks-lang";

  /* ---------- Language preference (persisted choice) ---------- */
  function initLang() {
    var saved = null;
    try { saved = window.localStorage.getItem(LANG_KEY); } catch (e) {}
    var current = saved === "zh" ? "zh" : "en";
    document.querySelectorAll("[data-lang-toggle] button").forEach(function (btn) {
      var on = btn.getAttribute("data-lang") === current;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.addEventListener("click", function () {
        try { window.localStorage.setItem(LANG_KEY, btn.getAttribute("data-lang")); } catch (e) {}
        document.querySelectorAll("[data-lang-toggle] button").forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        var note = document.querySelector("[data-lang-note]");
        if (note) note.removeAttribute("hidden");
      });
    });
  }

  /* ---------- Read-aloud demo control ---------- */
  function initReadbar() {
    document.querySelectorAll("[data-readbar]").forEach(function (bar) {
      var btn = bar.querySelector("button");
      var label = bar.querySelector(".label");
      btn.addEventListener("click", function () {
        var playing = bar.classList.toggle("is-playing");
        btn.setAttribute("aria-pressed", playing ? "true" : "false");
        if (label) label.textContent = playing ? "Reading aloud — tap to pause" : "Listen to this explanation";
      });
    });
  }

  /* ---------- Filter chips (alerts list, visual filter) ---------- */
  function initChips() {
    document.querySelectorAll("[data-filter-group]").forEach(function (group) {
      var chips = group.querySelectorAll(".chip");
      chips.forEach(function (chip) {
        chip.addEventListener("click", function () {
          chips.forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
          chip.setAttribute("aria-pressed", "true");
          var f = chip.getAttribute("data-filter");
          var rows = document.querySelectorAll("[data-alert-row]");
          rows.forEach(function (row) {
            var show = f === "all" || row.getAttribute("data-risk") === f ||
              (f === "unhandled" && row.getAttribute("data-state") !== "resolved") ||
              (f === "handled" && row.getAttribute("data-state") === "resolved");
            row.style.display = show ? "" : "none";
          });
        });
      });
    });
  }

  /* ---------- Textarea counter + enable/disable ---------- */
  function initComposer() {
    var ta = document.querySelector("[data-composer]");
    if (!ta) return;
    var count = document.querySelector("[data-composer-count]");
    var submit = document.querySelector("[data-composer-submit]");
    var hint = document.querySelector("[data-composer-hint]");
    function update() {
      var n = ta.value.trim().length;
      if (count) count.textContent = n + " characters";
      var ok = n >= 20;
      if (submit) {
        if (ok) { submit.removeAttribute("disabled"); submit.removeAttribute("aria-disabled"); }
        else { submit.setAttribute("disabled", ""); submit.setAttribute("aria-disabled", "true"); }
      }
      if (hint) hint.hidden = ok;
    }
    ta.addEventListener("input", update);
    var clear = document.querySelector("[data-composer-clear]");
    if (clear) clear.addEventListener("click", function () { ta.value = ""; ta.focus(); update(); });
    update();
  }

  /* ---------- Phone normalization preview (add contact) ---------- */
  function initPhone() {
    var input = document.querySelector("[data-phone-input]");
    if (!input) return;
    var preview = document.querySelector("[data-phone-preview]");
    var err = document.querySelector("[data-phone-error]");
    input.addEventListener("input", function () {
      var raw = input.value;
      var clean = raw.replace(/[^\d+]/g, "");
      var ok = /^\+?\d{8,15}$/.test(clean) && clean.indexOf("+") === 0;
      if (preview) preview.textContent = clean ? "Will be saved as: " + (clean.charAt(0) === "+" ? clean : "(add country code)") : "";
      if (err) err.hidden = clean === "" || ok;
    });
  }

  /* ---------- Bottom sheet (confirm layers) ---------- */
  function initSheets() {
    document.querySelectorAll("[data-sheet-open]").forEach(function (trigger) {
      trigger.addEventListener("click", function (ev) {
        ev.preventDefault();
        var id = trigger.getAttribute("data-sheet-open");
        var sheet = document.getElementById(id);
        if (sheet) sheet.removeAttribute("hidden");
      });
    });
    document.querySelectorAll("[data-sheet-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var sheet = btn.closest(".sheet-backdrop");
        if (sheet) sheet.setAttribute("hidden", "");
      });
    });
  }

  /* ---------- QR countdown (static simulation) ---------- */
  function initQR() {
    var el = document.querySelector("[data-qr-countdown]");
    if (!el) return;
    var t = parseInt(el.getAttribute("data-qr-countdown"), 10) || 58;
    var timer = window.setInterval(function () {
      t -= 1;
      if (t <= 0) { window.clearInterval(timer); el.textContent = "QR expired — generate a new one"; return; }
      el.textContent = "This QR code stays valid for another 0:" + String(t).padStart(2, "0");
    }, 1000);
  }

  initLang();
  initReadbar();
  initChips();
  initComposer();
  initPhone();
  initSheets();
  initQR();
})();
