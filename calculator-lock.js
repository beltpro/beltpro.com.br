/*
 * BELTPRO calculator lock
 * The page text stays readable (and indexable by Google); the calculator
 * inputs and buttons only work after a valid partner access code.
 * Uses the same code, token and API as the homepage and the app.
 */
/* ===== ON / OFF SWITCH =====
 * true  = the calculators NOT listed below are locked (access code required)
 * false = all calculators open to everyone
 */
var BELTPRO_LOCK_ENABLED = true;

/* ===== OPEN CALCULATORS =====
 * Calculators in this list are free for everyone, even when the switch is true.
 * To open or lock a calculator, add or remove its file name here.
 * Every name needs quotes and a comma at the end of the line.
 */
var BELTPRO_OPEN_CALCULATORS = [
  "belt-turn-ratio-calculator.html",
  "belt-weight-calculator.html",
  "curve-conveyor-radius-angle-calculator.html",
  "flat-wire-belt-specification-converter.html",
  "minimum-terminal-drum-diameter-calculator.html",
  "minimum-turn-ratio-per-belt-type.html",
  "shaft-keyway-size-calculator.html",
  "spiral-belt-length-estimator.html",
  "spiral-belt-minimum-terminal-diameter-calculator.html",
  "system-turn-ratio-calculator.html",
  "washburn-wire-gauge-converter.html",
];

(function () {
  "use strict";
  if (!BELTPRO_LOCK_ENABLED) return;

  function pageName(path) {
    var name = String(path || "").split("?")[0].split("#")[0].split("/").pop().toLowerCase();
    return name.replace(/\.html?$/, "");
  }
  var thisPage = pageName(window.location.pathname);
  var isOpenPage = (window.BELTPRO_OPEN_CALCULATORS || []).some(function (n) {
    return pageName(n) === thisPage;
  });

  var API = "https://spiral-tension-api.onrender.com";
  var TOKEN_KEY = "beltpro_client_access_token";
  var VERIFIED_KEY = "beltpro_client_access_verified";
  var VERIFIED_FOR_MS = 60 * 60 * 1000; // re-check the token with the server once per hour

  var TEXT = {
    bar: {
      en: "BELTPRO online calculator. Enter your partner access code to calculate.",
      es: "Calculadora online de BELTPRO. Ingrese su código de acceso de socio para calcular.",
      pt: "Calculadora online BELTPRO. Digite seu código de acesso de parceiro para calcular.",
      it: "Calcolatore online BELTPRO. Inserisci il tuo codice di accesso partner per calcolare."
    },
    invite: {
      en: "Free BELTPRO online calculator. More advanced spiral and oven calculators are available to BELTPRO partners.",
      es: "Calculadora online gratuita de BELTPRO. Hay calculadoras más avanzadas de espirales y hornos disponibles para socios de BELTPRO.",
      pt: "Calculadora online gratuita BELTPRO. Calculadoras mais avançadas de espirais e fornos estão disponíveis para parceiros BELTPRO.",
      it: "Calcolatore online gratuito BELTPRO. Calcolatori più avanzati per spirali e forni sono disponibili per i partner BELTPRO."
    },
    enter: { en: "Enter code", es: "Ingresar código", pt: "Inserir código", it: "Inserisci codice" },
    request: { en: "Request access", es: "Solicitar acceso", pt: "Solicitar acesso", it: "Richiedi accesso" },
    title: { en: "Partner Access", es: "Acceso de Socios", pt: "Acesso de Parceiros", it: "Accesso Partner" },
    disclaimer: {
      en: "BELTPRO calculators provide preliminary engineering estimates for reference only. BELTPRO makes no warranty regarding their accuracy or suitability for a specific application. The user is responsible for verifying all values before using them for design, procurement, operation, maintenance or safety-related decisions.",
      es: "Las calculadoras de BELTPRO ofrecen estimaciones preliminares solo como referencia. BELTPRO no ofrece garantía sobre su precisión o idoneidad para una aplicación específica. El usuario es responsable de verificar todos los valores antes de utilizarlos para diseño, compras, operación, mantenimiento o decisiones de seguridad.",
      pt: "As calculadoras BELTPRO fornecem estimativas preliminares de engenharia apenas para referência. A BELTPRO não oferece garantia quanto à precisão ou adequação para uma aplicação específica. O usuário é responsável por verificar todos os valores antes de utilizá-los em projeto, aquisição, operação, manutenção ou decisões relacionadas à segurança.",
      it: "I calcolatori BELTPRO forniscono stime ingegneristiche preliminari solo come riferimento. BELTPRO non fornisce alcuna garanzia sulla loro accuratezza o idoneità per una specifica applicazione. L'utente è responsabile della verifica di tutti i valori prima di utilizzarli per progettazione, acquisti, funzionamento, manutenzione o sicurezza."
    },
    label: { en: "Access Code", es: "Código de Acceso", pt: "Código de Acesso", it: "Codice di Accesso" },
    cancel: { en: "Cancel", es: "Cancelar", pt: "Cancelar", it: "Annulla" },
    unlock: { en: "I Understand – Unlock", es: "Entiendo – Desbloquear", pt: "Eu Entendo – Desbloquear", it: "Ho Capito – Sblocca" },
    checking: { en: "Checking access...", es: "Verificando acceso...", pt: "Verificando acesso...", it: "Verifica accesso..." },
    invalid: { en: "Invalid access code.", es: "Código de acceso no válido.", pt: "Código de acesso inválido.", it: "Codice di accesso non valido." },
    unavailable: {
      en: "Unable to validate access right now. Please try again in a few seconds.",
      es: "No se puede validar el acceso en este momento. Inténtelo de nuevo en unos segundos.",
      pt: "Não foi possível validar o acesso agora. Tente novamente em alguns segundos.",
      it: "Impossibile convalidare l’accesso in questo momento. Riprova tra qualche secondo."
    }
  };

  function lang() {
    var l = (document.documentElement.getAttribute("lang") || "").slice(0, 2).toLowerCase();
    if (!TEXT.title[l]) {
      try { l = localStorage.getItem("beltpro_lang") || "en"; } catch (e) { l = "en"; }
    }
    return TEXT.title[l] ? l : "en";
  }
  function t(key) { return TEXT[key][lang()] || TEXT[key].en; }

  function store(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (e) {}
  }
  function read(key) {
    try { return localStorage.getItem(key) || ""; } catch (e) { return ""; }
  }

  /* ---------- quick local check (avoids waiting for the server on every page) ---------- */
  function recentlyVerified() {
    var token = read(TOKEN_KEY);
    if (!token) return false;
    try {
      var v = JSON.parse(read(VERIFIED_KEY) || "{}");
      return v.token === token && Date.now() - v.at < VERIFIED_FOR_MS;
    } catch (e) { return false; }
  }
  function markVerified(token) {
    store(VERIFIED_KEY, JSON.stringify({ token: token, at: Date.now() }));
  }

  if (recentlyVerified()) return; // valid partner: leave the page untouched

  /* ---------- open calculators: no lock, only a small invitation ---------- */
  if (isOpenPage) {
    var showInvite = function () {
      var st = document.createElement("style");
      st.textContent =
        "#bp-invite{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 14px;padding:10px 16px;" +
        "background:#e0f2fe;color:#082f49;font:600 14px/1.4 Arial,Helvetica,sans-serif;text-align:center;border-bottom:1px solid #7dd3fc}" +
        "#bp-invite a{color:#0369a1;font-weight:800;text-decoration:underline;white-space:nowrap}";
      document.head.appendChild(st);
      var box = document.createElement("div");
      box.id = "bp-invite";
      box.innerHTML = '<span data-bp="invite"></span><a href="/index.html#contact" data-bp="request"></a>';
      document.body.insertBefore(box, document.body.firstChild);
      var tr = function () {
        box.querySelectorAll("[data-bp]").forEach(function (el) { el.textContent = t(el.getAttribute("data-bp")); });
      };
      tr();
      new MutationObserver(tr).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showInvite);
    else showInvite();
    return;
  }

  /* ---------- styles ---------- */
  var css =
    ".bp-locked{opacity:.55;cursor:not-allowed!important}" +
    "#bp-lock-bar{position:sticky;top:0;z-index:9998;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 14px;" +
    "padding:12px 16px;background:#082f49;color:#e0f2fe;font:600 15px/1.4 Arial,Helvetica,sans-serif;text-align:center;border-bottom:3px solid #38bdf8}" +
    "#bp-lock-bar button,#bp-lock-bar a{font:800 14px Arial,Helvetica,sans-serif;border-radius:8px;padding:8px 14px;cursor:pointer;text-decoration:none}" +
    "#bp-lock-bar button{background:#38bdf8;color:#02131f;border:0}" +
    "#bp-lock-bar a{color:#e0f2fe;border:1px solid #7dd3fc}" +
    "#bp-lock-modal{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(2,6,23,.62)}" +
    "#bp-lock-modal.show{display:flex}" +
    "#bp-lock-modal .bp-box{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:#fff;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.35);font:15px/1.5 Arial,Helvetica,sans-serif;color:#1f2937}" +
    "#bp-lock-modal h2{margin:0;padding:18px 22px;font-size:21px;color:#082f49;border-bottom:3px solid #38bdf8}" +
    "#bp-lock-modal .bp-body{padding:18px 22px}" +
    "#bp-lock-modal .bp-disc{margin:0 0 16px;padding:12px 14px;background:#f1f5f9;border-left:4px solid #38bdf8;border-radius:6px;font-size:14px;color:#334155}" +
    "#bp-lock-modal label{display:block;margin-bottom:8px;font-weight:800;color:#082f49}" +
    "#bp-lock-modal input{width:100%;box-sizing:border-box;min-height:48px;padding:11px 13px;border:1px solid #cbd5e1;border-radius:9px;font:inherit;opacity:1;cursor:text}" +
    "#bp-lock-modal .bp-err{display:none;margin:12px 0 0;color:#b91c1c;font-weight:700}" +
    "#bp-lock-modal .bp-actions{display:flex;justify-content:flex-end;gap:10px;padding:0 22px 20px}" +
    "#bp-lock-modal .bp-actions button{font:800 15px Arial,Helvetica,sans-serif;padding:11px 18px;border-radius:9px;cursor:pointer;opacity:1}" +
    "#bp-lock-modal .bp-cancel{background:#fff;color:#334155;border:1px solid #cbd5e1}" +
    "#bp-lock-modal .bp-ok{background:#0284c7;color:#fff;border:0}";

  var style = document.createElement("style");
  style.id = "bp-lock-style";
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);

  var locked = true;
  var bar, modal, codeInput, errBox, okBtn;

  /* ---------- which controls stay usable (language switch, the lock itself) ---------- */
  function isExempt(el) {
    if (!el || !el.closest) return true;
    if (el.closest("#bp-lock-bar,#bp-lock-modal")) return true;
    var lc = el.closest("button,select,input,a");
    if (!lc) return true;
    if (lc.tagName === "A") return true;
    var onclick = lc.getAttribute("onclick") || "";
    var onchange = lc.getAttribute("onchange") || "";
    if (/setLanguage|Lang/i.test(onclick + onchange)) return true;
    if (lc.hasAttribute("data-lang") || lc.hasAttribute("data-lang-button") || lc.hasAttribute("data-language")) return true;
    if (/^lang/i.test(lc.id || "")) return true;
    if (lc.closest(".language-bar,.lang-bar,.language-switcher,.language-selector,.languages,.lang-switch")) return true;
    return false;
  }
  function isControl(el) {
    return !!(el && el.closest && el.closest("button,input,select,textarea,label,[contenteditable]"));
  }

  function markControls() {
    document.querySelectorAll("button,input,select,textarea").forEach(function (el) {
      if (locked && !isExempt(el)) {
        el.classList.add("bp-locked");
        el.setAttribute("aria-disabled", "true");
      }
    });
  }

  function block(event) {
    if (!locked) return;
    var el = event.target;
    if (event.type === "submit") {
      if (el.closest && el.closest("#bp-lock-modal")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      openModal();
      return;
    }
    if (!isControl(el) || isExempt(el)) return;
    var lbl = el.closest("label");
    if (lbl && lbl.control && isExempt(lbl.control)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === "focusin" && el.blur) el.blur();
    if (event.type === "click" || event.type === "focusin") openModal();
  }

  ["pointerdown", "mousedown", "touchstart", "click", "focusin", "keydown", "input", "change", "submit"].forEach(function (type) {
    window.addEventListener(type, block, { capture: true, passive: false });
  });

  /* ---------- bar + modal ---------- */
  function build() {
    bar = document.createElement("div");
    bar.id = "bp-lock-bar";
    bar.innerHTML =
      '<span>🔒 <span data-bp="bar"></span></span>' +
      '<button type="button" data-bp="enter"></button>' +
      '<a href="/index.html#contact" data-bp="request"></a>';
    document.body.insertBefore(bar, document.body.firstChild);
    bar.querySelector("button").addEventListener("click", function () { openModal(); });

    modal = document.createElement("div");
    modal.id = "bp-lock-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML =
      '<div class="bp-box">' +
      '<h2 data-bp="title"></h2>' +
      '<div class="bp-body">' +
      '<p class="bp-disc" data-bp="disclaimer"></p>' +
      '<label for="bp-lock-code" data-bp="label"></label>' +
      '<input id="bp-lock-code" type="password" autocomplete="off" spellcheck="false" placeholder="••••••••••">' +
      '<p class="bp-err"></p>' +
      '</div>' +
      '<div class="bp-actions">' +
      '<button type="button" class="bp-cancel" data-bp="cancel"></button>' +
      '<button type="button" class="bp-ok" data-bp="unlock"></button>' +
      '</div></div>';
    document.body.appendChild(modal);

    codeInput = modal.querySelector("input");
    errBox = modal.querySelector(".bp-err");
    okBtn = modal.querySelector(".bp-ok");
    modal.querySelector(".bp-cancel").addEventListener("click", closeModal);
    okBtn.addEventListener("click", validate);
    codeInput.addEventListener("keydown", function (e) { if (e.key === "Enter") validate(); });
    modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modal.classList.contains("show")) closeModal();
    });

    translate();
    markControls();

    // follow the page's language switch
    new MutationObserver(translate).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    // controls created later by the calculator scripts
    new MutationObserver(function () { if (locked) markControls(); })
      .observe(document.body, { childList: true, subtree: true });
  }

  function translate() {
    if (!bar) return;
    [bar, modal].forEach(function (root) {
      root.querySelectorAll("[data-bp]").forEach(function (el) {
        el.textContent = t(el.getAttribute("data-bp"));
      });
    });
  }

  function openModal(message) {
    if (!modal) return;
    errBox.style.display = message ? "block" : "none";
    errBox.textContent = message ? t(message) : "";
    modal.classList.add("show");
    window.setTimeout(function () { codeInput.focus(); }, 50);
  }
  function closeModal() {
    modal.classList.remove("show");
    codeInput.value = "";
  }

  function unlock() {
    locked = false;
    if (bar) bar.remove();
    if (modal) modal.remove();
    document.querySelectorAll(".bp-locked").forEach(function (el) {
      el.classList.remove("bp-locked");
      el.removeAttribute("aria-disabled");
    });
  }

  /* ---------- server calls (same endpoints as the homepage) ---------- */
  function post(path, body, timeoutMs, attempts) {
    var tries = 0;
    function once() {
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = ctrl ? window.setTimeout(function () { ctrl.abort(); }, timeoutMs) : null;
      return fetch(API + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) { window.clearTimeout(timer); return r; }, function (err) {
        window.clearTimeout(timer);
        tries++;
        if (tries < attempts) return new Promise(function (res) { window.setTimeout(res, 600); }).then(once);
        throw err;
      });
    }
    return once();
  }

  function checkSavedToken() {
    var token = read(TOKEN_KEY);
    if (!token) return;
    // the server may take up to a minute to wake up, so allow generous time
    post("/client-access/check", { token: token }, 25000, 3).then(function (r) {
      if (r.ok) { markVerified(token); unlock(); }
      else if (r.status === 401) { store(TOKEN_KEY, null); store(VERIFIED_KEY, null); }
    }, function () { /* server unreachable: stay locked, the user can enter the code */ });
  }

  var validating = false;
  function validate() {
    if (validating) return;
    var code = codeInput.value;
    if (!code) { openModal("invalid"); return; }
    validating = true;
    okBtn.disabled = true;
    okBtn.textContent = t("checking");
    errBox.style.display = "none";

    post("/client-access/validate", { code: code }, 25000, 2).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok || !data.ok || !data.token) {
          openModal(r.status === 401 ? "invalid" : "unavailable");
          return;
        }
        store(TOKEN_KEY, data.token);
        markVerified(data.token);
        unlock();
      });
    }, function () {
      openModal("unavailable");
    }).then(function () {
      validating = false;
      if (okBtn) { okBtn.disabled = false; okBtn.textContent = t("unlock"); }
    });
  }

  function start() {
    if (!locked) return;
    build();
    checkSavedToken();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
