{
/* ================= utilities ================= */
const $ = s => document.querySelector(s);
const app = $("#app");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rnd = a => a[Math.floor(Math.random() * a.length)];
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uniqBy = (a, f) => { const s = new Set(); return a.filter(x => { const k = f(x); if (s.has(k)) return false; s.add(k); return true; }); };
const norm = s => String(s).toLowerCase().replace(/[’`´]/g, "'").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9' ]+/g, " ").replace(/'/g, " ").replace(/\s+/g, " ").trim();
const plain = s => String(s).toLowerCase().replace(/[’`´]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();
function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, i) => i); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
const rich = s => esc(s).replace(/\{\{(.+?)\}\}/g, (_, t) => `<span class="it tap" data-say="${t}">${t}</span>`).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const I = s => `<span class="it">${esc(s)}</span>`;
const SPK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>`;
const spk = t => "";
const fmt = n => n.toLocaleString("ar-EG");
function toast(m) { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); }
const stripHTML = h => { const d = document.createElement("div"); d.innerHTML = h; d.querySelectorAll("button.spk").forEach(b => b.remove()); return d.textContent.replace(/\s+/g, " ").trim(); };

/* ================= state: event log (every change is an immutable event) ================= */
const CFG = window.ANDIAMO_CONFIG || {};
const fresh = () => ({ v: 2, s: {}, n: {}, notes: [], streak: { d: "", n: 0 }, stats: { a: 0, c: 0 }, set: { goal: 60 }, days: {}, sk: {}, alerts: {}, placed: 0, rt: {}, last: null });
let P = fresh();
const rid = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join(""); };
const LSK = { key: "andiamo.key", dev: "andiamo.dev", ev: "andiamo.ev", meta: "andiamo.meta" };
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const URLK = new URLSearchParams(location.search).get("k");
let SKEY = (URLK && URLK.length >= 24 ? URLK : null) || lsGet(LSK.key);
if (!SKEY) SKEY = rid(32);
lsSet(LSK.key, SKEY);
let DEV = lsGet(LSK.dev); if (!DEV) { DEV = rid(6); lsSet(LSK.dev, DEV); }
let EV = [], EVIDS = new Set(), META = { seq: 0, pull: 0, up: [], seen: [], lastSync: 0, heal: 0 };
let UPQ = new Set(), SEEN = new Set();
const evCmp = (a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
const evKey = e => { const [d, s] = e[0].split("."); return d + "." + String(parseInt(s, 36)).padStart(9, "0"); };
let NOWT = null;
const nowM = () => NOWT != null ? NOWT : Math.floor(Date.now() / 60000);
const curDate = () => NOWT != null ? new Date(NOWT * 60000) : new Date();
const DAY = 1440;
const INT = [0, 1, 2, 4, 7, 14, 30, 60];
const dstr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => dstr(curDate());
const dayOff = k => { const d = curDate(); d.setDate(d.getDate() - k); return dstr(d); };
const hash01 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

/* handlers: the ONLY place progress changes */
const H = {
  g: p => grade(p.i, p.ok, p.s, p.h),
  k: p => tick(p.ok, p.h),
  tr: p => track(p.s, p.ok),
  f: p => { R(p.i)[4] = p.v ? 1 : 0; },
  st: p => { NS(p.n)[p.k] = p.v; },
  skip: p => markSkip(p.n, p.how),
  seed: p => { const t = nowM(); p.ids.forEach(i => { if (C.items[i] && (!P.s[i] || !P.s[i][0])) { const r = R(i); r[0] = 1; r[1] = t + DAY; } }); },
  nt: p => { const i = P.notes.indexOf(p.k); if (p.v && i < 0) P.notes.push(p.k); if (!p.v && i > -1) P.notes.splice(i, 1); },
  set: p => { if (p.k === "placed") P.placed = p.v; else P.set[p.k] = p.v; },
  rt: p => pushRT(p.k, p.v, p.l),
  last: p => { P.last = { node: p.n, step: p.k }; },
  dis: p => { delete P.alerts[p.s]; P.sk[p.s] = []; },
  clr: p => clearAlert(p.n)
};
function applyEv(e) { NOWT = e[1]; let r; try { r = H[e[2]] && H[e[2]](e[3]); } catch (err) { console.warn("event", e, err); } NOWT = null; return r; }
function replay() { P = fresh(); EV.sort((a, b) => a[1] - b[1] || (evKey(a) < evKey(b) ? -1 : 1)); for (const e of EV) applyEv(e); }
function emit(type, payload) {
  const e = [DEV + "." + (++META.seq).toString(36), Math.floor(Date.now() / 60000), type, payload];
  EV.push(e); EVIDS.add(e[0]); UPQ.add(e[0]);
  const r = applyEv(e);
  persistEv([e]); schedulePush();
  return r;
}
/* ---- local persistence: IndexedDB (primary) + localStorage mirror ---- */
let IDB = null;
function idbOpen() { return new Promise(res => { try { const r = indexedDB.open("andiamo", 1); r.onupgradeneeded = () => { r.result.createObjectStore("ev"); r.result.createObjectStore("kv"); }; r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); } catch (e) { res(null); } }); }
const idbAll = () => new Promise(res => { if (!IDB) return res([]); try { const q = IDB.transaction("ev").objectStore("ev").getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); } catch (e) { res([]); } });
const idbKV = k => new Promise(res => { if (!IDB) return res(null); try { const q = IDB.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } });
function idbPut(evs, meta) { if (!IDB) return; try { const tx = IDB.transaction(["ev", "kv"], "readwrite"); const s = tx.objectStore("ev"); evs.forEach(e => s.put(e, e[0])); if (meta) tx.objectStore("kv").put(meta, "meta"); } catch (e) { } }
let lsTimer = 0;
function saveMeta() { META.up = [...UPQ]; META.seen = [...SEEN]; const m = JSON.stringify(META); lsSet(LSK.meta, m); idbPut([], JSON.parse(m)); }
function mirrorLS() { clearTimeout(lsTimer); lsTimer = setTimeout(() => { if (!lsSet(LSK.ev, JSON.stringify(EV))) STATUS.local = "ذاكرة المتصفح مليانة — النسخة الأساسية لسه سليمة"; saveMeta(); }, 2500); }
function persistEv(evs) { idbPut(evs); META.up = null; saveMeta(); mirrorLS(); }
addEventListener("pagehide", () => { lsSet(LSK.ev, JSON.stringify(EV)); saveMeta(); });
function mergeEvents(evs) { let n = 0; for (const e of evs) { if (!Array.isArray(e) || typeof e[0] !== "string" || EVIDS.has(e[0])) continue; EV.push(e); EVIDS.add(e[0]); n++; } return n; }
function save() { }
async function loadLocal() {
  IDB = await idbOpen();
  const a = await idbAll(); let ls = []; try { ls = JSON.parse(lsGet(LSK.ev) || "[]"); } catch (e) { }
  const m1 = await idbKV("meta"); let m2 = null; try { m2 = JSON.parse(lsGet(LSK.meta) || "null"); } catch (e) { }
  const m = [m1, m2].filter(Boolean).sort((x, y) => (y.seq || 0) - (x.seq || 0))[0];
  if (m) META = Object.assign(META, m);
  mergeEvents(a); const fromLS = mergeEvents(ls);
  const mine = EV.filter(e => e[0].startsWith(DEV + ".")).map(e => parseInt(e[0].split(".")[1], 36));
  META.seq = Math.max(META.seq || 0, ...mine, 0);
  UPQ = new Set((META.up || []).filter(id => EVIDS.has(id))); SEEN = new Set(META.seen || []);
  if (fromLS && IDB) idbPut(EV);
  if (!META.up || !META.up.length) { /* events never confirmed in cloud go back to the queue */ }
  replay();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
}

/* ================= silent cloud sync (Firestore REST) ================= */
const STATUS = { state: "local", msg: "", local: "", cloudN: null, at: 0 };
const syncReady = () => !!(CFG.projectId && CFG.apiKey) || !!CFG.base;
const BASE = () => (CFG.base || `https://firestore.googleapis.com/v1/projects/${CFG.projectId}/databases/(default)/documents`);
const Q = () => CFG.apiKey ? `key=${encodeURIComponent(CFG.apiKey)}` : "";
async function api(path, opt) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(BASE() + path + (path.includes("?") ? "&" : "?") + Q(), Object.assign({ signal: ctl.signal, headers: { "Content-Type": "application/json" } }, opt));
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, j };
  } finally { clearTimeout(to); }
}
let pushT = 0, busy = false;
function schedulePush() { clearTimeout(pushT); pushT = setTimeout(() => sync("push"), 4000); }
function why(e, r) {
  if (!navigator.onLine) return "مفيش نت — كل حاجة بتتحفظ على الجهاز وهتتزامن لوحدها";
  if (e && e.name === "AbortError") return "السيرفر اتأخر في الرد — هحاول تاني";
  if (r && r.status === 403) return "السيرفر رفض الطلب (صلاحيات) — التقدّم محفوظ على الجهاز";
  if (r && r.status === 429) return "ضغط على السيرفر — هحاول بعد شوية";
  if (r) return `السيرفر رد بخطأ ${r.status} — التقدّم محفوظ على الجهاز`;
  return "مش قادر أوصل للسيرفر — التقدّم محفوظ على الجهاز";
}
async function pushAll() {
  let ids = EV.filter(e => UPQ.has(e[0])).sort(evCmp);
  while (ids.length) {
    const batch = ids.slice(0, 250); ids = ids.slice(250);
    const docId = `${DEV}_${batch[0][0].split(".")[1]}_${batch[batch.length - 1][0].split(".")[1]}`;
    const body = { fields: { t: { integerValue: String(Date.now()) }, n: { integerValue: String(batch.length) }, dev: { stringValue: DEV }, d: { stringValue: JSON.stringify(batch) } } };
    const r = await api(`/u/${SKEY}/ev?documentId=${docId}`, { method: "POST", body: JSON.stringify(body) });
    if (!(r.ok || r.status === 409)) throw { r };
    batch.forEach(e => UPQ.delete(e[0])); SEEN.add(docId); saveMeta();
  }
}
function takeDoc(doc) {
  const name = doc.name.split("/").pop(); if (SEEN.has(name) && !doc.force) return 0;
  let evs = []; try { evs = JSON.parse(doc.fields.d.stringValue); } catch (e) { }
  SEEN.add(name); return mergeEvents(evs);
}
async function pullNew() {
  let since = Math.max(0, (META.pull || 0) - 3600000), added = 0, guard = 0;
  while (guard++ < 40) {
    const q = { structuredQuery: { from: [{ collectionId: "ev" }], where: { fieldFilter: { field: { fieldPath: "t" }, op: "GREATER_THAN", value: { integerValue: String(since) } } }, orderBy: [{ field: { fieldPath: "t" }, direction: "ASCENDING" }], limit: 200 } };
    const r = await api(`/u/${SKEY}:runQuery`, { method: "POST", body: JSON.stringify(q) });
    if (!r.ok) throw { r };
    const docs = (Array.isArray(r.j) ? r.j : []).map(x => x.document).filter(Boolean);
    for (const d of docs) { added += takeDoc(d); const t = +d.fields.t.integerValue; if (t > (META.pull || 0)) META.pull = t; since = Math.max(since, t); }
    if (docs.length < 200) break;
  }
  return added;
}
async function heal() {
  /* full reconciliation: every cloud doc must be known locally, and every local event must exist in the cloud */
  let names = [], cloudN = 0, tok = "", guard = 0;
  do {
    const r = await api(`/u/${SKEY}/ev?pageSize=300${tok ? "&pageToken=" + encodeURIComponent(tok) : ""}`, { method: "GET" });
    if (!r.ok) throw { r };
    (r.j.documents || []).forEach(d => { names.push(d); cloudN += +(d.fields && d.fields.n ? d.fields.n.integerValue : 0); });
    tok = r.j.nextPageToken || "";
  } while (tok && guard++ < 100);
  let added = 0; names.forEach(d => { if (!SEEN.has(d.name.split("/").pop())) added += takeDoc(d); });
  STATUS.cloudN = cloudN;
  const cloudIds = new Set(); names.forEach(d => { try { JSON.parse(d.fields.d.stringValue).forEach(e => cloudIds.add(e[0])); } catch (e) { } });
  const missing = EV.filter(e => !cloudIds.has(e[0]));
  if (missing.length) { missing.forEach(e => UPQ.add(e[0])); await pushAll(); }
  META.heal = Date.now(); saveMeta();
  return added;
}
async function sync(kind) {
  if (!syncReady()) { STATUS.state = "local"; STATUS.msg = "المزامنة لسه متجهزتش — كل حاجة محفوظة على الجهاز"; paintSync(); return; }
  if (busy) return; busy = true;
  STATUS.state = "busy"; paintSync();
  try {
    let added = 0;
    if (kind !== "push") added += await pullNew();
    await pushAll();
    if (kind === "heal" || Date.now() - (META.heal || 0) > 6 * 3600000) added += await heal();
    if (added) { idbPut(EV); mirrorLS(); replay(); refresh(); }
    STATUS.state = "ok"; STATUS.msg = ""; STATUS.at = Date.now(); META.lastSync = STATUS.at; saveMeta();
  } catch (x) { STATUS.state = "err"; STATUS.msg = why(x && x.name ? x : null, x && x.r); }
  busy = false; paintSync();
}
function paintSync() {
  document.querySelectorAll("[data-sync]").forEach(e => {
    const s = STATUS.state, pend = UPQ.size;
    e.className = "chip sync " + s;
    e.title = STATUS.msg || "";
    e.innerHTML = s === "ok" ? `<i></i>متزامن${pend ? ` · ${pend} مستني` : ""}` : s === "busy" ? `<i></i>بيتزامن…` : s === "err" ? `<i></i>محفوظ على الجهاز <small>${esc(STATUS.msg)}</small>` : `<i></i>محفوظ على الجهاز${STATUS.msg ? ` <small>${esc(STATUS.msg)}</small>` : ""}`;
  });
}
addEventListener("online", () => sync());
addEventListener("offline", () => { STATUS.state = "err"; STATUS.msg = why(); paintSync(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); });
setInterval(() => { if (!document.hidden) sync(); }, 60000);
let refresh = () => { };
const personalLink = () => location.origin + location.pathname + "?k=" + SKEY;

/* item srs record: [level, due(min), wrong, correct, flag] */
const R = id => P.s[id] || (P.s[id] = [0, 0, 0, 0, 0]);
const lvl = id => (P.s[id] ? P.s[id][0] : 0);
const known = id => !!P.s[id] && P.s[id][0] > 0;
function grade(id, ok, soft, hes) {
  const r = R(id), t = nowM();
  if (ok) {
    r[3]++;
    if (hes) { r[5] = (r[5] || 0) + 1; if (r[0] === 0) r[0] = 1; r[1] = Math.min(r[1] > t ? r[1] : t + DAY, t + 720); }
    else if (!soft && (r[0] < 2 || r[1] <= t)) { r[0] = Math.min(7, r[0] + 1); r[1] = t + INT[r[0]] * DAY; if (r[5]) r[5]--; }
    else if (r[0] === 0) { r[0] = 1; r[1] = t + DAY; }
  } else { r[2]++; r[0] = r[0] > 2 ? 2 : 1; r[1] = t; }
}
/* ---- response-time model: personal baseline per question type (median of fluent correct answers), scaled by prompt length ---- */
const RTDEF = { rec: 6000, rec_ar: 7000, listen: 7000, tf: 5000, sit: 9000, cloze: 8000, art: 4000, gram: 8000, cloze_t: 13000, gram_t: 12000, prod: 13000, dict: 15000, order: 20000, match: 28000, gen: 10000, story: 12000, ai: 12000 };
const lenF = n => 1 + Math.max(0, n - 40) / 120;
const median = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
function baseRT(k, len) { P.rt = P.rt || {}; const arr = P.rt[k]; const m = arr && arr.length >= 5 ? Math.min(median(arr) * 1.15, (RTDEF[k] || 9000) * 2) : (RTDEF[k] || 9000); return m * lenF(len); }
function pushRT(k, dt, len) { P.rt = P.rt || {}; const a = P.rt[k] || (P.rt[k] = []); a.push(Math.round(dt / lenF(len))); if (a.length > 30) a.shift(); }
let QAWAY = false;
document.addEventListener("visibilitychange", () => { if (document.hidden) QAWAY = true; });
window.addEventListener("blur", () => { QAWAY = true; });
const hesIds = () => learnedIds().filter(i => (P.s[i][5] || 0) > 0);
function tick(ok, hes) {
  P.stats.a++; if (ok) P.stats.c++;
  const d = today(); const dd = P.days[d] || (P.days[d] = { a: 0, c: 0 }); dd.a++; if (ok) dd.c++; if (hes) dd.h = (dd.h || 0) + 1;
  if (P.streak.d !== d) { P.streak.n = P.streak.d === dayOff(1) ? P.streak.n + 1 : 1; P.streak.d = d; }
}
const dueIds = () => { const t = nowM(); return Object.keys(P.s).filter(id => C.items[id] && P.s[id][0] > 0 && P.s[id][1] <= t); };
const flagged = () => Object.keys(P.s).filter(id => C.items[id] && P.s[id][4]);
const learnedIds = () => Object.keys(P.s).filter(id => C.items[id] && P.s[id][0] > 0);
const streakNow = () => (P.streak.d === today() || P.streak.d === dayOff(1)) ? P.streak.n : 0;

/* audio and AI removed: everything runs offline */
const SAMPLE = null;
const audioOK = () => false; const say = () => { }; const sayLines = () => { };

/* ================= nodes, unlocking, skipping ================= */
const NS = id => P.n[id] || (P.n[id] = {});
const isDone = id => !!(P.n[id] && P.n[id].done);
const isSkip = id => !!(P.n[id] && P.n[id].skip);
const passed = id => isDone(id) || isSkip(id);
const courseSeq = () => C.roadmap.flatMap(l => l.nodes).map(n => typeof n === "string" ? n : n.id).filter(id => C.nodes[id]);
const gramSeq = () => C.grammarMap.map(n => typeof n === "string" ? n : n.id).filter(id => C.nodes[id]);
const stepDone = (id, st) => !!(P.n[id] && P.n[id][st]);
function isOpen(id) {
  const node = C.nodes[id]; if (!node) return false;
  if (passed(id)) return true;
  if (node.kind === "gram") { const a = node.after; return !a || passed(a) || stepDone(a, "learn"); }
  if (node.kind === "pack") { const i = C.packs.indexOf(id); if (i === 0) return true; const prev = C.packs[i - 1]; return passed(prev) || stepDone(prev, "prac"); }
  const seq = courseSeq(); const i = seq.indexOf(id);
  return i <= 0 || passed(seq[i - 1]);
}
function nextOpen() { for (const id of courseSeq()) if (!passed(id)) return isOpen(id) ? id : null; return null; }
function unlockedGens() { return Object.keys(C.gens).filter(g => { const a = C.gens[g].after; return passed(a) || stepDone(a, "learn") || stepDone(a, "prac"); }); }
const nodeItems = id => { const n = C.nodes[id]; if (!n) return []; if (n.kind === "review") return n.covers.flatMap(u => C.nodes[u] ? C.nodes[u].items : []); return n.items || []; };
function mastery(id) { const ids = nodeItems(id); if (!ids.length) return 0; return Math.round(ids.reduce((a, i) => a + Math.max(0, Math.min(5, lvl(i)) - (P.s[i] && P.s[i][5] ? 1 : 0)), 0) / (ids.length * 5) * 100); }
function seedSkipped(id) {
  const t = nowM();
  nodeItems(id).forEach(i => { if (!P.s[i] || P.s[i][0] === 0) P.s[i] = [2, t + Math.floor((0.5 + hash01(i) * 6) * DAY), 0, 0, P.s[i] ? P.s[i][4] : 0]; });
}
function markSkip(id, how) { const st = NS(id); st.skip = how; if (how === "test") st.done = 1; seedSkipped(id); }
const nodeKindAr = n => n.kind === "gram" ? "جرامر" : n.kind === "pack" ? "دفتري" : n.kind === "review" ? "مراجعة" : "وحدة";
function nodeStatus(id) { if (isDone(id) && !isSkip(id)) return ["done", "خلصت"]; if (isSkip(id)) return ["skip", P.n[id].skip === "test" ? "عدّيتها باختبار" : "متخطّية"]; if (isOpen(id)) return ["open", "مفتوحة"]; return ["", "مقفولة"]; }

/* ---- warnings: mistakes on basics ---- */
const srcOf = spec => spec.id && C.items[spec.id] ? C.items[spec.id].node : spec.gen ? C.gens[spec.gen].after : spec.story || null;
function track(src, ok) {
  if (!src || !C.nodes[src]) return null;
  const h = P.sk[src] || (P.sk[src] = []); h.push(ok ? 1 : 0); if (h.length > 12) h.shift();
  if (ok) return null;
  const st = P.n[src] || {}, last = h.slice(-8), acc = last.reduce((a, b) => a + b, 0) / last.length;
  if (st.skip) { P.alerts[src] = (P.alerts[src] || 0) + 1; return P.alerts[src] >= 2 ? "strong" : "soft"; }
  if (last.length >= 6 && acc < .55) { P.alerts[src] = Math.max(2, (P.alerts[src] || 0) + 1); return "strong"; }
  return null;
}
function alertHTML(src, level) {
  const n = C.nodes[src]; if (!n || !level) return "";
  const last = (P.sk[src] || []).slice(-8), acc = last.length ? Math.round(last.reduce((a, b) => a + b, 0) / last.length * 100) : 0;
  if (level === "soft") return `<p class="note">دي من «${esc(n.title)}» اللي ${isSkip(src) ? "عدّيتها" : "خدتها قبل كده"}. لو اتكررت هنبّهك تراجعها.</p>`;
  return `<div class="alert"><b>تنبيه: دي حاجة أساسية.</b> غلطت كذا مرة في حاجات من «${esc(n.title)}» (${nodeKindAr(n)})${isSkip(src) ? " اللي عدّيتها" : ""}، ودقتك فيها آخر فترة ${acc}٪. الأحسن تراجعها قبل ما تكمّل.<div class="row" style="margin-top:6px"><button class="btn sm" data-goal="${src}">راجعها دلوقتي</button><button class="btn sm plain" data-dismiss="${src}">مش دلوقتي</button></div></div>`;
}
document.addEventListener("click", e => {
  const g = e.target.closest("[data-goal]"); if (g) { openNode(g.dataset.goal); return; }
  const d = e.target.closest("[data-dismiss]"); if (d) { emit("dis", { s: d.dataset.dismiss }); d.closest(".alert").remove(); }
});
const activeAlerts = () => Object.keys(P.alerts).filter(k => P.alerts[k] >= 2 && C.nodes[k]);
function clearAlert(id) { delete P.alerts[id]; P.sk[id] = []; }

/* ================= question building ================= */
const words = s => s.split(/\s+/).filter(Boolean);
function canType(it, t, noAudio) {
  switch (t) {
    case "rec": case "rec_ar": case "prod": case "tf": case "match": return it.kind !== "d";
    case "listen": case "dict": return it.kind !== "d" && (noAudio ? true : audioOK()) && it.it.length < 70;
    case "cloze": case "cloze_t": return !!it.ans && it.kind !== "d";
    case "order": { if (!it.full) return false; const n = words(it.full).length; return n >= 3 && n <= 12; }
    case "sit": return !!it.sit;
    case "art": return ["il", "lo", "la", "l'"].includes(it.art);
    case "gram": case "gram_t": return it.kind === "d";
  }
  return false;
}
const ALLT = ["rec", "rec_ar", "listen", "dict", "cloze", "cloze_t", "order", "prod", "sit", "tf", "art", "gram", "gram_t", "match"];
function bankSize() { let n = 0; for (const it of Object.values(C.items)) n += ALLT.filter(t => canType(it, t)).length; for (const nd of Object.values(C.nodes)) { if (nd.story) n += nd.story.qs.length; if (nd.culture && nd.culture.qs) n += nd.culture.qs.length; } return n; }
const LADDER = [
  ["rec", "rec_ar", "listen", "tf", "match", "rec"],
  ["rec_ar", "listen", "tf", "sit", "match", "cloze", "art"],
  ["cloze", "sit", "order", "listen", "art", "rec_ar", "tf"],
  ["cloze_t", "order", "prod", "dict", "cloze", "sit"],
  ["prod", "cloze_t", "dict", "order"],
  ["prod", "cloze_t", "dict", "order", "prod"]
];
function pickType(id, L, prefer) {
  const it = C.items[id];
  if (it.kind === "d") return L >= 2 ? (Math.random() < .6 ? "gram_t" : "gram") : "gram";
  const tier = LADDER[Math.max(0, Math.min(5, L))];
  let c = (prefer || tier).filter(t => canType(it, t));
  if (!c.length) c = tier.filter(t => canType(it, t));
  if (!c.length) c = ["rec_ar", "rec"].filter(t => canType(it, t));
  return rnd(c);
}
const TITLE = { rec: "إيه معناها؟", rec_ar: "إزاي تقولها بالإيطالي؟", listen: "اسمع واختار المعنى", dict: "اسمع واكتب", cloze: "كمّل الفراغ", cloze_t: "اكتب الناقص", order: "رتّب الجملة", prod: "اكتبها بالإيطالي", sit: "تقول إيه في الموقف ده؟", tf: "صح ولا غلط؟", match: "وصّل كل كلمة بمعناها", art: "اختار الأداة", gram: "اختار الصح", gram_t: "اكتب الصح", gen: "تمرين", story: "سؤال على القصة", ai: "سؤال جديد" };
function pool(it, n, key, fromIds) {
  const src = (fromIds || []).map(i => C.items[i]).filter(x => x && x.id !== it.id && x.kind !== "d" && x[key]);
  const same = shuf(Object.values(C.items).filter(x => x.g && x.g === it.g && x.id !== it.id && x[key] && x.kind !== "d"));
  const sameNode = shuf(Object.values(C.items).filter(x => x.node === it.node && x.id !== it.id && x[key] && x.kind !== "d"));
  const all = shuf(Object.values(C.items).filter(x => x.id !== it.id && x[key] && x.kind !== "d"));
  const seen = new Set([plain(it[key])]); const out = [];
  for (const x of [...same, ...shuf(src), ...sameNode, ...all]) { const k = plain(x[key]); if (!seen.has(k)) { seen.add(k); out.push(x); } if (out.length >= n) break; }
  return out;
}

/* ================= chrome ================= */
let view = "home";
let LOC = { page: "home" }, SIDEOPEN = null, SIDETAB = null, SIDELV = {};
const PAGES = { home: "الرئيسية", prog: "تقدّمي", words: "كلماتي", flags: "المحفوظ", search: "قاموس الكورس", write: "اكتب وأنا أصحّح", ai: "أسئلة جديدة", place: "تحديد المستوى" };
const stepName = (id, k) => { const n = C.nodes[id], s = n && stepsOf(n).find(x => x.k === k); return s ? s.t : ""; };
function levelOf(id) { for (const l of C.roadmap) if (l.nodes.some(n => (typeof n === "string" ? n : n.id) === id)) return l.lvl; const n = C.nodes[id]; return n ? (n.kind === "gram" ? "الجرامر" : n.kind === "pack" ? "دفتري" : "") : ""; }
function nav(cur, extra) {
  if (cur) LOC = { page: cur };
  queueMicrotask(renderSide);
  let bc = `<button data-nav="home">الرئيسية</button>`;
  if (LOC.page && LOC.page !== "home" && PAGES[LOC.page]) bc += `<span class="sep">‹</span>` + (extra ? `<button data-nav="${LOC.page}">${PAGES[LOC.page]}</button>` : `<span class="here">${PAGES[LOC.page]}</span>`);
  if (LOC.node && C.nodes[LOC.node]) {
    const n = C.nodes[LOC.node], sub = LOC.step || extra;
    bc += `<span class="sep">‹</span><span class="small">${esc(levelOf(LOC.node))}</span><span class="sep">‹</span>` + (sub ? `<button data-node="${LOC.node}"><span class="it">${esc(n.title)}</span></button>` : `<span class="here it">${esc(n.title)}</span>`);
    if (LOC.step) bc += `<span class="sep">‹</span>` + (extra ? `<button data-step="${LOC.node}|${LOC.step}">${esc(stepName(LOC.node, LOC.step))}</button>` : `<span class="here">${esc(stepName(LOC.node, LOC.step))}</span>`);
  }
  if (extra) bc += `<span class="sep">‹</span><span class="here">${esc(extra)}</span>`;
  const td = (P.days[today()] || { a: 0 }).a, goal = P.set.goal || 60;
  return `<div class="topbar"><button class="btn sm plain menuBtn" data-menu>☰ القايمة</button><div class="bc">${bc}</div><span class="chip sync" data-sync></span><span class="chip">مستحق <b>${dueIds().length}</b></span><span class="chip">النهارده <b>${td}/${goal}</b></span><span class="chip">ورا بعض <b>${streakNow()}</b> يوم</span></div>`;
}
function bindNav() { }
function crumb() { return ""; }
function bindBack(fn) { const b = $("#bk"); if (b) b.onclick = fn || home; }
const closeMenu = () => document.body.classList.remove("mopen");
function goPage(p) { ({ home, prog: progressView, words: () => wordsView(), flags: flagsView, search: () => searchView(), review, write: writeView, ai: aiQuiz, place: () => placement() })[p](); }
function goStep(id, k) { SIDEOPEN = null; if (!isOpen(id)) return skipModal(id); runStep(id, k); }
document.addEventListener("click", e => {
  const t = e.target.closest("[data-nav],[data-node],[data-step],[data-menu],[data-sn],[data-skip],[data-stab]");
  if (!t) return;
  if (t.dataset.menu !== undefined) { document.body.classList.toggle("mopen"); return; }
  if (t.dataset.sn) { SIDEOPEN = (SIDEOPEN || LOC.node) === t.dataset.sn ? "-" : t.dataset.sn; renderSide(); return; }
  if (t.dataset.stab) { SIDETAB = t.dataset.stab; renderSide(); return; }
  closeMenu();
  if (t.dataset.nav) return goPage(t.dataset.nav);
  if (t.dataset.node) { SIDEOPEN = null; return openNode(t.dataset.node); }
  if (t.dataset.step) { const [id, k] = t.dataset.step.split("|"); return goStep(id, k); }
  if (t.dataset.skip) return skipModal(t.dataset.skip);
});
document.addEventListener("DOMContentLoaded", () => { const s = $("#scrim"); if (s) s.onclick = closeMenu; });
{ const s = document.getElementById("scrim"); if (s) s.onclick = closeMenu; }
function sideNode(n, num) {
  const id = typeof n === "string" ? n : n.id, node = C.nodes[id];
  if (!node) return `<div class="sn soon"><span class="dot"></span><span class="it">${num}. ${esc(n.title)}</span><span class="pc">قريبًا</span></div>`;
  const [cls] = nodeStatus(id), al = P.alerts[id] >= 2, openId = SIDEOPEN === "-" ? null : (SIDEOPEN || LOC.node), open = openId === id;
  let h = `<button class="sn ${LOC.node === id ? "cur" : ""}" data-sn="${id}" aria-expanded="${open}" title="${esc(node.ar)}"><span class="dot ${al ? "alert" : cls}"></span><span class="it">${num}. ${esc(node.title)}</span><span class="pc">${mastery(id)}٪</span></button>`;
  if (open) {
    h += `<div class="ssl">`;
    if (!isOpen(id)) h += `<span class="small" style="padding:4px 8px">${esc(node.ar)}</span><button class="ss" data-skip="${id}"><i>↷</i>مقفولة — اتخطّاها</button>`;
    else { h += `<button class="ss ${LOC.node === id && !LOC.step ? "cur" : ""}" data-node="${id}"><i>⌂</i>صفحة ال${nodeKindAr(node)}</button>`; stepsOf(node).forEach(st => h += `<button class="ss ${LOC.node === id && LOC.step === st.k ? "cur" : ""}" data-step="${id}|${st.k}"><i>${P.n[id] && P.n[id][st.k] ? "✓" : "·"}</i>${esc(st.t)}</button>`); }
    h += `</div>`;
  }
  return h;
}
function renderSide() {
  const s = $("#side"); if (!s) return; const sc = s.scrollTop;
  const due = dueIds().length, fl = flagged().length;
  const cur = LOC.node && C.nodes[LOC.node];
  const tab = SIDETAB || (cur ? (cur.kind === "gram" ? "gram" : cur.kind === "pack" ? "note" : "course") : "course");
  const L = (k, t, b) => `<button class="sl" data-nav="${k}" aria-current="${LOC.page === k && !LOC.node}"><span>${t}</span>${b != null ? `<b class="${b ? "" : "z"}">${b}</b>` : ""}</button>`;
  let h = `<div class="sbhead"><span class="logo">Andiamo<b>!</b></span><button class="sbx" data-menu aria-label="اقفل القايمة">✕</button></div>
  <div class="sblinks">${L("home", "الرئيسية وخطة النهارده")}${L("review", "مراجعة المستحق", due)}${L("prog", "تقدّمي")}${L("words", "كلماتي")}${L("flags", "المحفوظ", fl)}</div>
  <form id="sbf"><input class="sbsearch" id="sbq" placeholder="دوّر على كلمة في الكورس كله…" autocomplete="off"></form>
  <div class="sbtabs">${[["course", "المنهج"], ["gram", "الجرامر"], ["note", "دفتري"]].map(([k, t]) => `<button data-stab="${k}" aria-pressed="${tab === k}">${t}</button>`).join("")}</div>`;
  if (tab === "course") C.roadmap.forEach(lv => {
    const ids = lv.nodes.map(n => typeof n === "string" ? n : n.id);
    const isOpenLv = SIDELV[lv.lvl] != null ? SIDELV[lv.lvl] : (ids.includes(LOC.node) || ids.includes(nextOpen()) || lv.lvl === "A1");
    h += `<details class="lv" data-lv="${lv.lvl}"${isOpenLv ? " open" : ""}><summary><span>${lv.lvl} · ${esc(lv.ar)}</span><span>${ids.filter(passed).length}/${ids.length}</span></summary>${lv.nodes.map((n, i) => sideNode(n, i + 1)).join("")}</details>`;
  });
  else if (tab === "gram") h += C.grammarMap.map((n, i) => sideNode(n, "G" + (i + 1))).join("");
  else h += C.packs.map((n, i) => sideNode(n, i + 1)).join("");
  h += `<div class="sbset"><div class="chip sync" data-sync style="white-space:normal"></div><button class="sl" id="sbSet"><span>المزامنة والنسخ الاحتياطي</span></button></div>`;
  s.innerHTML = h; s.scrollTop = sc; paintSync();
  $("#sbSet").onclick = () => { closeMenu(); settingsView(); };
  s.querySelectorAll("details.lv").forEach(d => d.ontoggle = () => { SIDELV[d.dataset.lv] = d.open; });
  $("#sbf").onsubmit = e => { e.preventDefault(); closeMenu(); searchView($("#sbq").value); };
}
function stepMenu(id) {
  const node = C.nodes[id]; if (!node) return; if (!isOpen(id)) return skipModal(id);
  const m = modal(`<p class="small" style="margin:0">${nodeKindAr(node)} · ${esc(levelOf(id))} · إتقان ${mastery(id)}٪</p><h2 class="it">${esc(node.title)}</h2><p class="mute" style="margin:2px 0 0">${esc(node.ar)}</p><div class="menu"><button data-node="${id}"><i>⌂</i><span><b>صفحة ال${nodeKindAr(node)}</b><br><span class="small">كل الخطوات والإحصائيات</span></span></button>${stepsOf(node).map((s, i) => `<button data-step="${id}|${s.k}"><i>${P.n[id] && P.n[id][s.k] ? "✓" : i + 1}</i><span><b>${esc(s.t)}</b><br><span class="small">${esc(s.s)}</span></span></button>`).join("")}</div><div class="row" style="margin-top:10px"><button class="btn sm plain" data-x>إلغاء</button></div>`);
  m.addEventListener("click", e => { if (e.target.closest("[data-node],[data-step],[data-x]")) m.remove(); });
}
function modal(html) { const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div class="card">${html}</div>`; m.onclick = e => { if (e.target === m) m.remove(); }; document.body.appendChild(m); return m; }

/* ================= home ================= */
let homeTab = "course";
function home() {
  view = "home"; scrollTo(0, 0);
  const due = dueIds().length, nx = nextOpen(), fl = flagged().length, L = learnedIds().length, al = activeAlerts();
  const mast = learnedIds().filter(i => lvl(i) >= 4).length;
  const d7 = [0, 1, 2, 3, 4, 5, 6].map(k => P.days[dayOff(k)] || { a: 0, c: 0 }); const a7 = d7.reduce((s, d) => s + d.a, 0), c7 = d7.reduce((s, d) => s + d.c, 0);
  const nxNode = nx && C.nodes[nx];
  let h = nav("home");
  if (!P.placed && !Object.keys(P.n).length) h += `<section class="card" style="border-color:var(--acc)"><div class="grid2"><div><h2>عارف حاجات قبل كده؟ ماتبداش من الصفر.</h2><p class="mute">اختبار تحديد مستوى (حوالي ٤٥ سؤال، ١٠ دقايق): ٣ أسئلة على كل وحدة وكل درس جرامر. اللي تجاوب أسئلته صح بيتعلّم «عدّيته»، وكلماته بتدخل المراجعة عشان نتأكد إنك فعلًا عارفه. وتقدر كمان تتخطّى أي مرحلة بإيدك من الخريطة.</p></div><div class="row" style="align-self:center"><button class="btn" id="place">ابدأ تحديد المستوى</button><button class="btn plain" id="noplace">هبدأ من الأول</button></div></div></section>`;
  h += `<div class="grid2"><div>`;
  h += planCard();
  if (al.length) h += `<section class="card"><h3>محتاج تراجع دول</h3><p class="small">غلطت فيهم كذا مرة أو دقتك فيهم نزلت.</p><div class="row">${al.map(id => `<button class="btn sm ghost" data-goal="${id}">${esc(C.nodes[id].title)}</button>`).join("")}</div></section>`;
  h += `<div class="row" style="gap:6px;margin:6px 0 8px">${[["course", "المنهج"], ["gram", "الجرامر"], ["note", "دفتري (تعابيرك)"]].map(([k, t]) => `<button class="btn sm ${homeTab === k ? "" : "plain"}" data-tab="${k}">${t}</button>`).join("")}</div>`;
  h += `<section class="card" style="padding-top:6px">`;
  if (homeTab === "course") C.roadmap.forEach(lv => { h += `<div class="sec"><h2>${lv.lvl}</h2><span class="small">${esc(lv.ar)}</span></div>` + mapTable(lv.nodes.map((n, i) => [n, i + 1])); });
  else if (homeTab === "gram") h += `<p class="small">الجرامر لوحده ومتدرّج. كل درس بيتفتح مع الوحدة المرتبطة بيه، أو اتخطّى لو عارفه.</p>` + mapTable(C.grammarMap.map((n, i) => [n, "G" + (i + 1)]));
  else h += `<p class="small">كل التعابير اللي في كراستك. المجموعة بتتفتح لما تخلّص تمرين اللي قبلها، أو اتخطّاها.</p>` + mapTable(C.packs.map((n, i) => [n, i + 1]));
  h += `</section></div><div>`;
  h += `<section class="card"><div class="grid3"><div class="stat acc"><b>${fmt(L)}</b><span>كلمة وتعبير اتعلمتهم</span></div><div class="stat"><b>${fmt(mast)}</b><span>متقنين (مستوى ٤+)</span></div><div class="stat"><b>${a7 ? Math.round(c7 / a7 * 100) + "٪" : "—"}</b><span>دقتك آخر ٧ أيام</span></div><div class="stat"><b>${fmt(a7)}</b><span>سؤال حليته الأسبوع ده</span></div></div><p class="small" style="margin:10px 0 0">بنك الأسئلة: <b>${fmt(bankSize())}</b> سؤال ثابت + تمارين أرقام وساعة وتصريف بتتولّد بلا حدود.</p><div class="row" style="margin-top:8px"><button class="btn sm plain" id="toProg">تفاصيل تقدّمي</button></div></section>`;
  h += `<section class="card"><h3 style="margin-bottom:8px">تدريب</h3><div class="row" style="flex-direction:column;align-items:stretch">
   <button class="btn plain" id="qEnd"${L ? "" : " disabled"}>تدريب مالوش آخر (كل اللي اتعلمته)</button>
   <button class="btn plain" id="qSheet"${L ? "" : " disabled"}>ورقة تمرين عامة (٣٠ سؤال)</button>
   <button class="btn plain" id="qFlag"${fl ? "" : " disabled"}>المحفوظ: اللي بيقفوا معايا (${fl})</button>
   ${SAMPLE ? `<button class="btn plain" id="qWrite"${L ? "" : " disabled"}>اكتب وأنا أصحّح (ذكاء اصطناعي)</button><button class="btn plain" id="qAI"${L > 7 ? "" : " disabled"}>أسئلة جديدة خالص من كلماتك</button>` : ""}
   <button class="btn plain" id="place2">اختبار تحديد مستوى / تخطّي</button></div></section>`;
  h += `<p class="small">جهاز: ${esc(DEV)} · ${fmt(EV.length)} إجابة وحدث محفوظين</p></div></div>`;
  app.innerHTML = h; paintSync(); bindNav();
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  bindPlan();
  on("#qEnd", endless); on("#qSheet", () => worksheet({ title: "ورقة تمرين عامة", ids: learnedIds(), gens: unlockedGens(), n: 30, back: home })); on("#qFlag", flagsView); on("#qWrite", writeView); on("#qAI", aiQuiz);
  on("#toProg", progressView); on("#place", () => placement()); on("#place2", () => placement()); on("#noplace", () => { emit("set", { k: "placed", v: 1 }); home(); });
  app.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { homeTab = b.dataset.tab; home(); });
  app.querySelectorAll("tr[data-id]").forEach(r => r.onclick = () => stepMenu(r.dataset.id));
}
function firstUndone(id) { const n = C.nodes[id]; if (!n) return null; const st = P.n[id] || {}; const s = stepsOf(n).find(x => !st[x.k]); return s ? s.k : "test"; }
let PLAN = [];
function planCard() {
  const due = dueIds().length, hz = hesIds().length, td = P.days[today()] || { a: 0, c: 0 }, goal = P.set.goal || 60;
  PLAN = [];
  if (due) PLAN.push({ t: `راجع ${fmt(Math.min(due, 40))} حاجة مستحقة`, s: "دي اللي قرّبت تتنسي — أهم حاجة في اليوم", go: () => review(), b: "سؤال سؤال", go2: () => worksheet({ title: "ورقة مراجعة", ids: dueIds(), n: 30, back: home }), b2: "ورقة" });
  else if (learnedIds().length) PLAN.push({ t: "مفيش مراجعة مستحقة", s: "برافو. المراجعة الجاية هتظهر لوحدها", ok: 1 });
  if (hz) PLAN.push({ t: `ثبّت ${fmt(hz)} حاجة بتتردد فيها`, s: "جاوبتهم صح بس ببطء أو بعد ما خرجت من الصفحة", go: () => session({ title: "اللي بتتردد فيها", mode: "review", ids: shuf(hesIds()).slice(0, 30), back: home, onDone: S => resultView(S, { title: "اللي بتتردد فيها", back: home }) }), b: "يلا" });
  activeAlerts().slice(0, 3).forEach(id => PLAN.push({ t: `راجع «${C.nodes[id].title}»`, s: "غلطت فيها في حاجات أساسية", go: () => stepMenu(id), b: "افتح" }));
  const L = P.last && C.nodes[P.last.node] && isOpen(P.last.node) ? P.last : null;
  if (L) PLAN.push({ t: `كمّل من مكانك: ${C.nodes[L.node].title} ‹ ${stepName(L.node, L.step)}`, s: "آخر حاجة كنت فيها", go: () => goStep(L.node, L.step), b: "كمّل" });
  const cand = [P.last && P.last.node, nextOpen()].filter(x => x && C.nodes[x] && isOpen(x) && !passed(x));
  const nx = cand[0];
  if (nx) { const k = firstUndone(nx); if (!(L && L.node === nx && L.step === k)) PLAN.push({ t: `الخطوة الجاية: ${C.nodes[nx].title} ‹ ${stepName(nx, k)}`, s: C.nodes[nx].ar, go: () => goStep(nx, k), b: "ابدأ" }); const g = C.nodes[nx].gram; if (g && C.nodes[g] && isOpen(g) && !passed(g)) PLAN.push({ t: `جرامر الوحدة: ${C.nodes[g].title}`, s: C.nodes[g].ar, go: () => stepMenu(g), b: "افتح" }); }
  if (learnedIds().length > 10) PLAN.push({ t: "ورقة تمرين عامة (٣٠ سؤال)", s: "كل اللي اتعلمته متلخبط — تقدر تنسخها وتحلها على ورق", go: () => worksheet({ title: "ورقة تمرين عامة", ids: learnedIds(), gens: unlockedGens(), n: 30, back: home }), b: "افتح" });
  const pct = Math.min(100, Math.round(td.a / goal * 100));
  return `<section class="card"><div class="row" style="justify-content:space-between;align-items:flex-end"><div><p class="small" style="margin:0">مدرّسك بيقترح</p><h1>خطة النهارده</h1></div><div style="min-width:220px"><div class="row" style="justify-content:space-between"><span class="small">هدف اليوم: ${td.a}/${goal} سؤال</span><span class="small">${[30, 60, 100, 150].map(g => `<button class="flag" data-goal-n="${g}" aria-pressed="${goal === g}">${g}</button>`).join(" ")}</span></div><div class="meter" style="margin-top:4px"><i style="width:${pct}%"></i></div></div></div>
  <ol class="plan">${PLAN.map((p, i) => `<li class="${p.ok ? "ok" : ""}"><span class="k">${p.ok ? "✓" : i + 1}</span><span><b>${esc(p.t)}</b><br><span class="small">${esc(p.s || "")}</span></span><span class="row">${p.go2 ? `<button class="btn sm ghost" data-p2="${i}">${p.b2}</button>` : ""}${p.go ? `<button class="btn sm" data-p="${i}">${p.b}</button>` : ""}</span></li>`).join("")}</ol></section>`;
}
function bindPlan() {
  app.querySelectorAll("[data-p]").forEach(b => b.onclick = () => PLAN[+b.dataset.p].go());
  app.querySelectorAll("[data-p2]").forEach(b => b.onclick = () => PLAN[+b.dataset.p2].go2());
  app.querySelectorAll("[data-goal-n]").forEach(b => b.onclick = () => { emit("set", { k: "goal", v: +b.dataset.goalN }); home(); });
}
function searchView(q) {
  view = "search"; scrollTo(0, 0);
  const f = (q || "").trim().toLowerCase(), fn = norm(f);
  const res = f ? Object.values(C.items).filter(it => { const hay = (it.it + " " + (it.full || "") + " " + it.ar + " " + (it.exAr || "")).toLowerCase(); return hay.includes(f) || (fn && norm(it.it + " " + (it.full || "")).includes(fn)); }).slice(0, 150) : [];
  let h = nav("search") + `<section class="card"><h1>قاموس الكورس</h1><p class="mute">دوّر في كل كلمات وتعابير وتدريبات الكورس، حتى اللي لسه ماوصلتلهاش.</p><form id="sf" class="row"><input id="sq" class="sbsearch" style="flex:1;font-size:16px;min-height:44px" value="${esc(q || "")}" placeholder="مثلًا: ci vuole، قطر، dello…"><button class="btn">دوّر</button></form>`;
  if (f) h += `<p class="small">${res.length} نتيجة</p><div class="scroll"><table class="tbl"><thead><tr><th></th><th>بالإيطالي</th><th>المعنى</th><th>فين في الكورس</th><th>مستواك</th><th></th></tr></thead><tbody>${res.map(it => { const n = C.nodes[it.node]; return `<tr><td>${spk(it.full || it.it)}</td><td><span class="it">${esc(it.kind === "d" ? it.full : it.it)}</span>${it.full && it.kind !== "d" ? `<br><span class="small" dir="ltr">${esc(it.full)}</span>` : ""}</td><td>${esc(it.kind === "d" ? it.exAr || "" : it.ar)}</td><td>${n ? `<button class="flag" data-node="${it.node}">${esc(n.title)}</button>` : ""}</td><td>${known(it.id) ? `<div class="meter" style="width:60px"><i style="width:${Math.min(5, lvl(it.id)) / 5 * 100}%"></i></div>` : `<span class="small">لسه</span>`}</td><td><button class="flag" data-f="${it.id}" aria-pressed="${!!(P.s[it.id] && P.s[it.id][4])}">احفظها</button></td></tr>`; }).join("")}</tbody></table></div>`;
  h += `</section>`;
  app.innerHTML = h;
  $("#sf").onsubmit = e => { e.preventDefault(); searchView($("#sq").value); };
  app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { const i = b.dataset.f, v = !(P.s[i] && P.s[i][4]); if (v) emit("seed", { ids: [i] }); emit("f", { i, v }); b.setAttribute("aria-pressed", v); });
  if (!f) $("#sq").focus();
}
function mapTable(rows) {
  let h = `<table class="tbl stack"><thead><tr><th>#</th><th>المرحلة</th><th>الحالة</th><th>الإتقان</th></tr></thead><tbody>`;
  rows.forEach(([n, num]) => {
    const id = typeof n === "string" ? n : n.id, node = C.nodes[id];
    if (!node) { h += `<tr class="soonrow"><td class="n">${num}</td><td><span class="it">${esc(n.title)}</span> <span class="small">${esc(n.ar)}</span></td><td><span class="st">قريبًا</span></td><td class="m"></td></tr>`; return; }
    const [cls, t] = nodeStatus(id), m = mastery(id);
    h += `<tr class="click" data-id="${id}"><td class="n">${num}</td><td><span class="it">${esc(node.title)}</span><br><span class="small">${esc(node.ar)}</span>${P.alerts[id] >= 2 ? ` <span class="st skip">محتاج مراجعة</span>` : ""}</td><td><span class="st ${cls}">${t}</span></td><td class="m"><div class="meter"><i style="width:${m}%"></i></div><span class="small">${m}٪</span></td></tr>`;
  });
  return h + `</tbody></table>`;
}

/* ================= node page ================= */
function stepsOf(node) {
  const n = nodeItems(node.id).length;
  if (node.kind === "unit") return [
    { k: "learn", t: "صفحة المذاكرة", s: `${n} كلمة وتعبير في جدول واحد بالأمثلة` },
    { k: "prac", t: "تمرين تفاعلي", s: "كل كلمة لازم تجاوبها صح مرتين، والتانية أصعب" },
    { k: "sheet", t: "ورقة تمرين", s: "٣٠ سؤال في صفحة واحدة، تقدر تنسخها وتحلها على ورق" },
    { k: "story", t: "القصة: " + node.story.title, s: "اقرا واسمع ودوس على أي جملة للترجمة" },
    { k: "cult", t: "إيطاليا: " + node.culture.title, s: "معلومة حقيقية + سؤالين" },
    { k: "test", t: "اختبار الوحدة", s: "٨٠٪ بتقفل الوحدة وتفتح اللي بعدها" }];
  if (node.kind === "review") return [
    { k: "prac", t: "مراجعة كل اللي فات", s: `${n} كلمة، كل واحدة مرة، والغلط بيرجع` },
    { k: "sheet", t: "ورقة مراجعة", s: "٤٠ سؤال في صفحة واحدة" },
    { k: "test", t: "الاختبار الكبير", s: "٣٠ سؤال، لازم ٨٠٪" }];
  if (node.kind === "gram") return [
    { k: "learn", t: "الشرح", s: "علّم على أي جزء مش واضح" },
    { k: "prac", t: "تمرين تفاعلي", s: "تدريبات + تمارين متولّدة" },
    { k: "sheet", t: "ورقة تمرين", s: "كل التدريبات في صفحة واحدة" },
    { k: "test", t: "اختبار القاعدة", s: "لازم ٨٠٪" }];
  return [
    { k: "learn", t: "صفحة المذاكرة", s: `${n} تعبير من كراستك` },
    { k: "prac", t: "تمرين تفاعلي", s: "كل تعبير صح مرتين" },
    { k: "sheet", t: "ورقة تمرين", s: "صفحة واحدة" },
    { k: "test", t: "اختبار", s: "لازم ٨٠٪" }];
}
function openNode(id) {
  const node = C.nodes[id]; if (!node) return;
  if (!isOpen(id)) return skipModal(id);
  view = "node"; scrollTo(0, 0); LOC = { node: id };
  const st = P.n[id] || {}, steps = stepsOf(node), m = mastery(id), [cls, stt] = nodeStatus(id);
  const last = (P.sk[id] || []).slice(-8), acc = last.length ? Math.round(last.reduce((a, b) => a + b, 0) / last.length * 100) : null;
  let h = nav("") + crumb("الرئيسية");
  h += `<div class="grid2"><div><section class="card"><p class="small" style="margin:0">${nodeKindAr(node)} · ${esc(node.lvl || "A1")} · <span class="st ${cls}">${stt}</span></p><h1 class="it" style="font-size:clamp(28px,4.5vw,40px)">${esc(node.title)}</h1><p style="margin:2px 0 6px">${esc(node.ar)}</p>${node.intro ? `<p class="mute" style="margin:0">${rich(node.intro)}</p>` : ""}${P.alerts[id] >= 2 ? alertHTML(id, "strong") : ""}</section>`;
  h += `<section class="card" style="padding:6px 14px"><table class="tbl"><tbody>`;
  steps.forEach((s, i) => { h += `<tr class="click" data-k="${s.k}"><td class="n">${st[s.k] ? `<span class="y">✓</span>` : i + 1}</td><td><b>${esc(s.t)}</b><br><span class="small">${esc(s.s)}${s.k === "test" && st.test ? ` · أحسن نتيجة ${st.test}٪` : ""}${s.k === "sheet" && st.sheet ? ` · آخر نتيجة ${st.sheetSc || 0}٪` : ""}</span></td><td style="text-align:end"><span class="btn sm ${st[s.k] ? "plain" : ""}">${st[s.k] ? "تاني" : "ابدأ"}</span></td></tr>`; });
  h += `</tbody></table><p class="small">الترتيب مقترح بس. تقدر تبدأ بأي خطوة، والاختبار هو اللي بيقفل المرحلة.</p></section></div>`;
  h += `<div><section class="card"><div class="grid3"><div class="stat acc"><b>${m}٪</b><span>إتقان الكلمات</span></div><div class="stat"><b>${st.test ? st.test + "٪" : "—"}</b><span>أحسن اختبار</span></div><div class="stat ${acc != null && acc < 60 ? "red" : ""}"><b>${acc != null ? acc + "٪" : "—"}</b><span>دقتك آخر ٨ أسئلة</span></div></div></section>`;
  if (node.gram && C.nodes[node.gram]) h += `<section class="card"><h3>الجرامر المرتبط</h3><p class="mute" style="margin:4px 0 8px">${esc(C.nodes[node.gram].title)} — ${esc(C.nodes[node.gram].ar)}</p><button class="btn sm ghost" data-goal="${node.gram}">افتح الدرس</button></section>`;
  if (!passed(id)) h += `<section class="card"><h3>عارفها قبل كده؟</h3><p class="small">اختبار تخطّي قصير. لو عدّيته المرحلة بتتقفل وكلماتها بتدخل المراجعة.</p><button class="btn sm plain" id="skipT">اختبار تخطّي</button></section>`;
  h += `</div></div>`;
  app.innerHTML = h; bindBack();
  app.querySelectorAll("tr[data-k]").forEach(r => r.onclick = () => runStep(id, r.dataset.k));
  const sk = $("#skipT"); if (sk) sk.onclick = () => placement([id]);
}
function markStep(id, k, val) { emit("st", { n: id, k, v: val === undefined ? 1 : val }); }
function runStep(id, k) {
  const node = C.nodes[id], back = () => openNode(id), ids = nodeItems(id);
  LOC = { node: id, step: k }; if (!P.last || P.last.node !== id || P.last.step !== k) emit("last", { n: id, k });
  if (k === "learn" && node.kind === "gram") return grammarLesson(id);
  if (k === "learn") return studySheet(id);
  if (k === "prac") {
    if (node.kind === "review") return session({ title: node.title, mode: "review", ids: shuf(ids), back, onDone: () => { markStep(id, "prac"); back(); } });
    if (node.kind === "gram") return session({ title: node.title, mode: "gram", ids, gens: node.gens || [], back, onDone: () => { markStep(id, "prac"); back(); } });
    return session({ title: node.title, mode: "practice", ids, back, onDone: () => { markStep(id, "prac"); back(); } });
  }
  if (k === "sheet") return worksheet({ title: "ورقة تمرين: " + node.title, ids, gens: node.gens || [], story: node.story ? id : null, n: node.kind === "review" ? 40 : 30, back, onDone: sc => { markStep(id, "sheet"); markStep(id, "sheetSc", sc); if (sc >= 80) emit("clr", { n: id }); } });
  if (k === "story") return storyView(id);
  if (k === "cult") return cultureView(id);
  if (k === "test") return testFor(id);
}
function skipModal(id) {
  const node = C.nodes[id];
  let between = [];
  if (node.kind === "gram" || node.kind === "pack") between = [id];
  else { const seq = courseSeq(); const i = seq.indexOf(id); for (let j = 0; j <= i; j++) if (!passed(seq[j])) between.push(seq[j]); }
  between = between.filter(x => C.nodes[x].kind !== "review" || x === id);
  const m = modal(`<h2>«${esc(node.title)}» لسه مقفولة</h2><p class="mute">عشان توصلها هتتخطّى: ${between.map(x => "«" + esc(C.nodes[x].title) + "»").join("، ")}.</p>
  <p class="small">اختبار التخطّي: ٣ أسئلة على كل مرحلة. اللي تعدّيه بيتقفل، واللي تقع فيه بيفضل مفتوح ليك تذاكره. ولو اتخطّيت من غير اختبار، كلمات المراحل دي هتدخل مراجعتك، ولو غلطت في حاجة أساسية منها البرنامج هينبّهك ترجع لها.</p>
  <div class="row"><button class="btn" id="mT">اختبار تخطّي (${between.length * 3} سؤال)</button><button class="btn plain" id="mF">اتخطّى من غير اختبار</button><button class="btn plain" id="mC">إلغاء</button></div>`);
  m.querySelector("#mT").onclick = () => { m.remove(); placement(between, id); };
  m.querySelector("#mF").onclick = () => { between.forEach(x => emit("skip", { n: x, how: "free" })); m.remove(); openNode(id); };
  m.querySelector("#mC").onclick = () => m.remove();
}

/* ================= study sheet (dense learning page) ================= */
function studySheet(id) {
  const node = C.nodes[id], ids = nodeItems(id); view = "study"; scrollTo(0, 0);
  let cover = "";
  const draw = () => {
    let h = nav("") + crumb(node.title) + `<section class="card"><div class="row" style="justify-content:space-between"><div><h1 class="it">${esc(node.title)}</h1><p class="mute" style="margin:2px 0 0">صفحة المذاكرة: ${ids.length} كلمة وتعبير. اقرا، اسمع، وبعدين غطّي عمود واختبر نفسك.</p></div>
    <div class="row"><button class="btn sm ${cover === "" ? "" : "plain"}" data-c="">كله ظاهر</button><button class="btn sm ${cover === "ar" ? "" : "plain"}" data-c="ar">غطّي العربي</button><button class="btn sm ${cover === "it" ? "" : "plain"}" data-c="it">غطّي الإيطالي</button></div></div>`;
    if (node.pills && node.pills.length) h += `<div class="grid2" style="margin-top:10px">${node.pills.map(p => `<div class="pillbox"><b>حبّة جرامر: ${esc(p.t)}</b>${rich(p.b)}</div>`).join("")}</div>`;
    h += `</section><section class="card ${cover ? "cov" : ""}" style="padding:6px 10px"><div class="scroll"><table class="tbl sheet"><thead><tr><th>#</th><th>بالإيطالي</th><th></th><th>المعنى</th><th>مثال</th><th></th></tr></thead><tbody>`;
    ids.forEach((i, k) => {
      const it = C.items[i]; const f = P.s[i] && P.s[i][4];
      const itCell = `<span class="it">${esc(it.it)}</span>${it.art ? `<span class="tag" dir="ltr">${esc(it.art)}</span>` : ""}${it.pl ? `<span class="tag" dir="ltr">pl. ${esc(it.pl)}</span>` : ""}`;
      h += `<tr><td class="n">${k + 1}</td><td class="w ${cover === "it" ? "cv" : ""}">${itCell}</td><td>${spk(it.it)}</td><td class="${cover === "ar" ? "cv" : ""}"><b>${esc(it.ar)}</b></td><td class="exc">${it.full ? `${I(it.full)} ${spk(it.full)}<br><span class="small">${esc(it.exAr || "")}</span>` : ""}${it.note ? `<div class="note">${rich(it.note)}</div>` : ""}</td><td><button class="flag" data-f="${i}" aria-pressed="${!!f}">صعبة</button></td></tr>`;
    });
    h += `</tbody></table></div></section><div class="row"><button class="btn" id="done">خلصت المذاكرة ← تمرين</button><button class="btn ghost" id="sheet">ورقة تمرين</button><button class="btn plain" id="all">اسمع كل الكلمات</button></div>`;
    app.innerHTML = h; bindBack(() => openNode(id));
    app.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { cover = b.dataset.c; draw(); });
    app.querySelectorAll(".cv").forEach(c => c.onclick = () => c.classList.toggle("show"));
    app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { const i = b.dataset.f, v = !(P.s[i] && P.s[i][4]); emit("f", { i, v }); b.setAttribute("aria-pressed", v); });
    $("#all").onclick = () => sayLines(ids.map(i => C.items[i].it));
    const fin = () => { markStep(id, "learn"); emit("seed", { ids }); };
    $("#done").onclick = () => { fin(); runStep(id, "prac"); };
    $("#sheet").onclick = () => { fin(); runStep(id, "sheet"); };
  };
  draw();
}

/* ================= interactive session ================= */
function session(cfg) {
  const S = { q: [], need: {}, sc: {}, n: 0, ok: 0, wrong: [], recent: [], log: [], hes1: {}, nh: 0 };
  const mode = cfg.mode;
  if (mode === "practice") { cfg.ids.forEach(id => S.need[id] = 2); S.q = shuf(cfg.ids).map(id => ({ id })); }
  if (mode === "review" || mode === "flags") { cfg.ids.forEach(id => S.need[id] = 1); S.q = cfg.ids.map(id => ({ id })); }
  if (mode === "gram") { cfg.ids.forEach(id => S.need[id] = 1); const q = shuf(cfg.ids).map(id => ({ id })); q.forEach((x, i) => { S.q.push(x); if (cfg.gens.length && i % 2 === 1) S.q.push({ gen: rnd(cfg.gens) }); }); }
  if (mode === "test" || mode === "ai" || mode === "placement") S.q = cfg.specs.slice();
  const totalNeed = Object.values(S.need).reduce((a, b) => a + b, 0) || S.q.length;
  const remaining = () => mode === "test" || mode === "ai" || mode === "placement" ? S.q.length : Object.values(S.need).reduce((a, b) => a + Math.max(0, b), 0);
  function interleave() {
    const old = learnedIds().filter(id => !cfg.ids.includes(id)); if (!old.length) return null;
    const t = nowM(), due = old.filter(id => P.s[id][1] <= t);
    return { id: rnd(due.length ? due : old.sort((a, b) => P.s[a][0] - P.s[b][0]).slice(0, 12)) };
  }
  function nextSpec() {
    if (mode === "endless") return endlessPick(S.recent);
    if (mode === "practice" && S.n % 4 === 3) { const x = interleave(); if (x) return x; }
    while (S.q.length) { const s = S.q.shift(); if (s.gen || s.story || s.ai || mode === "test" || mode === "ai" || mode === "placement") return s; if (S.need[s.id] > 0) return s; }
    return null;
  }
  function step() { const spec = nextSpec(); if (!spec) return finish(); S.cur = spec; render(spec); QAWAY = false; S.t0 = performance.now(); }
  function render(spec) {
    view = "q"; scrollTo(0, 0);
    const prog = mode === "endless" ? 0 : Math.round((1 - remaining() / Math.max(1, totalNeed)) * 100);
    let h = nav("", LOC.step ? null : cfg.title) + `<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="small">${mode === "endless" ? `سؤال ${S.n + 1} · ${S.ok} صح` : `${S.n} اتحلّوا · ${S.ok} صح`}</span><button class="flag" id="stop">${mode === "endless" ? "كفاية كده" : "اقفل"}</button></div>${mode === "endless" ? "" : `<div class="meter" style="margin-bottom:12px"><i style="width:${prog}%"></i></div>`}`;
    h += `<section class="card" id="qc" style="max-width:760px;margin-inline:auto"></section>`;
    app.innerHTML = h; bindBack(cfg.back || home);
    $("#stop").onclick = () => mode === "endless" ? finish() : (cfg.back || home)();
    const box = $("#qc");
    if (spec.gen) return renderGen(box, C.gens[spec.gen].make(), answered);
    if (spec.story) return renderStoryQ(box, spec, answered);
    if (spec.ai) return renderAI(box, spec.ai, answered);
    const id = spec.id, it = C.items[id];
    let lv = lvl(id);
    if (mode === "practice") lv = Math.max(lv, (S.sc[id] || 0) * 2 + 1);
    if (mode === "test") lv = Math.max(2, lv);
    if (mode === "review") lv = Math.max(1, lv);
    const t = spec.t || pickType(id, lv); spec.t = t;
    renderItemQ(box, it, t, mode === "practice" ? cfg.ids : null, answered);
  }
  function answered(ok, info) {
    info = info || {};
    const spec = S.cur; S.n++; if (ok) S.ok++;
    const dt = performance.now() - (S.t0 || performance.now());
    const tk = spec.gen ? "gen" : spec.story ? "story" : spec.ai ? "ai" : spec.t;
    const qel = document.querySelector("#qc .q"), ql = qel ? qel.textContent.length : 40, base = baseRT(tk, ql);
    const hes = ok && (QAWAY || dt > Math.max(base * 2, base + 5000)) ? (QAWAY ? "away" : "slow") : null;
    if (ok && !hes) emit("rt", { k: tk, v: Math.round(dt), l: ql });
    if (hes) { info.hes = hes; S.nh++; }
    if (mode !== "placement") emit("k", { ok, h: !!hes }); S.log.push({ spec, ok, hes });
    if (spec.id && C.items[spec.id] && mode !== "ai" && mode !== "placement") {
      if (info.ids) info.ids.forEach(i => emit("g", { i, ok: true, s: true }));
      emit("g", { i: spec.id, ok, s: !!info.soft, h: !!hes });
      if (ok && hes && S.need[spec.id] !== undefined && !S.hes1[spec.id]) { S.hes1[spec.id] = 1; S.q.splice(Math.min(S.q.length, 3 + Math.floor(Math.random() * 3)), 0, { id: spec.id }); }
      else if (ok) { S.sc[spec.id] = (S.sc[spec.id] || 0) + 1; if (S.need[spec.id] !== undefined) S.need[spec.id]--; }
      else if (S.need[spec.id] !== undefined) { S.need[spec.id] = Math.max(S.need[spec.id], 1); S.q.splice(Math.min(S.q.length, 2 + Math.floor(Math.random() * 3)), 0, { id: spec.id }); }
    }
    const al = mode === "placement" || !srcOf(spec) ? null : emit("tr", { s: srcOf(spec), ok });
    if (!ok) S.wrong.push(spec);
    S.recent.push(spec.id || spec.gen); if (S.recent.length > 6) S.recent.shift();
    save();
    showFB(ok, spec, info, al);
  }
  function showFB(ok, spec, info, al) {
    const box = $("#qc");
    box.querySelectorAll("button.opt,button.tile,input,textarea,#chk,#hint,#idk").forEach(x => x.disabled = true);
    const it = spec.id ? C.items[spec.id] : null;
    let h = `<div class="fb"><h3 class="${ok ? "y" : "x"}">${ok && info.hes ? "صح — بس مش بثقة" : ok ? (info.near ? "صح، بس خلي بالك من الإملاء" : rnd(["صح", "Esatto!", "Perfetto!", "تمام", "Bravo!"])) : rnd(["لأ — شوف الصح", "مش هي، وهترجعلك تاني", "غلط، ركّز في دي"])}</h3>`;
    if (info.typed !== undefined && (!ok || info.near)) h += `<p class="small">انت كتبت: ${I(info.typed || "—")}</p>`;
    if (info.hes) h += `<p class="note">${info.hes === "away" ? "خرجت من الصفحة قبل ما تجاوب، فمش هقدر أعتبرها من دماغك." : "خدت وقت أطول من العادي بتاعك في النوع ده من الأسئلة."} هعتبرها لسه مش ثابتة، وهترجعلك تاني قريب.</p>`;
    if (info.extra) h += `<p>${info.extra}</p>`;
    if (it && it.kind === "d") { h += `<div class="ex"><div>${I(it.full)}<br><span class="small">${esc(it.exAr || "")}</span></div>${spk(it.full)}</div>`; if (it.why) h += `<p class="note">${rich(it.why)}</p>`; }
    else if (it) { h += `<p style="margin:4px 0">${I(it.it)} ${spk(it.it)} = <b>${esc(it.ar)}</b></p>`; if (it.full) h += `<div class="ex"><div>${I(it.full)}<br><span class="small">${esc(it.exAr || "")}</span></div>${spk(it.full)}</div>`; if (it.note) h += `<p class="note">${rich(it.note)}</p>`; }
    if (!ok && al) h += alertHTML(srcOf(spec), al);
    h += `<div class="row" style="margin-top:10px"><button class="btn" id="nx">التالي ←</button>${it ? `<button class="flag" id="fl" aria-pressed="${!!(P.s[it.id] && P.s[it.id][4])}">صعبة / احفظها</button>` : ""}<span class="small">أو Enter</span></div></div>`;
    box.insertAdjacentHTML("beforeend", h);
    const fl = $("#fl"); if (fl) fl.onclick = e => { const v = !(P.s[it.id] && P.s[it.id][4]); emit("f", { i: it.id, v }); e.currentTarget.setAttribute("aria-pressed", v); };
    $("#nx").onclick = step; $("#nx").focus();
    if (it && audioOK() && !ok) say(it.full || it.it);
  }
  function finish() {
    if (mode === "test" || mode === "ai" || mode === "placement") return cfg.onDone(S);
    if (mode === "endless" || mode === "flags") return resultView(S, cfg);
    cfg.onDone(S);
  }
  step();
}
document.addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
  if (e.key === "Enter") { const n = $("#nx"); if (n) { e.preventDefault(); n.click(); } return; }
  const k = parseInt(e.key, 10);
  if (k >= 1 && k <= 6) { const bs = [...document.querySelectorAll("#qc .opts .opt:not(:disabled)")]; if (bs[k - 1]) bs[k - 1].click(); }
});

/* ---------- item question renderers ---------- */
function mcHTML(opts, cls) { return `<div class="opts ${cls || ""}">${opts.map((o, i) => `<button class="opt" data-i="${i}"><span class="n">${i + 1}</span><span>${o.h}</span></button>`).join("")}</div>`; }
function bindMC(box, opts, cb) {
  box.querySelectorAll(".opts .opt").forEach(b => b.onclick = () => {
    const o = opts[+b.dataset.i]; b.classList.add(o.ok ? "ok" : "bad");
    if (!o.ok) { const j = opts.findIndex(x => x.ok); box.querySelectorAll(".opts .opt")[j].classList.add("ok"); }
    cb(o.ok);
  });
}
function typedHTML(ph) { return `<form class="typ" id="tf"><input id="ti" autocomplete="off" autocapitalize="off" spellcheck="false" dir="ltr" placeholder="${ph || "اكتب هنا…"}"><button class="btn" id="chk">تأكيد</button><button type="button" class="btn plain" id="hint">تلميح</button><button type="button" class="btn plain" id="idk">مش عارف</button></form><p class="small" id="hintTxt"></p>`; }
function checkTyped(v, answers) {
  const n = norm(v); if (!n) return { ok: false };
  for (const a of answers) { const m = norm(a); if (n === m) { const exact = plain(v) === plain(a); return { ok: true, near: !exact && /[àèéìòù]/i.test(a) && !/[àèéìòù]/i.test(v) ? "accent" : false }; } }
  for (const a of answers) { const m = norm(a); if (m.length > 3 && lev(n, m) <= Math.max(1, Math.floor(m.length / 9))) return { ok: true, near: "spell" }; }
  return { ok: false };
}
function bindTyped(box, answers, cb) {
  let hints = 0; const main = answers[0];
  $("#ti").focus();
  $("#tf").onsubmit = e => { e.preventDefault(); const v = $("#ti").value; if (!v.trim()) return; const r = checkTyped(v, answers); cb(r.ok, { typed: v, near: r.near, soft: hints > 0 || !!r.near, extra: r.ok && r.near ? `الصح بالظبط: ${I(main)}` : "" }); };
  $("#hint").onclick = () => { hints++; const w = words(main).map(x => x.slice(0, Math.min(x.length, hints)) + (x.length > hints ? "…" : "")).join(" "); $("#hintTxt").innerHTML = "أول الحروف: " + I(w); $("#ti").focus(); };
  $("#idk").onclick = () => cb(false, { typed: "" });
}
const blankH = s => esc(s).replace("___", '<span class="blank"></span>');
/* builds prompt + options for one item & type; used by session and worksheet */
function buildQ(it, t, scope) {
  const q = { t };
  if (t === "rec") { q.p = `${I(it.it)}`; q.say = it.it; q.mc = shuf([it, ...pool(it, 3, "ar", scope)]).map(x => ({ h: esc(x.ar), ok: x.id === it.id })); }
  if (t === "rec_ar") { q.p = `«${esc(it.ar)}»`; q.mc = shuf([it, ...pool(it, 3, "it", scope)]).map(x => ({ h: I(x.it), ok: x.id === it.id })); }
  if (t === "listen") { q.p = `${spk(it.it)} <span class="small">دوس واسمع تاني لو محتاج</span>`; q.autoSay = it.it; q.mc = shuf([it, ...pool(it, 3, "ar", scope)]).map(x => ({ h: esc(x.ar), ok: x.id === it.id })); }
  if (t === "sit") { q.p = esc(it.sit); q.mc = shuf([it, ...pool(it, 3, "it", scope)]).map(x => ({ h: I(x.it), ok: x.id === it.id })); }
  if (t === "cloze") { q.p = `<span class="it">${blankH(it.blank)}</span><br><span class="small">${esc(it.exAr || it.ar)}</span>`; q.mc = shuf([it, ...pool(it, 3, "ans", scope)]).map(x => ({ h: I(x.ans), ok: x.id === it.id })); }
  if (t === "art") { q.p = `<span class="blank"></span> ${I(it.it)} <span class="small">(${esc(it.ar)})</span>`; q.mc = ["il", "lo", "la", "l'"].map(a => ({ h: I(a), ok: a === it.art })); }
  if (t === "gram") { q.p = `<span class="it">${blankH(it.blank)}</span>${it.exAr ? `<br><span class="small">${esc(it.exAr)}</span>` : ""}`; q.mc = shuf(uniqBy([it.ans, ...(it.d || [])], plain).slice(0, 4)).map(a => ({ h: I(a), ok: a === it.ans })); }
  if (t === "cloze_t" || t === "gram_t") { q.p = `<span class="it">${blankH(it.blank)}</span><br><span class="small">${esc(it.exAr || it.ar)}</span>`; q.typed = [it.ans]; }
  if (t === "prod") { q.p = `«${esc(it.ar)}»`; q.typed = [it.it, ...(it.alt || [])]; }
  if (t === "dict") { q.p = `${spk(it.it)} <span class="small">اسمع واكتب بالإيطالي</span>`; q.autoSay = it.it; q.typed = [it.it, ...(it.alt || [])]; }
  return q;
}
function renderItemQ(box, it, t, scope, cb) {
  let h = `<div class="qk"><span>${TITLE[t]}</span><span>${esc(C.nodes[it.node] ? C.nodes[it.node].title : "")} · مستوى ${lvl(it.id)}</span></div>`;
  if (t === "tf") {
    const real = Math.random() < .5; const o = real ? it : pool(it, 1, "ar", scope)[0] || it; const truth = o.id === it.id;
    h += `<p class="q">${I(it.it)} ${audioOK() ? spk(it.it) : ""}<br>معناها: «${esc(o.ar)}»</p><div class="opts two"><button class="opt" data-i="0"><b>صح</b></button><button class="opt" data-i="1"><b>غلط</b></button></div>`;
    box.innerHTML = h; const opts = [{ ok: truth }, { ok: !truth }]; bindMC(box, opts, ok => cb(ok, { extra: !truth ? `«${esc(o.ar)}» ده معنى ${I(o.it)}` : "" })); return;
  }
  if (t === "order") {
    const ws = words(it.full); let tiles = shuf(ws.map((w, i) => ({ w, i }))); if (tiles.map(x => x.w).join(" ") === it.full && ws.length > 2) tiles = tiles.reverse();
    const picked = [];
    h += `<p class="q" style="font-size:18px">«${esc(it.exAr || it.ar)}»</p><div class="tiles" id="dst"></div><div class="tiles" id="src" style="border-style:solid"></div><div class="row"><button class="btn" id="chk">تأكيد</button><button class="btn plain" id="idk">مش عارف</button></div>`;
    box.innerHTML = h;
    const paint = () => {
      $("#dst").innerHTML = picked.map((t, k) => `<button class="tile" data-k="${k}">${esc(t.w)}</button>`).join("");
      $("#src").innerHTML = tiles.map((t, k) => `<button class="tile" data-s="${k}"${picked.includes(t) ? " disabled" : ""}>${esc(t.w)}</button>`).join("");
      box.querySelectorAll("#dst .tile").forEach(b => b.onclick = () => { picked.splice(+b.dataset.k, 1); paint(); });
      box.querySelectorAll("#src .tile").forEach(b => b.onclick = () => { picked.push(tiles[+b.dataset.s]); paint(); });
    };
    paint();
    $("#chk").onclick = () => { const v = picked.map(t => t.w).join(" "); cb(norm(v) === norm(it.full), { typed: v }); };
    $("#idk").onclick = () => cb(false, { typed: picked.map(t => t.w).join(" ") });
    return;
  }
  if (t === "match") {
    const set = shuf([it, ...pool(it, 4, "ar", scope)]).slice(0, 5);
    const L = shuf(set), Rr = shuf(set); let sel = null, miss = 0, left = set.length;
    h += `<p class="small">دوس على كلمة إيطالي وبعدين على معناها</p><div class="match"><div class="opts" id="ml">${L.map(x => `<button class="opt" data-id="${x.id}">${I(x.it)}</button>`).join("")}</div><div class="opts" id="mr">${Rr.map(x => `<button class="opt" data-id="${x.id}">${esc(x.ar)}</button>`).join("")}</div></div>`;
    box.innerHTML = h;
    box.querySelectorAll("#ml .opt").forEach(b => b.onclick = () => { box.querySelectorAll("#ml .opt").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); sel = b.dataset.id; if (audioOK()) say(C.items[sel].it); });
    box.querySelectorAll("#mr .opt").forEach(b => b.onclick = () => {
      if (!sel) return;
      if (b.dataset.id === sel) { box.querySelectorAll(`[data-id="${CSS.escape(sel)}"]`).forEach(x => x.classList.add("gone")); sel = null; left--; if (!left) cb(miss <= 1, { ids: set.filter(x => x.id !== it.id).map(x => x.id), extra: miss ? `غلطت ${miss} مرة في التوصيل` : "" }); }
      else { miss++; b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 500); }
    });
    return;
  }
  const q = buildQ(it, t, scope);
  h += `<p class="q">${q.p} ${q.say && audioOK() ? spk(q.say) : ""}</p>`;
  if (q.autoSay) setTimeout(() => say(q.autoSay), 150);
  if (q.mc) { box.innerHTML = h + mcHTML(q.mc, q.mc.length === 4 && t !== "cloze" ? "two-col" : ""); bindMC(box, q.mc, ok => cb(ok)); }
  else { box.innerHTML = h + typedHTML(); bindTyped(box, q.typed, cb); }
}
function renderGen(box, g, cb) {
  let h = `<div class="qk"><span>${esc(g.kind || "تمرين")}</span><span>تمرين متولّد</span></div><p class="q">${g.q}</p>`;
  if (g.speak) setTimeout(() => say(g.speak), 150);
  const fbx = { extra: g.fb || "" };
  if (g.mc) { const opts = shuf(g.mc); box.innerHTML = h + mcHTML(opts, "two-col"); bindMC(box, opts, ok => cb(ok, fbx)); }
  else { box.innerHTML = h + typedHTML(g.ph); bindTyped(box, g.typed, (ok, info) => cb(ok, Object.assign(info, fbx))); }
}
const storyQ = spec => { const node = C.nodes[spec.story]; return spec.cult ? node.culture.qs[spec.qi] : node.story.qs[spec.qi]; };
const optH = o => /[؀-ۿ]/.test(o) ? esc(o) : I(o);
function renderStoryQ(box, spec, cb) {
  const node = C.nodes[spec.story], q = storyQ(spec);
  const opts = shuf(q.o.map((o, i) => ({ h: optH(o), ok: i === q.a })));
  box.innerHTML = `<div class="qk"><span>${spec.cult ? "سؤال على المعلومة" : "سؤال على القصة: " + esc(node.story.title)}</span></div><p class="q">${optH(q.q)}</p>` + mcHTML(opts);
  bindMC(box, opts, ok => cb(ok, { extra: q.why ? esc(q.why) : "" }));
}
function renderAI(box, q, cb) {
  const opts = shuf(q.options.map((o, i) => ({ h: I(o), ok: i === q.answer })));
  box.innerHTML = `<div class="qk"><span>سؤال جديد</span></div><p class="q">${q.it ? `<span class="it">${blankH(q.it)}</span><br>` : ""}<span style="font-size:17px">${esc(q.ar || "")}</span></p>` + mcHTML(opts);
  bindMC(box, opts, ok => cb(ok, { extra: esc(q.explain || "") }));
}

/* ================= worksheet: all questions on one page ================= */
function sheetType(id) {
  const it = C.items[id]; if (it.kind === "d") return rnd(["gram", "gram_t", "gram_t"]);
  const L = lvl(id);
  const c = (L <= 1 ? ["rec_ar", "rec", "cloze", "sit", "art"] : ["cloze", "cloze_t", "prod", "rec_ar", "sit", "cloze_t"]).filter(t => canType(it, t, true));
  return rnd(c.length ? c : ["rec_ar"]);
}
function worksheet(cfg) {
  view = "sheet"; scrollTo(0, 0);
  const ids = cfg.ids.filter(i => C.items[i]);
  if (!ids.length && !(cfg.gens || []).length) { toast("مفيش أسئلة هنا لسه"); return (cfg.back || home)(); }
  let specs = [];
  const n = cfg.n || 30, gcount = (cfg.gens || []).length ? Math.round(n * .25) : 0, scount = cfg.story ? 3 : 0;
  let pick = shuf(ids); while (pick.length && pick.length < n - gcount - scount) pick = pick.concat(shuf(ids));
  pick.slice(0, n - gcount - scount).forEach(id => { const t = sheetType(id); specs.push({ id, t, q: buildQ(C.items[id], t, ids) }); });
  for (let i = 0; i < gcount; i++) { const g = rnd(cfg.gens), made = C.gens[g].make(); specs.push({ gen: g, q: { p: made.q, mc: made.mc ? shuf(made.mc) : null, typed: made.typed, fb: made.fb } }); }
  if (scount) shuf(C.nodes[cfg.story].story.qs.map((_, i) => i)).slice(0, scount).forEach(qi => { const s = { story: cfg.story, qi }, q = storyQ(s); specs.push(Object.assign(s, { q: { p: optH(q.q), mc: shuf(q.o.map((o, i) => ({ h: optH(o), ok: i === q.a }))) } })); });
  specs = shuf(specs);
  const ans = specs.map(() => null); let graded = false; QAWAY = false; const sheetT0 = performance.now();
  let h = nav("", LOC.step ? null : cfg.title) + `<section class="card"><h1>${esc(cfg.title)}</h1><p class="mute" style="margin:4px 0 0">${specs.length} سؤال في صفحة واحدة. حلّ بالترتيب اللي يريحك، علّم على الصعب، وبعدين «صحّح الكل». تقدر تنسخ الأسئلة وتحلها على ورقة.</p></section>
  <div class="sticky"><div class="row"><button class="btn" id="gradeAll">صحّح الكل</button><button class="btn plain" id="copy">انسخ الأسئلة كنص</button><button class="btn plain" id="again">ورقة جديدة</button><span class="small" id="cnt">0/${specs.length} متجاوب</span></div></div>
  <section class="card ws" style="padding:4px 16px">`;
  specs.forEach((s, i) => {
    const it = s.id ? C.items[s.id] : null;
    h += `<div class="sq" data-i="${i}"><span class="nn">${i + 1}</span><div class="qq"><span class="small">${s.gen ? esc(C.gens[s.gen].label || "تمرين متولّد") : s.story ? "سؤال على القصة" : TITLE[s.t]}</span><br>${s.q.p}${s.q.mc ? `<div class="opts">${s.q.mc.map((o, k) => `<button class="opt" data-k="${k}"><span>${o.h}</span></button>`).join("")}</div>` : `<input dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" data-in="${i}" placeholder="اكتب هنا…">`}</div><div>${it ? `<button class="flag" data-f="${it.id}" aria-pressed="${!!(P.s[it.id] && P.s[it.id][4])}">صعبة</button>` : ""}</div><div class="ans"></div></div>`;
  });
  h += `</section><div class="row"><button class="btn" id="gradeAll2">صحّح الكل</button></div><div id="sum"></div>`;
  app.innerHTML = h; bindBack(cfg.back || home);
  const cnt = () => { $("#cnt").textContent = `${ans.filter(a => a !== null && a !== "").length}/${specs.length} متجاوب`; };
  app.querySelectorAll(".sq .opt").forEach(b => b.onclick = () => { if (graded) return; const sq = b.closest(".sq"), i = +sq.dataset.i; sq.querySelectorAll(".opt").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); ans[i] = +b.dataset.k; cnt(); });
  app.querySelectorAll("[data-in]").forEach(inp => inp.oninput = () => { ans[+inp.dataset.in] = inp.value; cnt(); });
  app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { const i = b.dataset.f, v = !(P.s[i] && P.s[i][4]); emit("f", { i, v }); b.setAttribute("aria-pressed", v); });
  $("#again").onclick = () => worksheet(cfg);
  $("#copy").onclick = () => {
    const txt = specs.map((s, i) => `${i + 1}) ${stripHTML(s.q.p)}${s.q.mc ? "\n   " + s.q.mc.map((o, k) => "abcd"[k] + ") " + stripHTML(o.h)).join("   ") : "\n   ________________"}`).join("\n\n");
    navigator.clipboard.writeText(cfg.title + "\n\n" + txt).then(() => toast("اتنسخت. الصقها في أي مكان أو اطبعها."), () => toast("النسخ مش متاح هنا"));
  };
  const gradeAll = () => {
    if (graded) return; graded = true; let ok = 0; const alerts = {}; const away = QAWAY;
    const perQ = (performance.now() - sheetT0) / specs.length, slow = perQ > 45000;
    specs.forEach((s, i) => {
      const sq = app.querySelector(`.sq[data-i="${i}"]`); let good, right;
      if (s.q.mc) { good = ans[i] !== null && s.q.mc[ans[i]] && s.q.mc[ans[i]].ok; right = s.q.mc.find(o => o.ok).h; sq.querySelectorAll(".opt").forEach((b, k) => { if (s.q.mc[k].ok) b.classList.add("ok"); else if (k === ans[i]) b.classList.add("bad"); b.disabled = true; }); }
      else { const r = checkTyped(ans[i] || "", s.q.typed); good = r.ok; right = I(s.q.typed[0]); sq.querySelector("input").disabled = true; }
      if (good) ok++;
      sq.classList.add(good ? "ok" : "bad");
      const it = s.id ? C.items[s.id] : null;
      let a = good ? `<span class="y">✓ صح</span>` : `<span class="x">✗</span> الصح: ${right}`;
      if (it && !good) a += ` · ${it.kind === "d" ? I(it.full) : `${I(it.it)} = ${esc(it.ar)}`}${it.why ? ` · <span class="small">${rich(it.why)}</span>` : ""}`;
      if (s.gen && s.q.fb && !good) a += ` · ${s.q.fb}`;
      sq.querySelector(".ans").innerHTML = a;
      emit("k", { ok: good, h: good && (away || slow) }); if (it) emit("g", { i: it.id, ok: good, s: false, h: good && (away || slow) });
      const al = srcOf(s) ? emit("tr", { s: srcOf(s), ok: good }) : null; if (al === "strong") alerts[srcOf(s)] = 1;
    });
    const sc = Math.round(ok / specs.length * 100); save();
    $("#sum").innerHTML = `<section class="card" style="margin-top:12px"><h2>${sc}٪ — ${ok} صح من ${specs.length}</h2>${away || slow ? `<p class="alert">${away ? "خرجت من الصفحة وانت بتحل" : "خدت وقت طويل جدًا في الورقة"}، فالإجابات الصح هتتحسب صح بس مش «ثابتة»: هترجعلك قريب عشان نتأكد.</p>` : ""}<p class="mute">${sc >= 80 ? "ممتاز. الورقة دي عدّت." : "الغلط اتعلّم عليه وهيرجعلك في المراجعة. اعمل ورقة جديدة بعد شوية."}</p>${Object.keys(alerts).map(a => alertHTML(a, "strong")).join("")}<div class="row"><button class="btn" id="again2">ورقة جديدة</button><button class="btn plain" id="bk2">رجوع</button></div></section>`;
    $("#again2").onclick = () => worksheet(cfg); $("#bk2").onclick = cfg.back || home;
    $("#gradeAll").disabled = $("#gradeAll2").disabled = true;
    $("#sum").scrollIntoView({ behavior: "smooth" });
    if (cfg.onDone) cfg.onDone(sc);
  };
  $("#gradeAll").onclick = gradeAll; $("#gradeAll2").onclick = gradeAll;
}

/* ================= story, culture, grammar lesson ================= */
function storyView(id) {
  const node = C.nodes[id], s = node.story; view = "story"; scrollTo(0, 0);
  let h = nav("") + crumb(node.title) + `<div class="grid2"><section class="card story"><h1 class="it">${esc(s.title)}</h1><p class="small">دوس على أي جملة تشوف ترجمتها وتسمعها.</p><div class="row" style="margin-bottom:6px">${audioOK() ? `<button class="btn sm ghost" id="all">اسمع القصة كلها</button>` : ""}<button class="btn sm plain" id="showAll">اظهر كل الترجمة</button></div>`;
  s.lines.forEach((l, i) => h += `<p data-i="${i}">${I(l[0])}<span class="ar">${esc(l[1])}</span></p>`);
  h += `</section><section class="card"><h3>بعد ما تقرا</h3><p class="mute">${s.qs.length} أسئلة فهم. ولو عايز تحدي: اقفل الترجمة واحكي القصة بصوتك بالإيطالي.</p><button class="btn" id="go">أسئلة الفهم ←</button></section></div>`;
  app.innerHTML = h; bindBack(() => openNode(id));
  app.querySelectorAll(".story p[data-i]").forEach(p => p.onclick = () => { p.classList.toggle("show"); if (p.classList.contains("show") && audioOK()) say(s.lines[+p.dataset.i][0]); });
  const al = $("#all"); if (al) al.onclick = () => sayLines(s.lines.map(l => l[0]));
  $("#showAll").onclick = () => app.querySelectorAll(".story p[data-i]").forEach(p => p.classList.add("show"));
  $("#go").onclick = () => session({ title: "أسئلة على القصة", mode: "test", specs: shuf(s.qs.map((_, i) => ({ story: id, qi: i }))), back: () => storyView(id), onDone: S => { markStep(id, "story"); resultView(S, { title: "القصة", back: () => openNode(id) }); } });
}
function cultureView(id) {
  const node = C.nodes[id], c = node.culture; view = "cult"; scrollTo(0, 0);
  let h = nav("") + crumb(node.title) + `<section class="card gl" style="max-width:820px"><p class="small">إيطاليا</p><h1>${esc(c.title)}</h1>`;
  c.body.forEach(p => h += `<p>${rich(p)}</p>`);
  if (c.lines) { h += `<h3>بالإيطالي</h3><div class="story">`; c.lines.forEach((l, i) => h += `<p data-i="${i}">${I(l[0])}<span class="ar">${esc(l[1])}</span></p>`); h += `</div>`; }
  h += `<div class="row" style="margin-top:12px"><button class="btn" id="go">${c.qs && c.qs.length ? "سؤالين سريعين ←" : "خلصت"}</button></div></section>`;
  app.innerHTML = h; bindBack(() => openNode(id));
  app.querySelectorAll(".story p[data-i]").forEach(p => p.onclick = () => { p.classList.toggle("show"); if (p.classList.contains("show") && audioOK()) say(c.lines[+p.dataset.i][0]); });
  $("#go").onclick = () => {
    if (!c.qs || !c.qs.length) { markStep(id, "cult"); return openNode(id); }
    session({ title: c.title, mode: "test", specs: c.qs.map((_, i) => ({ story: id, qi: i, cult: 1 })), back: () => cultureView(id), onDone: S => { markStep(id, "cult"); resultView(S, { title: c.title, back: () => openNode(id) }); } });
  };
}
function grammarLesson(id) {
  const g = C.nodes[id]; view = "gram"; scrollTo(0, 0); LOC = { node: id, step: "learn" };
  let h = nav("") + crumb(g.title) + `<section class="card gl" style="max-width:900px"><p class="small">جرامر · ${esc(g.lvl || "A1")}</p><h1 class="it">${esc(g.title)}</h1><p>${esc(g.ar)}</p>`;
  g.sections.forEach((s, i) => {
    const key = id + "#" + i, on = P.notes.includes(key);
    h += `<h3>${esc(s.h)}</h3>`;
    (s.p || []).forEach(p => h += `<p>${rich(p)}</p>`);
    if (s.table) h += `<div class="scroll"><table>${s.table.map((r, ri) => `<tr>${r.map(c => ri === 0 ? `<th>${rich(c)}</th>` : `<td>${rich(c)}</td>`).join("")}</tr>`).join("")}</table></div>`;
    if (s.ex) h += s.ex.map(e => `<div class="ex"><div>${I(e[0])}<br><span class="small">${esc(e[1])}</span></div>${spk(e[0])}</div>`).join("");
    h += `<button class="flag" data-key="${key}" aria-pressed="${on}">مش واضحة / احفظها</button>`;
  });
  h += `<div class="row" style="margin-top:16px"><button class="btn" id="go">يلا تمرين تفاعلي</button><button class="btn ghost" id="sheet">ورقة تمرين</button></div></section>`;
  app.innerHTML = h; bindBack(() => openNode(id));
  app.querySelectorAll("[data-key]").forEach(b => b.onclick = () => { const k = b.dataset.key, v = !P.notes.includes(k); emit("nt", { k, v }); b.setAttribute("aria-pressed", v); });
  $("#go").onclick = () => { markStep(id, "learn"); runStep(id, "prac"); };
  $("#sheet").onclick = () => { markStep(id, "learn"); runStep(id, "sheet"); };
}

/* ================= tests & placement ================= */
function testFor(id) {
  const node = C.nodes[id];
  let specs = [];
  const prevItems = learnedIds().filter(i => C.items[i].node !== id && !(node.covers || []).includes(C.items[i].node));
  if (node.kind === "unit") {
    specs = shuf(node.items).slice(0, 16).map(i => ({ id: i }));
    specs.push(...shuf(node.story.qs.map((_, i) => ({ story: id, qi: i }))).slice(0, 3));
    if (node.culture.qs) specs.push(...shuf(node.culture.qs.map((_, i) => ({ story: id, qi: i, cult: 1 }))).slice(0, 1));
    specs.push(...shuf(prevItems).slice(0, 4).map(i => ({ id: i })));
    if (node.gens) specs.push(...node.gens.map(g => ({ gen: g })));
  } else if (node.kind === "review") {
    specs = shuf(nodeItems(id)).slice(0, 24).map(i => ({ id: i }));
    node.covers.forEach(u => { const n = C.nodes[u]; if (n && n.story) specs.push({ story: u, qi: Math.floor(Math.random() * n.story.qs.length) }); });
    specs.push(...shuf(unlockedGens()).slice(0, 4).map(g => ({ gen: g })));
  } else if (node.kind === "gram") {
    specs = shuf(node.items).slice(0, 14).map(i => ({ id: i, t: Math.random() < .6 ? "gram_t" : "gram" }));
    (node.gens || []).forEach(g => { for (let k = 0; k < 3; k++) specs.push({ gen: g }); });
  } else {
    specs = shuf(node.items).map(i => ({ id: i }));
    specs.push(...shuf(prevItems).slice(0, 3).map(i => ({ id: i })));
  }
  session({ title: "اختبار: " + node.title, mode: "test", specs: shuf(specs), back: () => openNode(id), onDone: S => {
    const sc = Math.round(S.ok / Math.max(1, S.n) * 100);
    if (sc > ((P.n[id] || {}).test || 0)) markStep(id, "test", sc);
    if (sc >= 80) { markStep(id, "done", 1); emit("clr", { n: id }); }
    resultView(S, { title: node.title, back: () => openNode(id), pass: 80, score: sc, retry: () => testFor(id) });
  } });
}
function placementSpecs(nodes) {
  const specs = [];
  nodes.forEach(id => {
    const n = C.nodes[id]; if (!n || n.kind === "review") return;
    const its = shuf(n.items || []).slice(0, 3);
    its.forEach(i => { const it = C.items[i]; specs.push({ id: i, pn: id, t: it.kind === "d" ? "gram" : rnd(["rec_ar", "cloze", "rec", "sit"].filter(t => canType(it, t))) || "rec_ar" }); });
  });
  return shuf(specs);
}
function placement(nodes, target) {
  if (!nodes) nodes = [...courseSeq(), ...gramSeq()].filter(id => !passed(id) && C.nodes[id].kind !== "review");
  const specs = placementSpecs(nodes);
  if (!specs.length) { toast("مفيش مراحل تتخطّاها"); return home(); }
  LOC = { page: "place" };
  session({ title: target ? "اختبار تخطّي" : "تحديد المستوى", mode: "placement", specs, back: home, onDone: S => {
    const per = {};
    S.log.forEach(({ spec, ok }) => { if (!spec.pn) return; const p = per[spec.pn] || (per[spec.pn] = [0, 0]); p[1]++; if (ok) p[0]++; });
    const passedN = [], failed = [];
    Object.keys(per).forEach(id => { const [c, t] = per[id]; if (c === t) { emit("skip", { n: id, how: "test" }); passedN.push(id); } else failed.push(id); });
    // course order: a review is passed if all its units passed
    courseSeq().forEach(id => { const n = C.nodes[id]; if (n.kind === "review" && n.covers.every(passed) && !passed(id)) { emit("skip", { n: id, how: "test" }); passedN.push(id); } });
    emit("set", { k: "placed", v: 1 });
    view = "res"; scrollTo(0, 0);
    let h = nav("place") + `<section class="card"><h1>${target ? "نتيجة اختبار التخطّي" : "نتيجة تحديد المستوى"}</h1><p class="mute">${S.ok} صح من ${S.n}. المرحلة بتتعدّى لما تجاوب أسئلتها كلها صح.</p><table class="tbl"><thead><tr><th>المرحلة</th><th>النتيجة</th><th></th></tr></thead><tbody>`;
    Object.keys(per).forEach(id => { const [c, t] = per[id]; h += `<tr><td><span class="it">${esc(C.nodes[id].title)}</span> <span class="small">${nodeKindAr(C.nodes[id])}</span></td><td>${c}/${t}</td><td>${c === t ? `<span class="st skip">عدّيتها</span>` : `<span class="st open">ذاكرها</span>`}</td></tr>`; });
    h += `</tbody></table><p class="small">كلمات المراحل اللي عدّيتها دخلت مراجعتك على مدار الأسبوع الجاي. لو غلطت فيها، هتلاقي تنبيه يرجّعك للمرحلة.</p><div class="row"><button class="btn" id="ok">${target && passed(target) ? "افتح «" + esc(C.nodes[target].title) + "»" : "للرئيسية"}</button></div></section>`;
    app.innerHTML = h; bindBack();
    $("#ok").onclick = () => target && passed(target) ? openNode(target) : home();
  } });
}
function resultView(S, cfg) {
  view = "res"; scrollTo(0, 0);
  const sc = cfg.score != null ? cfg.score : Math.round(S.ok / Math.max(1, S.n) * 100);
  const fail = cfg.pass && sc < cfg.pass;
  let h = nav("", LOC.step ? "النتيجة" : cfg.title) + `<section class="card"><div class="row" style="justify-content:space-between"><div><h1 class="${fail ? "x" : "y"}" style="font-size:44px">${sc}٪</h1><p class="mute">${S.ok} صح من ${S.n}</p></div><h2>${cfg.pass ? (fail ? "لسه — لازم ٨٠٪. راجع الغلط وجرّب تاني" : "عدّيت! المرحلة اتقفلت") : "خلصت"}</h2></div>`;
  const wr = uniqBy(S.wrong.filter(w => w.id && C.items[w.id]), w => w.id);
  if (wr.length) { h += `<h3 style="margin-top:10px">غلطاتك (هترجعلك في المراجعة)</h3><table class="tbl"><tbody>`; wr.forEach(w => { const it = C.items[w.id]; h += `<tr><td>${spk(it.full || it.it)}</td><td><span class="it">${esc(it.kind === "d" ? it.full : it.it)}</span></td><td>${esc(it.kind === "d" ? it.exAr || "" : it.ar)}</td><td><button class="flag" data-f="${it.id}" aria-pressed="${!!(P.s[it.id] && P.s[it.id][4])}">احفظها</button></td></tr>`; }); h += `</tbody></table>`; }
  h += `<div class="row" style="margin-top:14px">${cfg.retry && fail ? `<button class="btn" id="re">جرّب تاني</button>` : ""}<button class="btn ${fail ? "plain" : ""}" id="ok">رجوع</button></div></section>`;
  app.innerHTML = h; bindBack(cfg.back || home);
  app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { const i = b.dataset.f, v = !(P.s[i] && P.s[i][4]); emit("f", { i, v }); b.setAttribute("aria-pressed", v); });
  $("#ok").onclick = cfg.back || home; const re = $("#re"); if (re) re.onclick = cfg.retry;
}

/* ================= review, endless, progress, lists ================= */
function review() {
  LOC = { page: "home" };
  const ids = dueIds().sort((a, b) => P.s[a][1] - P.s[b][1]).slice(0, 40);
  if (!ids.length) { toast("مفيش حاجة مستحقة دلوقتي"); return home(); }
  session({ title: "مراجعة النهارده", mode: "review", ids: shuf(ids), back: home, onDone: S => resultView(S, { title: "المراجعة", back: home }) });
}
function endlessPick(recent) {
  const gens = unlockedGens();
  if (gens.length && Math.random() < .22) return { gen: rnd(gens) };
  const ids = learnedIds().filter(i => !recent.includes(i)); if (!ids.length) return null;
  const t = nowM();
  const w = ids.map(i => { const r = P.s[i]; return (8 - r[0]) ** 2 * (r[4] ? 3 : 1) * (r[1] <= t ? 2 : 1) + r[2] * 2 + (r[5] || 0) * 6; });
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ids.length; i++) { x -= w[i]; if (x <= 0) return { id: ids[i] }; }
  return { id: ids[0] };
}
function endless() { session({ title: "تدريب مالوش آخر", mode: "endless", back: home }); }
function progressView() {
  view = "prog"; scrollTo(0, 0);
  const L = learnedIds(), by = k => L.filter(i => lvl(i) >= k).length;
  const days = Array.from({ length: 21 }, (_, k) => [dayOff(20 - k), P.days[dayOff(20 - k)] || { a: 0, c: 0 }]);
  const maxA = Math.max(10, ...days.map(d => d[1].a));
  const tot = P.stats.a ? Math.round(P.stats.c / P.stats.a * 100) : 0;
  let h = nav("prog") + `<section class="card"><h1>تقدّمي</h1><div class="grid3" style="margin-top:12px"><div class="stat acc"><b>${fmt(L.length)}</b><span>اتعلّمت</span></div><div class="stat"><b>${fmt(by(4))}</b><span>متقن (مستوى ٤+)</span></div><div class="stat"><b>${fmt(by(6))}</b><span>في الذاكرة الطويلة (٦+)</span></div><div class="stat"><b>${fmt(P.stats.a)}</b><span>سؤال حليته</span></div><div class="stat"><b>${tot}٪</b><span>دقتك الكلية</span></div><div class="stat"><b>${streakNow()}</b><span>أيام ورا بعض</span></div></div></section>`;
  const d7 = [0, 1, 2, 3, 4, 5, 6].map(k => P.days[dayOff(k)] || { a: 0, c: 0 }), A7 = d7.reduce((s, d) => s + d.a, 0), C7 = d7.reduce((s, d) => s + d.c, 0), H7 = d7.reduce((s, d) => s + (d.h || 0), 0);
  const hz = hesIds();
  h += `<section class="card"><div class="grid2"><div><h3>الثقة الحقيقية (آخر ٧ أيام)</h3><p class="small">البرنامج بيقيس وقت كل إجابة من غير ما يوريك، ويقارنه بسرعتك العادية في نفس نوع السؤال. الإجابة الصح اللي خدت ضعف وقتك العادي، أو اللي خرجت فيها من الصفحة، بتتحسب «صح بتردد» ومابترفعش مستوى الكلمة.</p></div><div class="grid3"><div class="stat acc"><b>${A7 ? Math.round((C7 - H7) / A7 * 100) : 0}٪</b><span>صح بثقة</span></div><div class="stat" style="--x:0"><b style="color:var(--gold)">${A7 ? Math.round(H7 / A7 * 100) : 0}٪</b><span>صح بتردد</span></div><div class="stat red"><b>${A7 ? Math.round((A7 - C7) / A7 * 100) : 0}٪</b><span>غلط</span></div></div></div>${hz.length ? `<div class="row" style="margin-top:8px"><span class="small">${hz.length} حاجة بتتردد فيها دلوقتي</span><button class="btn sm" id="hzGo">اتمرّن عليهم</button><button class="btn sm ghost" id="hzSheet">ورقة عليهم</button></div>` : ""}</section>`;
  h += `<div class="grid2"><section class="card"><h3>آخر ٣ أسابيع</h3><p class="small">العمود = عدد الأسئلة، والأخضر الغامق = اللي جاوبته صح.</p><div class="bars">${days.map(([d, v]) => `<div title="${d}: ${v.c}/${v.a}" style="height:${v.a / maxA * 100}%"><i style="height:${v.a ? v.c / v.a * 100 : 0}%"></i></div>`).join("")}</div><div class="row small" style="justify-content:space-between"><span>من ٣ أسابيع</span><span>النهارده</span></div></section>`;
  const lvC = [0, 1, 2, 3, 4, 5, 6, 7].map(k => L.filter(i => lvl(i) === k).length);
  h += `<section class="card"><h3>مستويات الكلمات</h3><p class="small">كل ما الكلمة تعلى، بتظهر أقل (بعد يوم، ٢، ٤، أسبوع، أسبوعين، شهر، شهرين).</p>${[1, 2, 3, 4, 5, 6, 7].map(k => `<div class="row" style="flex-wrap:nowrap"><span class="small" style="width:70px">مستوى ${k}</span><div class="meter" style="flex:1"><i style="width:${L.length ? lvC[k] / L.length * 100 : 0}%"></i></div><span class="small" style="width:40px">${lvC[k]}</span></div>`).join("")}</section></div>`;
  h += `<section class="card"><h3>كل مرحلة</h3><div class="scroll"><table class="tbl"><thead><tr><th>المرحلة</th><th>الحالة</th><th>إتقان الكلمات</th><th>دقة آخر ٨</th><th>أحسن اختبار</th></tr></thead><tbody>`;
  [...courseSeq(), ...gramSeq(), ...C.packs].forEach(id => {
    const n = C.nodes[id], [cls, t] = nodeStatus(id), m = mastery(id), last = (P.sk[id] || []).slice(-8), acc = last.length ? Math.round(last.reduce((a, b) => a + b, 0) / last.length * 100) : null;
    h += `<tr class="click" data-id="${id}"><td><span class="it">${esc(n.title)}</span> <span class="small">${nodeKindAr(n)}</span>${P.alerts[id] >= 2 ? ` <span class="st skip">محتاج مراجعة</span>` : ""}</td><td><span class="st ${cls}">${t}</span></td><td style="min-width:120px"><div class="meter"><i style="width:${m}%"></i></div><span class="small">${m}٪</span></td><td class="${acc != null && acc < 60 ? "x" : ""}">${acc != null ? acc + "٪" : "—"}</td><td>${P.n[id] && P.n[id].test ? P.n[id].test + "٪" : "—"}</td></tr>`;
  });
  h += `</tbody></table></div></section>`;
  const weak = L.filter(i => P.s[i][2] > 0).sort((a, b) => (P.s[b][2] - P.s[b][3] * .3) - (P.s[a][2] - P.s[a][3] * .3)).slice(0, 15);
  if (weak.length) { h += `<section class="card"><h3>أكتر ١٥ حاجة بتغلط فيها</h3><table class="tbl"><tbody>${weak.map(i => { const it = C.items[i]; return `<tr><td>${spk(it.full || it.it)}</td><td><span class="it">${esc(it.kind === "d" ? it.full : it.it)}</span></td><td>${esc(it.kind === "d" ? it.exAr || "" : it.ar)}</td><td class="x">${P.s[i][2]} غلط</td></tr>`; }).join("")}</tbody></table><button class="btn sm" id="weakSheet">ورقة تمرين على دول</button></section>`; }
  app.innerHTML = h; bindNav();
  app.querySelectorAll("tr[data-id]").forEach(r => r.onclick = () => stepMenu(r.dataset.id));
  const ws = $("#weakSheet"); if (ws) ws.onclick = () => worksheet({ title: "ورقة نقط الضعف", ids: weak, n: 30, back: progressView });
  const hg = $("#hzGo"); if (hg) hg.onclick = () => session({ title: "اللي بتتردد فيها", mode: "review", ids: shuf(hz).slice(0, 30), back: progressView, onDone: S => resultView(S, { title: "اللي بتتردد فيها", back: progressView }) });
  const hs = $("#hzSheet"); if (hs) hs.onclick = () => worksheet({ title: "ورقة اللي بتتردد فيها", ids: hz, n: 30, back: progressView });
}
function flagsView() {
  const ids = flagged(); view = "flags"; scrollTo(0, 0);
  let h = nav("flags") + `<section class="card"><h1>المحفوظ</h1><p class="mute">اللي علّمت عليهم «صعبة». بيظهرولك أكتر في التدريب.</p>${ids.length ? `<div class="row"><button class="btn" id="go">تمرين عليهم</button><button class="btn ghost" id="sh">ورقة تمرين عليهم</button></div>` : ""}<table class="tbl" style="margin-top:10px"><tbody>`;
  ids.forEach(id => { const it = C.items[id]; h += `<tr><td>${spk(it.full || it.it)}</td><td><span class="it">${esc(it.kind === "d" ? it.full : it.it)}</span></td><td>${esc(it.kind === "d" ? it.exAr || "" : it.ar)}</td><td><button class="flag" data-id="${id}" aria-pressed="true">شيل</button></td></tr>`; });
  h += `</tbody></table>`;
  if (P.notes.length) { h += `<h3 style="margin-top:18px">شروحات جرامر علّمت عليها</h3><table class="tbl"><tbody>`; P.notes.forEach(k => { const [gid, i] = k.split("#"); const g = C.nodes[gid]; if (g && g.sections[+i]) h += `<tr class="click" data-g="${gid}"><td><span class="it">${esc(g.title)}</span></td><td>${esc(g.sections[+i].h)}</td></tr>`; }); h += `</tbody></table>`; }
  h += `</section>`;
  app.innerHTML = h; bindNav();
  const go = $("#go"); if (go) go.onclick = () => session({ title: "المحفوظ", mode: "flags", ids: shuf(ids), back: flagsView });
  const sh = $("#sh"); if (sh) sh.onclick = () => worksheet({ title: "ورقة المحفوظ", ids, n: Math.max(15, Math.min(40, ids.length * 2)), back: flagsView });
  app.querySelectorAll("[data-id]").forEach(b => b.onclick = () => { emit("f", { i: b.dataset.id, v: false }); flagsView(); });
  app.querySelectorAll("[data-g]").forEach(b => b.onclick = () => grammarLesson(b.dataset.g));
}
function wordsView(q) {
  view = "words";
  const ids = learnedIds(), f = (q || "").trim().toLowerCase();
  const list = ids.filter(id => { const it = C.items[id]; return !f || (it.it + " " + it.ar + " " + (it.full || "")).toLowerCase().includes(f); }).sort((a, b) => lvl(a) - lvl(b));
  let h = nav("words") + `<section class="card"><h1>كلماتي (${fmt(ids.length)})</h1><p class="mute">من الأضعف للأقوى.</p><input class="search" id="s" style="width:100%;font:16px 'IBM Plex Sans Arabic';padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);min-height:44px;margin-bottom:8px" placeholder="دوّر بالعربي أو بالإيطالي" value="${esc(q || "")}"><div class="scroll"><table class="tbl"><thead><tr><th></th><th>الكلمة</th><th>المعنى</th><th>المستوى</th><th>غلط/صح</th></tr></thead><tbody>`;
  list.slice(0, 400).forEach(id => { const it = C.items[id], r = P.s[id]; h += `<tr><td>${spk(it.full || it.it)}</td><td><span class="it">${esc(it.kind === "d" ? it.full : it.it)}</span></td><td>${esc(it.kind === "d" ? it.exAr || "" : it.ar)}</td><td><div class="meter" style="width:70px"><i style="width:${Math.min(5, r[0]) / 5 * 100}%"></i></div></td><td class="small">${r[2]}/${r[3]}</td></tr>`; });
  h += `</tbody></table></div>${ids.length ? "" : `<p class="mute">لسه مفيش.</p>`}</section>`;
  app.innerHTML = h; bindNav();
  const s = $("#s"); s.oninput = () => { const v = s.value, p = s.selectionStart; wordsView(v); const n = $("#s"); n.focus(); n.setSelectionRange(p, p); };
}

/* ================= AI ================= */
function writeView() {
  view = "write"; scrollTo(0, 0);
  const cand = learnedIds().filter(i => C.items[i].exAr && C.items[i].kind !== "d");
  const it = cand.length ? C.items[rnd(cand)] : null;
  let h = nav("write") + `<section class="card" style="max-width:800px"><h1>اكتب وأنا أصحّح</h1><p class="mute">ترجم الجملة دي بالإيطالي على قد ما تقدر.</p>`;
  h += it ? `<p class="q">«${esc(it.exAr)}»</p>` : `<p class="q">اكتب أي جملة بالإيطالي عن يومك.</p>`;
  h += `<textarea id="ta" dir="ltr" placeholder="Scrivi qui…"></textarea><div class="row" style="margin-top:10px"><button class="btn" id="go">صحّحلي</button><button class="btn plain" id="other">جملة تانية</button><button class="btn plain" id="free">هكتب اللي أنا عايزه</button></div><div id="out"></div></section>`;
  app.innerHTML = h; bindBack();
  let freeMode = !it;
  $("#other").onclick = writeView;
  $("#free").onclick = () => { freeMode = true; app.querySelector(".q").textContent = "اكتب أي جملة أو كذا جملة بالإيطالي عن أي حاجة."; $("#ta").focus(); };
  $("#go").onclick = async () => {
    const v = $("#ta").value.trim(); if (!v) return;
    const out = $("#out"); out.innerHTML = `<p class="mute">بيصحّح…</p>`; $("#go").disabled = true;
    const prompt = `You are a warm, precise Italian teacher for an Egyptian adult learner at level A1–A2 who forgets easily.
${freeMode ? "The learner wrote freely in Italian." : `Target meaning (Egyptian Arabic): "${it.exAr}". A model answer: "${it.full}".`}
Learner's Italian: """${v}"""
Return JSON only: {"correct": boolean (true if meaning is right and grammar acceptable), "corrected": "the most natural correct Italian version", "explain_ar": "2-4 short sentences in Egyptian Arabic explaining each mistake simply (or praising if perfect); put Italian words inside {{ }}", "tip_ar": "one memorable tip in Egyptian Arabic"}`;
    try {
      const r = await SAMPLE.json(prompt, { modelTier: "default" });
      emit("k", { ok: !!r.correct }); if (it) emit("g", { i: it.id, ok: !!r.correct, s: true });
      out.innerHTML = `<div class="fb"><h3 class="${r.correct ? "y" : "x"}">${r.correct ? "تمام!" : "فيه تصحيح"}</h3><div class="ex"><div>${I(r.corrected || "")}</div>${spk(r.corrected || "")}</div><p>${rich(r.explain_ar || "")}</p>${r.tip_ar ? `<p class="note">${rich(r.tip_ar)}</p>` : ""}</div>`;
    } catch (e) { out.innerHTML = `<p class="x">${e && e.code === "rate_limited" ? "استنى دقيقة وجرّب تاني." : "معرفتش أصحّح دلوقتي. جرّب تاني."}</p>`; }
    $("#go").disabled = false;
  };
}
async function aiQuiz() {
  view = "aiload"; app.innerHTML = nav("ai") + `<section class="card"><h2>بيألّف أسئلة جديدة من كلماتك…</h2></section>`; bindNav();
  const ids = shuf(learnedIds().filter(i => C.items[i].kind !== "d")).slice(0, 30);
  const list = ids.map(i => `${C.items[i].it} = ${C.items[i].ar}`).join("\n");
  const prompt = `Create 12 NEW Italian practice questions for an Egyptian adult learner (level A1–A2, weak memory). Use ONLY these learned words/expressions, recombined in fresh, natural, everyday or funny situations (street, train, university in Lecco/Milan, architecture studio, bar, social media). Never childish sentences.
Learned:
${list}
Mix: 7 fill-the-gap (Italian sentence with ___ and 4 Italian options), 5 "what would you say" (situation in Egyptian Arabic, 4 Italian options). Distractors must be plausible items from the list.
Return JSON only: {"questions":[{"it":"Italian sentence with ___ or empty string","ar":"Egyptian Arabic prompt/translation","options":["","","",""],"answer":0,"explain":"one short Egyptian Arabic explanation"}]}`;
  try {
    const r = await SAMPLE.json(prompt, { modelTier: "default" });
    const qs = (r && r.questions || []).filter(q => q && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer < q.options.length);
    if (!qs.length) throw 0;
    session({ title: "أسئلة جديدة", mode: "ai", specs: qs.map(q => ({ ai: q })), back: home, onDone: S => resultView(S, { title: "أسئلة جديدة", back: home }) });
  } catch (e) { app.innerHTML = nav("ai") + `<section class="card"><h2>معرفتش أألّف أسئلة دلوقتي</h2><p class="mute">${e && e.code === "rate_limited" ? "استنى دقيقة." : "جرّب تاني بعد شوية."}</p><button class="btn" id="re">جرّب تاني</button></section>`; bindNav(); $("#re").onclick = aiQuiz; }
}

/* ================= generators ================= */
const U = ["zero", "uno", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci", "undici", "dodici", "tredici", "quattordici", "quindici", "sedici", "diciassette", "diciotto", "diciannove"];
const T = ["", "", "venti", "trenta", "quaranta", "cinquanta", "sessanta", "settanta", "ottanta", "novanta"];
function num(n) { const s = num0(n); return n > 20 && /tre$/.test(s) ? s.slice(0, -3) + "tré" : s; }
function num0(n) {
  if (n < 20) return U[n];
  if (n < 100) { let t = T[Math.floor(n / 10)]; const u = n % 10; if (!u) return t; if (u === 1 || u === 8) t = t.slice(0, -1); return t + (u === 3 ? "tré" : U[u]); }
  if (n < 1000) { const h = Math.floor(n / 100), r = n % 100; let p = h === 1 ? "cento" : U[h] + "cento"; if (!r) return p; const rs = num0(r); if (Math.floor(r / 10) === 8 || r === 8) p = p.slice(0, -1); return p + rs; }
  if (n < 10000) { const k = Math.floor(n / 1000), r = n % 1000; const p = k === 1 ? "mille" : U[k] + "mila"; return r ? p + num0(r) : p; }
  return String(n);
}
C.num = num;
function randN() { const L = P.stats.a; const max = L < 150 ? 100 : L < 400 ? 1000 : 3000; return Math.random() < .5 ? Math.floor(Math.random() * Math.min(max, 100)) : Math.floor(Math.random() * max); }
function nearNums(n) { const s = new Set([n]); const c = [n + 1, n - 1, n + 10, n - 10, (n % 10) * 10 + Math.floor(n / 10) % 10, n + 100, n + 2, n + 20].filter(x => x >= 0 && x !== n); for (const x of shuf(c)) { s.add(x); if (s.size === 4) break; } while (s.size < 4) s.add(Math.floor(Math.random() * 100)); return [...s]; }
C.gens.num_w = { after: "u2", label: "الأرقام", make() { const n = randN(); return { kind: "الأرقام", q: `اكتب الرقم ده بالحروف؟ <b style="font-size:1.4em">${n}</b>`, mc: nearNums(n).map(x => ({ h: I(num(x)), ok: x === n })), fb: `${n} = ${I(num(n))} ${spk(num(n))}` }; } };
C.gens.num_r = { after: "u2", label: "الأرقام", make() { const n = randN(); return { kind: "الأرقام", q: `الرقم ده كام؟ ${I(num(n))}`, typed: [String(n)], ph: "اكتب الرقم بالأرقام", fb: `${I(num(n))} = ${n}` }; } };
C.gens.num_l = { after: "u2", label: "الأرقام بالسمع", make() { const n = randN(); if (!audioOK()) return C.gens.num_r.make(); return { kind: "الأرقام بالسمع", q: `اسمع واكتب الرقم ${spk(num(n))}`, speak: num(n), typed: [String(n)], ph: "اكتب الرقم بالأرقام", fb: `${I(num(n))} = ${n}` }; } };
function timeIt(h, m) {
  let hh = h, meno = false;
  if (m === 45) { hh = (h + 1) % 24; meno = true; }
  const base = hh === 0 ? "È mezzanotte" : hh === 12 ? "È mezzogiorno" : (hh % 12 === 1 ? "È l'una" : "Sono le " + num(hh % 12 || 12));
  if (meno) return base + " meno un quarto";
  if (m === 0) return base; if (m === 15) return base + " e un quarto"; if (m === 30) return base + " e mezza";
  return base + " e " + num(m);
}
C.timeIt = timeIt;
C.gens.time = { after: "u2", label: "الساعة", make() {
  const hs = Math.floor(Math.random() * 24), ms = rnd([0, 5, 10, 15, 20, 30, 45]), pad = x => String(x).padStart(2, "0");
  const right = timeIt(hs, ms); const set = new Map([[right, true]]);
  while (set.size < 4) { const s = timeIt(Math.floor(Math.random() * 24), rnd([0, 5, 10, 15, 20, 30, 45])); if (!set.has(s)) set.set(s, false); }
  return { kind: "الساعة", q: `الساعة <b style="font-size:1.4em;direction:ltr;unicode-bidi:isolate">${pad(hs)}:${pad(ms)}</b> — تقولها إزاي؟`, mc: [...set].map(([s, ok]) => ({ h: I(s), ok })), fb: `${I(right)} ${spk(right)}` };
} };
const DAYS = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"], DAR = ["الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت", "الحد"];
const MON = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
C.gens.days = { after: "u2", label: "الأيام والشهور", make() {
  const r = Math.random();
  if (r < .35) { const i = Math.floor(Math.random() * 7); return { kind: "أيام الأسبوع", q: `إيه اليوم اللي بعد ${I(DAYS[i])}؟`, typed: [DAYS[(i + 1) % 7]], fb: `${I(DAYS[i])} ← ${I(DAYS[(i + 1) % 7])} (${DAR[(i + 1) % 7]})` }; }
  if (r < .65) { const i = Math.floor(Math.random() * 7); return { kind: "أيام الأسبوع", q: `يوم «${DAR[i]}» بالإيطالي؟`, mc: shuf(DAYS.filter(d => d !== DAYS[i])).slice(0, 3).map(d => ({ h: I(d), ok: false })).concat([{ h: I(DAYS[i]), ok: true }]), fb: I(DAYS[i]) }; }
  const m = Math.floor(Math.random() * 12); return { kind: "الشهور", q: `شهر رقم <b>${m + 1}</b> اسمه إيه؟`, typed: [MON[m]], fb: `${m + 1} = ${I(MON[m])} ${spk(MON[m])}` };
} };
function conjGen(verbs, label) {
  return function () {
    const v = rnd(verbs.map(k => C.verbs[k]).filter(Boolean)); const p = Math.floor(Math.random() * 6);
    const PR = ["io", "tu", "lui / lei", "noi", "voi", "loro"], PA = ["أنا", "انت", "هو / هي", "احنا", "انتو", "هم"];
    const form = v.f[p];
    if (Math.random() < .5) { const others = uniqBy(shuf(v.f.filter(x => x !== form)), x => x).slice(0, 3); return { kind: label, q: `${I(PR[p])} ___ <span class="small">(${I(v.inf)} = ${esc(v.ar)})</span>`, mc: [{ h: I(form), ok: true }, ...others.map(x => ({ h: I(x), ok: false }))], fb: `${I(PR[p] + " " + form)} — ${PA[p]}` }; }
    return { kind: label, q: `صرّف ${I(v.inf)} (${esc(v.ar)}) مع ${I(PR[p])} <span class="small">(${PA[p]})</span>`, typed: [form], fb: `${I(PR[p].split(" ")[0] + " " + form)} · ${v.f.map(I).join(" · ")}` };
  };
}
C.conjGen = conjGen;
C.gens.art = { after: "g2", label: "الأداة", make() {
  const nouns = Object.values(C.items).filter(x => x.art && (known(x.id) || x.node === "g2"));
  const it = rnd(nouns.length ? nouns : Object.values(C.items).filter(x => x.art));
  return { kind: "الأداة", q: `<span class="blank"></span> ${I(it.it)} <span class="small">(${esc(it.ar)})</span>`, mc: ["il", "lo", "la", "l'"].map(a => ({ h: I(a), ok: a === it.art })), fb: `${I(it.art + (it.art.endsWith("'") ? "" : " ") + it.it)}` + (it.artWhy ? ` — ${esc(it.artWhy)}` : "") };
} };

/* ================= start ================= */
refresh = () => { if (["home", "prog", "words", "flags", "node", "search", "settings"].includes(view)) { const y = scrollY; ({ home, prog: progressView, words: () => wordsView(), flags: flagsView, node: () => openNode(LOC.node), search: () => searchView(), settings: settingsView })[view === "prog" ? "prog" : view](); scrollTo(0, y); } else { paintSync(); renderSide(); } };
function settingsView() {
  view = "settings"; scrollTo(0, 0);
  const mine = EV.filter(e => e[0].startsWith(DEV + ".")).length;
  let h = nav("settings") + `<section class="card" style="max-width:820px"><h1>المزامنة والنسخ الاحتياطي</h1>
  <p class="mute">تقدّمك محفوظ كسجل إجابات: على الجهاز ده (مكانين جوه المتصفح)، وعلى السحابة لما يكون فيه نت. الأجهزة بتتزامن لوحدها.</p>
  <div class="grid3" style="margin:12px 0"><div class="stat acc"><b>${fmt(EV.length)}</b><span>حدث محفوظ على الجهاز ده</span></div><div class="stat"><b>${fmt(mine)}</b><span>منهم اتعملوا هنا</span></div><div class="stat"><b>${fmt(UPQ.size)}</b><span>مستنيين يطلعوا للسحابة</span></div><div class="stat"><b>${STATUS.cloudN == null ? "—" : fmt(STATUS.cloudN)}</b><span>على السحابة (آخر فحص)</span></div></div>
  <p><span class="chip sync" data-sync style="white-space:normal"></span></p>
  <p class="small">آخر مزامنة: ${META.lastSync ? new Date(META.lastSync).toLocaleString("ar-EG") : "لسه"} · الجهاز: ${esc(DEV)}</p>
  <div class="row"><button class="btn" id="syncNow">زامن وافحص دلوقتي</button><button class="btn plain" id="exp">نزّل نسخة احتياطية</button><label class="btn plain" style="display:inline-flex;align-items:center">استرجع من نسخة<input type="file" id="imp" accept=".json,application/json" hidden></label></div>
  <h3 style="margin-top:18px">لينكك الشخصي</h3><p class="small">ده اللي بيربط أجهزتك ببعض. افتحه على أي جهاز جديد وتقدّمك هيظهر. ماتبعتهوش لحد.</p><div class="ex"><div dir="ltr" style="word-break:break-all;font-size:13px" id="plink">${esc(personalLink())}</div></div><button class="btn sm plain" id="copyL">انسخ اللينك</button></section>`;
  app.innerHTML = h; paintSync();
  $("#syncNow").onclick = async () => { await sync("heal"); settingsView(); };
  $("#copyL").onclick = () => { try { navigator.clipboard.writeText(personalLink()).then(() => toast("اتنسخ"), () => toast("انسخه يدوي")); } catch (e) { toast("انسخه يدوي"); } };
  $("#exp").onclick = () => { const blob = new Blob([JSON.stringify({ app: "andiamo", v: 2, at: Date.now(), ev: EV })], { type: "application/json" }); const u = URL.createObjectURL(blob); const l = document.createElement("a"); l.href = u; l.download = "andiamo-backup-" + today() + ".json"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); };
  $("#imp").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); const n = mergeEvents(j.ev || []); if (n) { EV.filter(x => !UPQ.has(x[0])); j.ev.forEach(x => UPQ.add(x[0])); idbPut(EV); mirrorLS(); replay(); sync(); } toast(n ? `اتضاف ${n} حدث` : "مفيش حاجة جديدة في الملف"); settingsView(); } catch (err) { toast("الملف ده مش نسخة صالحة"); } };
}
PAGES.settings = "المزامنة";
window.__andiamo = { n: () => EV.length, learned: () => learnedIds().length, up: () => UPQ.size, sync: k => sync(k), status: () => STATUS.state + "|" + STATUS.msg, stats: () => P.stats.a };
(async () => {
  app.innerHTML = `<p class="mute">بيحمّل تقدّمك…</p>`;
  await loadLocal();
  if (!EV.length && syncReady()) { app.innerHTML = `<p class="mute">بيدوّر على تقدّمك على السحابة…</p>`; await Promise.race([sync("heal"), new Promise(r => setTimeout(r, 9000))]); }
  home(); sync();
})();

}
