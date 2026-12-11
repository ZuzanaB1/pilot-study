/* =====================================================================
   Hlavní studie – pilotní (zkušební) verze dotazníku
   jsPsych 8 + DataPipe, GitHub Pages
   ===================================================================== */

// ---- Nastavení před spuštěním ---------------------------------------
// 1) ID nového experimentu z DataPipe (12 znaků). Dokud tu je "DOPLNIT",
//    dotazník se v ostrém režimu nespustí (testovací režim ?test=1 funguje).
const DATAPIPE_EXPERIMENT_ID = "EidsgcK2eGGL";
// 2) Verze dotazníku – zapisuje se do každého řádku dat. Při každé změně
//    znění, stimulů nebo logiky ji změňte (a stejně ve validátoru).
const STUDY_VERSION = "pilot-2026-12-10-v1";
const RESEARCHER_EMAIL = "46029318@fsv.cuni.cz";

// DataPipe podmínka 0–5 → stimul. V DataPipe musí být nastaveno přesně 6 podmínek.
const STIMULI = ["A_O", "A_C", "A_N", "B_O", "B_C", "B_N"];
const TOPIC_NAMES = { A: "zdravotnictvi", B: "byrokracie" };
const STIMULUS_EXT = "png";

// ---- Testovací režim --------------------------------------------------
// ?test=1            → nic se neukládá, stimul náhodný
// ?test=1&stim=B_N   → konkrétní stimul
const params = new URLSearchParams(window.location.search);
const TEST_MODE = params.get("test") === "1";
const forcedStim = TEST_MODE && STIMULI.includes((params.get("stim") || "").toUpperCase())
  ? params.get("stim").toUpperCase()
  : null;
if (TEST_MODE) document.documentElement.classList.add("test-mode");

const CONFIGURED = /^[A-Za-z0-9]{12}$/.test(DATAPIPE_EXPERIMENT_ID);

// ---- Pomocné funkce ---------------------------------------------------
function makeParticipantId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Tvary podle pohlaví respondenta: dokud pohlaví neznáme, zobrazí se tvar s lomítkem.
let respondentGender = null; // "zena" | "muz" | null
const G = (slash, male, female) => respondentGender === "muz" ? male : respondentGender === "zena" ? female : slash;

function toInt(v, min, max) {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

// ---- Zapamatování přidělení při obnovení stránky -----------------------
// Obnovení stránky nebo opětovné otevření odkazu ve stejném prohlížeči
// zachová ID respondenta a stimul a nečerpá novou podmínku z DataPipe.
// Po úspěšném uložení se záznam smaže; nedokončený vyprší po 24 h.
const STATE_KEY = `${DATAPIPE_EXPERIMENT_ID}:${STUDY_VERSION}:assignment`;
const STATE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function loadState() {
  if (TEST_MODE) return null;
  try {
    const s = JSON.parse(window.localStorage.getItem(STATE_KEY) || "null");
    if (!s) return null;
    const ok = typeof s.participant_id === "string" && s.participant_id.length > 0
      && Number.isInteger(s.condition) && STIMULI[s.condition] === s.stim
      && typeof s.started_at === "string" && Date.now() - Date.parse(s.started_at) < STATE_MAX_AGE_MS;
    if (!ok) { window.localStorage.removeItem(STATE_KEY); return null; }
    return { ...s, reload_count: (Number.isInteger(s.reload_count) ? s.reload_count : 0) + 1 };
  } catch (e) { return null; }
}
function saveState(s) { try { window.localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch (e) { /* soukromý režim */ } }
function clearState() { try { window.localStorage.removeItem(STATE_KEY); } catch (e) { /* nic */ } }

const stored = loadState();
const participantId = stored?.participant_id || makeParticipantId();
const startedAt = stored?.started_at || new Date().toISOString();
const reloadCount = stored?.reload_count || 0;

let condition = null;
let stim = null;
let dataPipeSession = null;
const summary = {}; // jeden řádek na respondenta, doplňuje se stránku po stránce

// ---- Obrazovky mimo jsPsych ----------------------------------------------
function screen(html) {
  document.body.innerHTML = `<div class="page"><div class="card">${html}</div></div>`;
  window.scrollTo(0, 0);
}
const contactLine = `<p class="muted">V případě potíží napište na <a href="mailto:${RESEARCHER_EMAIL}">${RESEARCHER_EMAIL}</a>.</p>`;

function debriefHTML() {
  return `
    <h1>Děkujeme za vyplnění dotazníku.</h1>
    <p>Dotazník byl představen jako studie vnímání politické komunikace na sociálních sítích. Jeho skutečným cílem je zjistit, zda lidé hodnotí politické sdělení příznivěji, pokud jeho formulace odpovídá jejich osobnostním rysům.</p>
    <p>Každému účastníkovi byla náhodně zobrazena jedna ze šesti verzí příspěvku lišících se formulací sdělení a tématem. Zobrazený politický kandidát byl fiktivní. Skutečný cíl výzkumu nebyl uveden předem, protože by jeho znalost mohla ovlivnit hodnocení příspěvku.</p>
    <p>Výsledky budou využity pro účely akademického výzkumu a zpracovány bez přímých osobních identifikátorů.</p>`;
}

// ---- Zákaz návratu zpět (tlačítko prohlížeče) --------------------------
function blockBackButton() {
  try {
    history.pushState({ stay: true }, "", location.href);
    window.addEventListener("popstate", () => {
      history.pushState({ stay: true }, "", location.href);
      const t = document.createElement("div");
      t.className = "toast";
      t.textContent = "Návrat na předchozí stránku není možný.";
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 2600);
    });
  } catch (e) { /* nic */ }
}

// ---- jsPsych ---------------------------------------------------------------
const jsPsych = initJsPsych({
  show_progress_bar: true,
  auto_update_progress_bar: true,
  message_progress_bar: "",
  on_data_update: data => { if (!TEST_MODE && dataPipeSession) dataPipeSession.record(data); },
  on_finish: async () => {
    if (TEST_MODE) {
      screen(`${debriefHTML()}<p class="notice">Testovací režim: data nebyla odeslána.</p>`);
      return;
    }
    screen(`<h1>Ukládání odpovědí…</h1><p>Prosím, nezavírejte tuto stránku. Obvykle to trvá jen několik sekund.</p>`);
    let result;
    try {
      result = await DataPipe.saveData({
        experiment_id: DATAPIPE_EXPERIMENT_ID,
        filename: `${participantId}.csv`,
        data: jsPsych.data.get().csv(),
        session: dataPipeSession
      });
    } catch (error) {
      console.error("DataPipe save threw:", error);
      result = { ok: false };
    }
    if (result?.ok) {
      clearState();
      screen(debriefHTML() + `<p class="muted">Vaše odpovědi byly uloženy. Nyní můžete okno zavřít.</p>`);
      if (dataPipeSession) void dataPipeSession.close({ submitted: true });
    } else {
      screen(`<div class="notice error"><strong>Odpovědi se nepodařilo uložit.</strong> Nezavírejte prosím stránku a napište na <a href="mailto:${RESEARCHER_EMAIL}">${RESEARCHER_EMAIL}</a>.</div>` + debriefHTML());
      if (dataPipeSession) void dataPipeSession.close({ submitted: false });
    }
  }
});

// ---- Stavební prvky formulářů ---------------------------------------------
function choiceList(name, options, cls = "") {
  return `<div class="choice-list ${cls}" role="radiogroup">
    ${options.map(([value, label]) => `
      <label class="choice"><input type="radio" name="${name}" value="${esc(value)}"><span>${label}</span></label>`).join("")}
  </div>`;
}

// Kroužky s čísly (1–7, 0–10, 1–5). Popisky pólů pod krajními body,
// u sémantického diferenciálu (poles) na širší obrazovce vedle škály.
function scale(name, from, to, left, right, variant = "") {
  const values = [];
  for (let v = from; v <= to; v++) values.push(v);
  const numbersAbove = variant.includes("scale--poles"); // Q2: čísla nad políčky (dle zadání)
  return `<div class="scale ${variant}" style="--points:${values.length}">
    <span class="pole pole-left">${left}</span>
    <div class="scale-points" role="radiogroup" aria-label="${esc(left)} – ${esc(right)}">
      ${values.map(v => `
        <label class="point">${numbersAbove ? `<span class="num-above">${v}</span>` : ""}<input type="radio" name="${name}" value="${v}"><span class="dot">${numbersAbove ? "" : `<span class="num">${v}</span>`}</span></label>`).join("")}
    </div>
    <span class="pole pole-right">${right}</span>
  </div>`;
}

function block(name, kind, inner, extraClass = "") {
  return `<div class="q-block ${extraClass}" data-q="${name}" data-kind="${kind}">${inner}<p class="q-missing">Odpovězte prosím na tuto otázku.</p></div>`;
}

function stimulusFigure(code) {
  return `<figure class="stimulus">
    <button type="button" class="stimulus-btn" data-zoom aria-label="Zvětšit příspěvek">
      <img src="${code}.${STIMULUS_EXT}" alt="Příspěvek politického kandidáta" decoding="async">
    </button>
    <figcaption>Klepnutím příspěvek zvětšíte</figcaption>
  </figure>
  <div class="modal" data-modal hidden role="dialog" aria-modal="true" aria-label="Zvětšený příspěvek">
    <button type="button" class="modal-close" data-close aria-label="Zavřít">×</button>
    <div class="modal-backdrop" data-close></div>
    <div class="modal-body"><img src="${code}.${STIMULUS_EXT}" alt="Zvětšený příspěvek"></div>
  </div>`;
}

// ---- Validace: vše povinné, bez nativních vyskakovacích oken ----------------
function blockAnswered(b) {
  const name = b.dataset.q;
  const kind = b.dataset.kind;
  if (kind === "radio") return Boolean(b.querySelector(`input[name="${name}"]:checked`));
  if (kind === "slider") return b.querySelector(`input[name="${name}"]`).value !== "";
  if (kind === "text") return b.querySelector(`textarea[name="${name}"]`).value.trim().length >= Number(b.dataset.min || 1);
  if (kind === "group") return [...b.querySelectorAll("[data-row]")].every(r => r.querySelector("input:checked"));
  return true;
}

function setupPage(opts = {}) {
  const form = document.querySelector("#jspsych-survey-html-form");
  if (!form) return;
  form.setAttribute("novalidate", "");
  window.scrollTo(0, 0);
  const blocks = [...form.querySelectorAll(".q-block")];
  const submit = form.querySelector("#jspsych-survey-html-form-next");

  // grupy (matice): každý řádek povinný
  form.addEventListener("change", e => {
    const b = e.target.closest(".q-block");
    if (b && blockAnswered(b)) b.classList.remove("missing");
    const row = e.target.closest("[data-row]");
    if (row) row.classList.remove("missing");
  });
  form.addEventListener("input", e => {
    const b = e.target.closest(".q-block");
    if (b && blockAnswered(b)) b.classList.remove("missing");
  });

  form.addEventListener("submit", e => {
    const missing = blocks.filter(b => !blockAnswered(b));
    if (missing.length) {
      e.preventDefault();
      e.stopImmediatePropagation();
      missing.forEach(b => {
        b.classList.add("missing");
        b.querySelectorAll("[data-row]").forEach(r => { if (!r.querySelector("input:checked")) r.classList.add("missing"); });
      });
      const first = missing[0].querySelector("[data-row].missing") || missing[0];
      first.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (submit) submit.disabled = true; // žádné dvojí odeslání
  }, { capture: true });

  // zvětšení stimulu
  const modal = form.querySelector("[data-modal]");
  if (modal) {
    let opens = 0;
    const open = () => { opens++; modal.hidden = false; document.documentElement.classList.add("modal-open"); form.dataset.zoomOpens = String(opens); };
    const close = () => { modal.hidden = true; document.documentElement.classList.remove("modal-open"); };
    form.querySelectorAll("[data-zoom]").forEach(b => b.addEventListener("click", open));
    form.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", close));
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  }

  // posuvník bez výchozí polohy
  form.querySelectorAll("[data-thermo]").forEach(wrap => {
    const range = wrap.querySelector("input[type=range]");
    const hidden = wrap.querySelector("input[type=hidden]");
    const out = wrap.querySelector("[data-thermo-value]");
    const commit = () => {
      range.classList.remove("is-untouched");
      hidden.value = range.value;
      out.textContent = `Vaše odpověď: ${range.value}`;
      wrap.closest(".q-block")?.classList.remove("missing");
    };
    // input/change = posun; pointerup = klepnutí přesně na místo, kde se hodnota nezmění.
    // Klávesnice jen šipkami apod. – samotné „Tab“ na jezdec odpověď nezapíše.
    ["input", "change", "pointerup"].forEach(ev => range.addEventListener(ev, commit));
    range.addEventListener("keyup", e => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(e.key)) commit();
    });
  });

  // u matice osobnosti posunout po první odpovědi na další řádek
  if (opts.autoAdvance) {
    const rows = [...form.querySelectorAll("[data-row]")];
    rows.forEach((row, i) => row.addEventListener("change", () => {
      if (row.dataset.done) return;
      row.dataset.done = "1";
      const next = rows[i + 1];
      if (!next) return;
      const r = next.getBoundingClientRect();
      if (r.bottom > window.innerHeight * 0.9) {
        setTimeout(() => next.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
      }
    }));
  }
}

// ---- 1. Úvod ------------------------------------------------------------
const intro = {
  type: jsPsychHtmlButtonResponse,
  stimulus: `<div class="card intro">
      <p>V následujícím dotazníku nás budou zajímat vaše názory, postoje a osobní dojmy. Neexistují správné ani nesprávné odpovědi. Odpovídejte prosím podle svého vlastního přesvědčení. Vyplnění dotazníku zabere přibližně 10 minut. Děkujeme za vaši účast.</p>
    </div>`,
  choices: ["Pokračovat"],
  save_trial_parameters: { stimulus: false },
  data: { trial_kind: "intro" },
  on_load: () => window.scrollTo(0, 0)
};

// ---- 2. Sociodemografické a politické otázky ------------------------------
const PARTIES = [
  ["ANO", "ANO"], ["KDU_CSL", "KDU-ČSL"], ["KSCM", "KSČM"], ["MOTORISTE", "Motoristé"], ["ODS", "ODS"],
  ["PIRATI", "Piráti"], ["PRISAHA", "Přísaha"], ["SOCDEM", "SOCDEM"], ["SPD", "SPD"], ["STAN", "STAN"],
  ["ZELENI", "Strana Zelených"], ["TOP09", "TOP 09"], ["TRIKOLORA", "Trikolora"],
  ["JINA", "Jiná strana nebo hnutí"], ["ZADNA", "K žádné"]
];

const demographics = {
  type: jsPsychSurveyHtmlForm,
  html: () => `<div class="card">
    ${block("age", "radio", `<p class="q-title">Kolik je vám let?</p>${choiceList("age", [["18-24", "18–24 let"], ["25-34", "25–34 let"], ["35-44", "35–44 let"], ["45-54", "45–54 let"], ["55-64", "55–64 let"], ["65+", "65 let a více"]], "two-col")}`)}
    ${block("gender", "radio", `<p class="q-title">Jste:</p>${choiceList("gender", [["zena", "Žena"], ["muz", "Muž"]], "two-col")}`)}
    ${block("edu", "radio", `<p class="q-title">Nejvyšší ukončené vzdělání:</p>${choiceList("edu", [["1", "Základní"], ["2", "Střední bez maturity"], ["3", "Střední s maturitou"], ["4", "Vysokoškolské"]], "two-col")}`)}
    ${block("pol_interest", "radio", `<p class="q-title">Do jaké míry se zajímáte o politiku?</p>${choiceList("pol_interest", [["1", "Velmi se zajímám"], ["2", "Docela se zajímám"], ["3", "Příliš se nezajímám"], ["4", "Vůbec se nezajímám"]], "two-col")}`)}
    ${block("pol_orient", "radio", `<p class="q-title">Jak byste celkově popsal/a svou politickou orientaci?</p>${choiceList("pol_orient", [["1", "Levicová"], ["2", "Spíše levicová"], ["3", "Středová"], ["4", "Spíše pravicová"], ["5", "Pravicová"]])}`)}
    ${block("party", "radio", `<p class="q-title">Ke které politické straně nebo hnutí máte nejblíže?</p>${choiceList("party", PARTIES, "two-col")}`)}
    ${block("party_attach", "radio", `<p class="q-title">Jak silnou vazbu cítíte k politické straně nebo hnutí, ke kterému máte nejblíže? Pokud nemáte blízko k žádné politické straně ani hnutí, zvolte hodnotu 0.</p>${scale("party_attach", 0, 10, "Necítím žádnou vazbu", "Cítím velmi silnou vazbu", "scale--wide")}`)}
  </div>`,
  button_label: "Pokračovat",
  autocomplete: false,
  data: { trial_kind: "demographics" },
  on_load: () => setupPage(),
  on_finish: data => {
    const r = data.response || {};
    const vals = {
      age: ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"].includes(r.age) ? r.age : null,
      gender: ["zena", "muz"].includes(r.gender) ? r.gender : null,
      edu: toInt(r.edu, 1, 4),
      pol_interest: toInt(r.pol_interest, 1, 4),
      pol_orient: toInt(r.pol_orient, 1, 5),
      party: PARTIES.some(([v]) => v === r.party) ? r.party : null,
      party_attach: toInt(r.party_attach, 0, 10),
      rt_demographics: data.rt
    };
    respondentGender = vals.gender;
    Object.assign(data, vals);
    Object.assign(summary, vals);
    delete data.response;
  }
};

// ---- 3. Test osobnosti (BFI-2-S, 18 položek) ------------------------------
// Pořadí pevné, odpovědi 1–5 bez reverzního skórování.
const BFI = () => [
  G("Má sklon být chaotický/á.", "Má sklon být chaotický.", "Má sklon být chaotická."),
  "Si hodně dělá starosti.",
  G("Je fascinován/a uměním, hudbou a literaturou.", "Je fascinován uměním, hudbou a literaturou.", "Je fascinována uměním, hudbou a literaturou."),
  "Má obtíže začít s úkoly.",
  G("Má sklon bývat skleslý/á, v depresi.", "Má sklon bývat skleslý, v depresi.", "Má sklon bývat skleslá, v depresi."),
  "Se příliš nezajímá o abstraktní myšlenky.",
  G("Je důvěryhodný/á, vždy se na něj/ni dá spolehnout.", "Je důvěryhodný, vždy se na něj dá spolehnout.", "Je důvěryhodná, vždy se na ni dá spolehnout."),
  G("Je emočně vyrovnaný/á, jen tak něco ho/ji nerozhodí.", "Je emočně vyrovnaný, jen tak něco ho nerozhodí.", "Je emočně vyrovnaná, jen tak něco ji nerozhodí."),
  "Je originální, přichází s novými nápady.",
  "Udržuje věci úhledné a uspořádané.",
  G("Je uvolněný/á, dobře zvládá stres.", "Je uvolněný, dobře zvládá stres.", "Je uvolněná, dobře zvládá stres."),
  "Se o umění příliš nezajímá.",
  G("Je vytrvalý/á, pracuje, dokud úkol nedokončí.", "Je vytrvalý, pracuje, dokud úkol nedokončí.", "Je vytrvalá, pracuje, dokud úkol nedokončí."),
  G("Se cítí sebejistě, je sám/sama se sebou spokojen/a.", "Se cítí sebejistě, je sám se sebou spokojen.", "Se cítí sebejistě, je sama se sebou spokojena."),
  G("Je přemýšlivý/á, nad věcmi uvažuje do hloubky.", "Je přemýšlivý, nad věcmi uvažuje do hloubky.", "Je přemýšlivá, nad věcmi uvažuje do hloubky."),
  G("Bývá poněkud ledabylý/á.", "Bývá poněkud ledabylý.", "Bývá poněkud ledabylá."),
  "Je emočně impulzivní, snadno se nechá vyvést z míry.",
  G("Není příliš tvořivý/á.", "Není příliš tvořivý.", "Není příliš tvořivá.")
];
const BFI_LABELS = ["Zcela nesouhlasím", "Spíše nesouhlasím", "Ani nesouhlasím, ani souhlasím", "Spíše souhlasím", "Zcela souhlasím"];
const bfiName = i => `bfi${String(i + 1).padStart(2, "0")}`;

const personality = {
  type: jsPsychSurveyHtmlForm,
  html: () => `<div class="card wide">
    <p class="instruction">Do jaké míry vás vystihují následující výroky? Odpovídejte spontánně podle toho, jací obvykle jste. Neexistují správné ani nesprávné odpovědi.</p>
    ${block("bfi", "group", `
      <div class="matrix" style="--cols:5">
        <div class="matrix-head" aria-hidden="true">
          <span class="matrix-corner">Jsem někdo, kdo:</span>
          ${BFI_LABELS.map((l, i) => `<span class="matrix-col"><span class="num">${i + 1}</span>${l}</span>`).join("")}
        </div>
        <p class="matrix-lead">Jsem někdo, kdo:</p>
        <ol class="matrix-legend">${BFI_LABELS.map((l, i) => `<li><b>${i + 1}</b> = ${l}</li>`).join("")}</ol>
        ${BFI().map((text, i) => `
          <div class="matrix-row" data-row="${bfiName(i)}">
            <p class="matrix-item"><span class="item-no">${i + 1}.</span> ${text}</p>
            ${scale(bfiName(i), 1, 5, BFI_LABELS[0], BFI_LABELS[4], "scale--matrix")}
          </div>`).join("")}
      </div>`)}
  </div>`,
  button_label: "Pokračovat",
  autocomplete: false,
  data: { trial_kind: "bfi" },
  on_load: () => setupPage({ autoAdvance: true }),
  on_finish: data => {
    const r = data.response || {};
    const vals = { rt_bfi: data.rt };
    for (let i = 0; i < 18; i++) vals[bfiName(i)] = toInt(r[bfiName(i)], 1, 5);
    Object.assign(data, vals);
    Object.assign(summary, vals);
    delete data.response;
  }
};

// ---- 4. Instrukce k experimentu -------------------------------------------
const instructions = {
  type: jsPsychHtmlButtonResponse,
  stimulus: () => `<div class="card">
      <p>Zajímá nás, jak lidé vnímají politické příspěvky na sociálních sítích. V následující části uvidíte příspěvek fiktivního politického kandidáta. Představte si, že jste na jeho příspěvek ${G("narazil/a", "narazil", "narazila")} na Facebooku během předvolební kampaně.</p>
      <p>Příspěvek si prosím pozorně prohlédněte a přečtěte. Poté odpovíte na několik otázek o kandidátovi a jeho příspěvku. Zajímá nás váš první dojem, správné ani špatné odpovědi neexistují.</p>
    </div>`,
  choices: ["Pokračovat"],
  save_trial_parameters: { stimulus: false },
  data: { trial_kind: "instructions" },
  on_load: () => window.scrollTo(0, 0),
  on_finish: data => { summary.rt_instructions = data.rt; }
};

// ---- 5. Stimul + závislé proměnné (Q1–Q4) ---------------------------------
function statementRow(name, text, left, right) {
  return `<div class="matrix-row" data-row="${name}">
    <p class="matrix-item">${text}</p>
    ${scale(name, 1, 7, left, right)}
  </div>`;
}

const stimulusPage = {
  type: jsPsychSurveyHtmlForm,
  html: () => `<div class="card wide">
    ${stimulusFigure(stim)}
    ${block("therm", "slider", `
      <p class="q-title">Na škále od 0-100, jaké jsou vaše celkové pocity vůči tomuto kandidátovi?</p>
      <div class="thermo" data-thermo>
        <output class="thermo-value" data-thermo-value>Klepněte nebo posuňte jezdec na škále</output>
        <input type="range" min="0" max="100" step="1" value="50" class="thermo-range is-untouched" aria-label="Pocitový teploměr 0 až 100">
        <input type="hidden" name="therm" value="">
        <div class="thermo-labels"><span>0 = velmi negativní</span><span>50</span><span>100 = velmi pozitivní</span></div>
      </div>`)}
    ${block("q2", "group", `
      <p class="q-title">Jak byste ${G("ohodnotil/a", "ohodnotil", "ohodnotila")} tohoto kandidáta?</p>
      <div data-row="q2_trust">${scale("q2_trust", 1, 7, "Nedůvěryhodný", "Důvěryhodný", "scale--poles")}</div>
      <div data-row="q2_comp">${scale("q2_comp", 1, 7, "Nekompetentní", "Kompetentní", "scale--poles")}</div>`)}
    ${block("vote", "radio", `
      <p class="q-title">Představte si, že tento politik kandiduje v příštích parlamentních volbách. Jak pravděpodobné je, že byste ho ${G("zvažoval/a", "zvažoval", "zvažovala")} volit?</p>
      ${scale("vote", 1, 7, "Velmi nepravděpodobné", "Velmi pravděpodobné")}`)}
    ${block("q4", "group", `
      <p class="q-title">Do jaké míry souhlasíte s následujícími výroky?</p>
      ${statementRow("persuasive", "Tento příspěvek považuji za přesvědčivý.", "Zcela nesouhlasím", "Zcela souhlasím")}
      ${statementRow("effective", "Považuji tento příspěvek za účinnou formu politické komunikace.", "Zcela nesouhlasím", "Zcela souhlasím")}`)}
  </div>`,
  button_label: "Pokračovat",
  autocomplete: false,
  data: { trial_kind: "stimulus_dv" },
  on_load: () => setupPage(),
  on_finish: data => {
    const r = data.response || {};
    const form = document.querySelector("#jspsych-survey-html-form");
    const vals = {
      therm: toInt(r.therm, 0, 100),
      q2_trust: toInt(r.q2_trust, 1, 7),
      q2_comp: toInt(r.q2_comp, 1, 7),
      vote: toInt(r.vote, 1, 7),
      persuasive: toInt(r.persuasive, 1, 7),
      effective: toInt(r.effective, 1, 7),
      rt_stimulus: data.rt,
      zoom_opens_stimulus: Number(form?.dataset.zoomOpens || 0)
    };
    Object.assign(data, vals);
    Object.assign(summary, vals);
    delete data.response;
  }
};

// ---- 6. Suspicion probe -----------------------------------------------------
const suspicion = {
  type: jsPsychSurveyHtmlForm,
  html: () => `<div class="card">
    ${block("suspicion", "text", `
      <label class="q-title" for="suspicion">Co podle vás bylo hlavním cílem tohoto dotazníku? Napište prosím stručně.</label>
      <textarea id="suspicion" name="suspicion" class="textarea" rows="5" maxlength="2000"></textarea>`)}
  </div>`,
  button_label: "Pokračovat",
  autocomplete: false,
  data: { trial_kind: "suspicion" },
  on_load: () => {
    document.querySelector('.q-block[data-q="suspicion"]').dataset.min = "2";
    document.querySelector('.q-block[data-q="suspicion"] .q-missing').textContent = "Napište prosím alespoň krátkou odpověď.";
    setupPage();
  },
  on_finish: data => {
    const r = data.response || {};
    const vals = { suspicion: typeof r.suspicion === "string" ? r.suspicion.trim() : null, rt_suspicion: data.rt };
    Object.assign(data, vals);
    Object.assign(summary, vals);
    delete data.response;
  }
};

// ---- 7. Manipulation check + realism check (poslední stránka s otázkami) -------
const checks = {
  type: jsPsychSurveyHtmlForm,
  html: () => `<div class="card wide">
  <p class="instruction">Níže je znovu zobrazen příspěvek z předchozí části, odpovězte prosím na následující otázky.</p>
    ${stimulusFigure(stim)}
       ${block("mc", "group", `
      <p class="q-title">Do jaké míry souhlasíte s následujícími výroky?</p>
      ${statementRow("mc_open", "Příspěvek zdůrazňuje nové nápady, změnu a hledání nových řešení.", "Zcela nesouhlasím", "Zcela souhlasím")}
      ${statementRow("mc_consc", "Příspěvek zdůrazňuje plánování, systematický přístup a důslednost.", "Zcela nesouhlasím", "Zcela souhlasím")}
      ${statementRow("mc_neuro", "Příspěvek zdůrazňuje možná rizika, nejistotu a potřebu bezpečí.", "Zcela nesouhlasím", "Zcela souhlasím")}`)}
    ${block("realism", "radio", `
      <p class="q-title">Do jaké míry na vás zobrazený příspěvek působil realisticky, tedy jako sdělení, které by český politický kandidát skutečně mohl zveřejnit na sociálních sítích?</p>
      ${scale("realism", 1, 7, "Vůbec nepůsobil realisticky", "Působil zcela realisticky")}`)}
  </div>`,
  button_label: "Dokončit",
  autocomplete: false,
  data: { trial_kind: "final_summary" },
  on_load: () => setupPage(),
  on_finish: data => {
    const r = data.response || {};
    const form = document.querySelector("#jspsych-survey-html-form");
    const vals = {
      mc_open: toInt(r.mc_open, 1, 7),
      mc_consc: toInt(r.mc_consc, 1, 7),
      mc_neuro: toInt(r.mc_neuro, 1, 7),
      realism: toInt(r.realism, 1, 7),
      rt_check: data.rt,
      zoom_opens_check: Number(form?.dataset.zoomOpens || 0),
      completed_at: new Date().toISOString()
    };
    Object.assign(summary, vals);
    // Kontrola úplnosti: všechny proměnné vyplněné
    const required = ["age", "gender", "edu", "pol_interest", "pol_orient", "party", "party_attach",
      ...Array.from({ length: 18 }, (_, i) => bfiName(i)),
      "therm", "q2_trust", "q2_comp", "vote", "persuasive", "effective", "suspicion",
      "mc_open", "mc_consc", "mc_neuro", "realism"];
    const missing = required.filter(k => summary[k] === null || summary[k] === undefined || summary[k] === "");
    summary.integrity_ok = missing.length === 0;
    summary.missing_fields = missing.join("|");
    Object.assign(data, summary);
    delete data.response;
  }
};

// ---- Spuštění ---------------------------------------------------------------
function preload(code) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`Stimulus failed to load: ${code}`));
    img.src = `${code}.${STIMULUS_EXT}`;
  });
}

async function start() {
  screen(`<div class="loading"><div class="spinner" aria-hidden="true"></div><p>Načítání dotazníku…</p></div>`);

  if (!TEST_MODE && !CONFIGURED) {
    screen(`<h1>Dotazník zatím není spuštěn.</h1>${contactLine}`);
    console.error("Set DATAPIPE_EXPERIMENT_ID in experiment.js (or open with ?test=1).");
    return;
  }

  try {
    if (TEST_MODE) {
      stim = forcedStim || STIMULI[Math.floor(Math.random() * STIMULI.length)];
      condition = STIMULI.indexOf(stim);
    } else if (stored) {
      condition = stored.condition;
      stim = stored.stim;
    } else {
      condition = await DataPipe.getCondition({ experiment_id: DATAPIPE_EXPERIMENT_ID });
      if (!Number.isInteger(condition) || condition < 0 || condition >= STIMULI.length) {
        throw new Error(`Unexpected DataPipe condition ${condition}; DataPipe must be set to 6 conditions.`);
      }
      stim = STIMULI[condition];
    }
  } catch (error) {
    screen(`<h1>Dotazník se nepodařilo spustit.</h1><p>Zkuste prosím stránku obnovit.</p>${contactLine}`);
    console.error(error);
    return;
  }

  if (!TEST_MODE) {
    saveState({ participant_id: participantId, condition, stim, started_at: startedAt, reload_count: reloadCount });
    dataPipeSession = DataPipe.createSession({ experiment_id: DATAPIPE_EXPERIMENT_ID, filename: `${participantId}.csv` });
  }

  try {
    await preload(stim);
  } catch (error) {
    screen(`<h1>Dotazník se nepodařilo načíst.</h1><p>Zkuste prosím stránku obnovit.</p>${contactLine}`);
    console.error(error);
    return;
  }

  document.body.innerHTML = "";
  blockBackButton();

  jsPsych.data.addProperties({
    study_version: STUDY_VERSION,
    participant_id: participantId,
    test_mode: TEST_MODE,
    started_at: startedAt,
    reload_count: reloadCount,
    datapipe_condition: TEST_MODE ? "" : condition,
    stim: stim,
    topic: stim.split("_")[0],
    topic_name: TOPIC_NAMES[stim.split("_")[0]],
    frame: stim.split("_")[1],
    stim_assignment: TEST_MODE ? (forcedStim ? "test_forced" : "test_random") : (stored ? "stored_reload" : "datapipe"),
    viewport_w: window.innerWidth,
    viewport_h: window.innerHeight,
    coarse_pointer: window.matchMedia("(pointer: coarse)").matches,
    user_agent: navigator.userAgent
  });

  jsPsych.run([intro, demographics, personality, instructions, stimulusPage, suspicion, checks]);
}

start();
