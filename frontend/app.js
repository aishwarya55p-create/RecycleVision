// When the page is opened straight from disk, talk to the local API.
// Same-origin when served by the backend (port 8000) or in production;
// otherwise (file:// or a separate dev server such as port 5500) use the local API.
const API =
  location.protocol === "file:" || !["", "8000"].includes(location.port)
    ? "http://localhost:8000"
    : "";
const MAX_BYTES = 8 * 1024 * 1024;

const $ = (id) => document.getElementById(id);
const els = {
  file: $("file"), cameraFile: $("cameraFile"), choose: $("choose"), camera: $("camera"),
  drop: $("drop"), preview: $("preview"), dropText: $("dropText"),
  result: $("result"), guide: $("guide"), status: $("status"), bins: $("bins"),
  historySection: $("historySection"), history: $("history"),
};

/* Built-in bin guides: the Bin guides section works even when the API is offline. */
const BUILTIN_GUIDES = [
  {
    "key": "plastic",
    "label": "Plastic",
    "color": "#E8B923",
    "bin": "Dry recyclables bin",
    "recyclable": true,
    "summary": "Most rigid plastics (bottles, tubs, jugs) can be recycled once they are clean.",
    "steps": [
      "Empty the item and rinse off food or liquid.",
      "Check the resin code (1 to 7) on the base. Bottles and jugs (1 and 2) are accepted almost everywhere.",
      "Replace the cap on bottles unless your local service says otherwise.",
      "Flatten bottles and tubs to save space, then place them in the dry recyclables bin."
    ],
    "avoid": [
      "Plastic bags and wrappers in the main bin. Take them to a store drop-off point.",
      "Greasy or heavily soiled containers.",
      "Black plastic and mixed-material packaging, which sorting machines often miss."
    ],
    "tip": "Reducing beats recycling. A refillable bottle replaces hundreds of single-use ones."
  },
  {
    "key": "paper",
    "label": "Paper and cardboard",
    "color": "#2F6FB5",
    "bin": "Dry recyclables bin (paper stream)",
    "recyclable": true,
    "summary": "Clean, dry paper and cardboard are among the easiest materials to recycle.",
    "steps": [
      "Keep it dry. Wet or soaked paper cannot be recycled.",
      "Remove plastic wrapping, tape and staples where you can.",
      "Flatten cardboard boxes.",
      "Place it in the paper or dry recyclables bin."
    ],
    "avoid": [
      "Paper contaminated with food or grease, such as pizza box lids.",
      "Waxed or plastic-coated paper, used tissues and paper towels.",
      "Shredded paper loose in the bin. Bag it or ask your collector how to handle it."
    ],
    "tip": "Soiled paper and tissues can usually go to compost if your area has a compost stream."
  },
  {
    "key": "metal",
    "label": "Metal",
    "color": "#7A8791",
    "bin": "Dry recyclables bin (metal stream)",
    "recyclable": true,
    "summary": "Aluminium and steel can be recycled again and again without losing quality.",
    "steps": [
      "Empty the can or tin and give it a quick rinse.",
      "Leave labels on. They burn off during processing.",
      "Place steel and aluminium cans in the dry recyclables bin.",
      "Take larger items such as pans, tools and cookware to a scrap collector or recycling centre."
    ],
    "avoid": [
      "Aerosol cans that are not empty. Check your local hazardous waste rules.",
      "Paint tins with wet paint inside.",
      "Batteries and electronics, which need dedicated e-waste collection."
    ],
    "tip": "Recycling aluminium uses about 95 percent less energy than making it from raw ore."
  },
  {
    "key": "glass",
    "label": "Glass",
    "color": "#2E9E6B",
    "bin": "Glass bin or bottle bank",
    "recyclable": true,
    "summary": "Glass bottles and jars are recyclable indefinitely when kept separate from other waste.",
    "steps": [
      "Empty the bottle or jar and rinse it.",
      "Remove lids and caps and recycle them with metal or plastic.",
      "Sort by colour if your local bottle bank asks for it.",
      "Place it in the glass bin without breaking it."
    ],
    "avoid": [
      "Window glass, mirrors, drinking glasses and ceramics. They melt at different temperatures and spoil a batch.",
      "Light bulbs and tubes, which need special disposal."
    ],
    "tip": "If glass is broken, wrap it in newspaper and mark the package so collectors stay safe."
  },
  {
    "key": "organic",
    "label": "Organic waste",
    "color": "#8A5A36",
    "bin": "Wet waste or compost bin",
    "recyclable": true,
    "summary": "Food scraps and garden waste can be composted into soil instead of rotting in a landfill.",
    "steps": [
      "Collect food scraps, peels, tea leaves and garden trimmings together.",
      "Drain excess liquid and remove packaging.",
      "Put it in the wet waste bin, or a home compost pit or bin.",
      "Mix in dry leaves or shredded paper to keep home compost balanced."
    ],
    "avoid": [
      "Plastic bags, including those labelled biodegradable, unless your collector accepts them.",
      "Large amounts of cooked food, meat and dairy in home compost. They attract pests."
    ],
    "tip": "Composting at home can cut the weight of your household waste by a third or more."
  },
  {
    "key": "other",
    "label": "Other or unclear",
    "color": "#5C6660",
    "bin": "Check before you bin",
    "recyclable": false,
    "summary": "This does not clearly match one of the five main streams.",
    "steps": [
      "Retake the photo with the item centred, in good light, on a plain background.",
      "Look for a recycling symbol or material label on the item itself.",
      "Batteries, electronics, bulbs, medicines and chemicals need special collection points.",
      "When nothing else applies, use the general (non-recyclable) waste bin."
    ],
    "avoid": [
      "Putting items in the recycling bin just to be safe. Contamination can send a whole load to landfill."
    ],
    "tip": "Your local waste authority usually publishes a list of accepted items on its website."
  }
];

let guides = {};          // category key -> guide
let activeKey = null;     // bin currently shown
const history = [];

/* ---------- tiny DOM helper ---------- */
function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "style") node.style.cssText = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(c));
  }
  return node;
}
const pct = (x) => `${Math.round(x * 100)}%`;

/* ---------- startup ---------- */
function loadGuides(list) {
  guides = {};
  list.forEach((g) => (guides[g.key] = g));
  renderBins(list);
  renderGuide(activeKey && guides[activeKey] ? activeKey : list[0].key);
}

async function init() {
  // 1) Show the bins immediately from built-in data so they always respond to taps.
  loadGuides(BUILTIN_GUIDES);
  // 2) Then try the API for the classifier status (and fresher guide text).
  try {
    const [health, cats] = await Promise.all([
      fetch(`${API}/api/health`).then((r) => r.json()),
      fetch(`${API}/api/categories`).then((r) => r.json()),
    ]);
    loadGuides(cats.categories);
    const approx = health.model.mode === "imagenet";
    els.status.textContent = approx
      ? "Ready. Using a general model, so results are approximate. Train a waste-specific model for better accuracy."
      : "Ready. Using the fine-tuned waste model.";
  } catch {
    els.status.textContent = "Bin guides are ready. Photo classification needs the backend: uvicorn app.main:app";
    els.status.classList.add("error");
  }
}

/* ---------- bins ---------- */
function renderBins(list) {
  els.bins.replaceChildren(
    ...list.map((g) =>
      h("button", {
        class: "bin", type: "button", "data-key": g.key, "aria-pressed": "false",
        style: `--c:${g.color}`, onclick: () => showGuide(g.key),
      },
        h("span", { class: "bin-art", "aria-hidden": "true" },
          h("span", { class: "bin-body" }), h("span", { class: "bin-lid" })),
        h("span", { class: "bin-name" }, g.label))
    )
  );
}

function setActiveBin(key) {
  activeKey = key;
  els.bins.querySelectorAll(".bin").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.key === key)));
  const g = guides[key];
  els.result.style.borderTopColor = g ? g.color : "";
}

/* ---------- result rendering ---------- */
function guideBlocks(g) {
  return [
    h("div", { class: "block" }, h("h3", {}, "What to do"),
      h("ol", {}, g.steps.map((s) => h("li", {}, s)))),
    h("div", { class: "block avoid" }, h("h3", {}, "Keep out of this bin"),
      h("ul", {}, g.avoid.map((s) => h("li", {}, s)))),
    h("p", { class: "tip" }, g.tip),
    h("p", { class: "local-note" }, "Collection rules vary by city. Check your local waste authority if unsure."),
  ];
}

function renderGuide(key) {
  const g = guides[key];
  if (!g) return;
  setActiveBin(key);
  els.guide.style.setProperty("--c", g.color);
  els.guide.replaceChildren(
    h("header", { class: "guide-head" },
      h("span", { class: "guide-badge" }, "Goes in: " + g.bin),
      h("h3", {}, g.label),
      h("p", {}, g.summary)),
    h("div", { class: "guide-cols" },
      h("section", { class: "gcard do" }, h("h4", {}, "What to do"),
        h("ol", {}, g.steps.map((s) => h("li", {}, s)))),
      h("section", { class: "gcard dont" }, h("h4", {}, "Keep out of this bin"),
        h("ul", {}, g.avoid.map((s) => h("li", {}, s)))),
      h("section", { class: "gcard tipcard" }, h("h4", {}, "Good to know"), h("p", {}, g.tip))),
    h("p", { class: "local-note" }, "Collection rules vary by city. Check your local waste authority if unsure."));
  els.guide.classList.remove("swap"); void els.guide.offsetWidth; els.guide.classList.add("swap");
}

function showGuide(key) {
  renderGuide(key);
  openBinPopup(key);
  return;
  const r = els.guide.getBoundingClientRect();
  if (r.top < 0 || r.bottom > window.innerHeight) els.guide.scrollIntoView({ behavior: "smooth", block: "center" });
}

function showResult(data) {
  const g = data.disposal;
  setActiveBin(g.key);
  renderGuide(g.key);
  const rows = data.predictions.map((p) =>
    h("tr", {}, h("td", {}, p.label), h("td", {}, p.category ? guides[p.category]?.label ?? p.category : "Not a waste type"),
      h("td", {}, pct(p.probability))));

  els.result.replaceChildren(
    h("div", { class: "verdict" },
      h("h2", {}, g.label),
      h("p", { class: "bin-name" }, `Goes in: ${g.bin}`),
      h("p", {}, g.summary)),
    h("div", { class: "meter" },
      h("div", { class: "meter-label" }, h("span", {}, "Model confidence"), h("span", {}, pct(data.confidence))),
      h("div", { class: "meter-track" },
        h("div", { class: "meter-fill", style: `background:${g.color}`, id: "fill" }))),
    data.low_confidence && h("p", { class: "notice" },
      g.key === "other"
        ? "The model could not match this to a main waste stream. Try a closer photo with a plain background."
        : "The model is not very sure about this one. Check the item for a material label, or retake the photo."),
    ...guideBlocks(g),
    h("details", { class: "seen" },
      h("summary", {}, "What the model saw"),
      h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Detected"), h("th", {}, "Maps to"), h("th", {}, "Score"))),
        h("tbody", {}, rows)),
      h("p", { class: "model-name" }, data.model.name)));

  requestAnimationFrame(() => { $("fill").style.width = pct(data.confidence); });
  if (window.innerWidth <= 900) els.result.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showLoading() {
  els.result.setAttribute("aria-busy", "true");
  els.result.replaceChildren(h("div", { class: "loading" }, h("span", { class: "spinner" }), "Analysing your photo…"));
}

function showError(msg) {
  els.result.setAttribute("aria-busy", "false");
  setActiveBin(null);
  els.result.replaceChildren(h("div", { class: "empty" }, h("h2", {}, "That did not work"), h("p", {}, msg)));
}

/* ---------- classify ---------- */
async function classify(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) return showError("Choose an image file (JPG, PNG or WebP).");
  if (file.size > MAX_BYTES) return showError("That image is over 8 MB. Resize it and try again.");

  const url = URL.createObjectURL(file);
  els.preview.src = url;
  els.preview.hidden = false;
  els.dropText.hidden = true;
  showLoading();

  const body = new FormData();
  body.append("file", file);
  try {
    const res = await fetch(`${API}/api/classify`, { method: "POST", body });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "The server could not classify this image.");
    els.result.setAttribute("aria-busy", "false");
    showResult(data);
    addHistory(url, data);
  } catch (err) {
    showError(err instanceof TypeError ? "Cannot reach the API. Is the backend running?" : err.message);
  }
}

function addHistory(url, data) {
  history.unshift({ url, data });
  history.splice(8);
  els.historySection.hidden = false;
  els.history.replaceChildren(
    ...history.map((item) =>
      h("li", {},
        h("button", {
          type: "button", style: `--c:${item.data.disposal.color}`,
          onclick: () => { els.preview.src = item.url; els.preview.hidden = false; els.dropText.hidden = true; showResult(item.data); },
        }, h("img", { src: item.url, alt: "" }), h("span", {}, item.data.disposal.label))))
  );
}

/* ---------- input wiring ---------- */
els.choose.addEventListener("click", () => els.file.click());
els.camera.addEventListener("click", openCamera);
[els.file, els.cameraFile].forEach((input) =>
  input.addEventListener("change", () => { classify(input.files[0]); input.value = ""; }));

["dragenter", "dragover"].forEach((t) =>
  els.drop.addEventListener(t, (e) => { e.preventDefault(); els.drop.classList.add("over"); }));
["dragleave", "drop"].forEach((t) =>
  els.drop.addEventListener(t, (e) => { e.preventDefault(); els.drop.classList.remove("over"); }));
els.drop.addEventListener("drop", (e) => classify(e.dataTransfer.files[0]));

document.addEventListener("paste", (e) => {
  const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
  if (item) classify(item.getAsFile());
});

/* ---------- scroll reveal ---------- */
(function () {
  const targets = document.querySelectorAll(".section-head, .how-head, .step, .stage, .pledge-grid > div, .pledge h2, .pledge-line, .bins, .history-section");
  targets.forEach((t, i) => { t.classList.add("reveal"); t.style.transitionDelay = (i % 4) * 80 + "ms"; });
  if (!("IntersectionObserver" in window)) { targets.forEach((t) => t.classList.add("in")); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
  targets.forEach((t) => io.observe(t));
})();

/* top bar appears after the hero */
(function () {
  const bar = $("topbar"), hero = document.querySelector(".hero");
  const on = () => bar.classList.toggle("show", window.scrollY > hero.offsetHeight - 160);
  window.addEventListener("scroll", on, { passive: true }); on();
})();

init();


/* ---------- webcam (desktop + mobile) ---------- */
let camStream = null;
async function openCamera() {
  const dlg = $("camDlg"), video = $("camVideo"), msg = $("camMsg");
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { els.cameraFile.click(); return; }
  msg.textContent = "Starting camera…";
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    video.srcObject = camStream;
    dlg.showModal();
    msg.textContent = "Point at one item, then press Take photo.";
  } catch (e) {
    els.cameraFile.click(); // no camera / permission denied: fall back to file picker
  }
}
function closeCamera() {
  if (camStream) camStream.getTracks().forEach((t) => t.stop());
  camStream = null;
  $("camDlg").close();
}
$("camClose").addEventListener("click", closeCamera);
$("camDlg").addEventListener("cancel", () => { if (camStream) camStream.getTracks().forEach((t) => t.stop()); camStream = null; });
$("camSnap").addEventListener("click", () => {
  const v = $("camVideo");
  if (!v.videoWidth) return;
  const cv = document.createElement("canvas");
  cv.width = v.videoWidth; cv.height = v.videoHeight;
  cv.getContext("2d").drawImage(v, 0, 0);
  cv.toBlob((b) => {
    closeCamera();
    classify(new File([b], "camera.jpg", { type: "image/jpeg" }));
  }, "image/jpeg", 0.92);
});

/* ---------- bin guide popup ---------- */
$("binClose").addEventListener("click", () => $("binDlg").close());
$("binDlg").addEventListener("click", (e) => { if (e.target === $("binDlg")) $("binDlg").close(); });
function openBinPopup(key) {
  const g = guides[key]; if (!g) return;
  const body = $("binBody");
  body.replaceChildren(h("article", { class: "guide", style: `--c:${g.color}` },
    h("header", { class: "guide-head" },
      h("span", { class: "guide-badge" }, "Goes in: " + g.bin),
      h("h3", {}, g.label), h("p", {}, g.summary)),
    h("div", { class: "guide-cols" },
      h("section", { class: "gcard do" }, h("h4", {}, "What to do"), h("ol", {}, g.steps.map((s) => h("li", {}, s)))),
      h("section", { class: "gcard dont" }, h("h4", {}, "Keep out of this bin"), h("ul", {}, g.avoid.map((s) => h("li", {}, s)))),
      h("section", { class: "gcard tipcard" }, h("h4", {}, "Good to know"), h("p", {}, g.tip))),
    h("p", { class: "local-note" }, "Collection rules vary by city. Check your local waste authority if unsure.")));
  if (!$("binDlg").open) $("binDlg").showModal();
}


/* ---------- account: show name, log out, handle expired sessions ---------- */
(function () {
  try {
    const u = JSON.parse(localStorage.getItem("rv_user") || "null");
    if (u && $("userName")) $("userName").textContent = "Hi, " + u.name.split(" ")[0];
  } catch {}
  const t = localStorage.getItem("rv_token");
  if (t) fetch(`${API}/api/auth/me`, { headers: { Authorization: "Bearer " + t } })
    .then((r) => { if (r.status === 401) { localStorage.clear(); location.replace("login.html"); } })
    .catch(() => {});
  $("logout")?.addEventListener("click", async () => {
    try { await fetch(`${API}/api/auth/logout`, { method: "POST", headers: { Authorization: "Bearer " + t } }); } catch {}
    localStorage.removeItem("rv_token"); localStorage.removeItem("rv_user");
    location.replace("login.html");
  });
})();
