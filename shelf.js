"use strict";
const $ = (s, r = document) => r.querySelector(s), N = window.noodle && noodle.storage ? noodle : null;
const curl = (t) => (typeof t === "string" ? t.replace(/(\p{L})'(\p{L})/gu, "$1’$2") : t);
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); if (p.textContent && !p.lang) e.textContent = curl(p.textContent); k = k.flat().map(curl); e.append(...k.flat().filter((x) => x != null && x !== "" && x !== false)); return e; };
const store = { q: {}, async get(k, d) { try { const v = N ? await N.storage.get(k) : JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { const j = JSON.stringify(v); return (this.q[k] = (this.q[k] || Promise.resolve()).then(async () => { try { N ? await N.storage.set(k, JSON.parse(j)) : localStorage.setItem(k, j); } catch { toast("That couldn't be saved."); } })); } };
let toastT; function toast(t, ms = 3400) { const b = $("#toast"); b.textContent = curl(t); b.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (b.hidden = true), ms); }
let BOOKS = [], byId = new Map(), PIECES = [], CUT = 1930;
let prog = {}, kept = {}, notes = {}, seen = [], nope = {}, known = {}, set = { v: 2, size: 20, lead: 1.5, wide: 50, face: "Iowan", paper: "candle", just: true, hyph: true, mode: "pages", wpm: 230, rate: 1, langs: ["en"] };
const save = (k) => store.set(k, { prog, kept, notes, seen, set, nope, known }[k]);
const LANG = { en: "English", fr: "French", de: "German", es: "Spanish", it: "Italian", pt: "Portuguese", nl: "Dutch" };
const MOOD = { c: "Cosy", f: "Funny", e: "Eerie", s: "Sad", w: "Wild", t: "Thoughtful", r: "Romantic", o: "Odd" };
const mins = (w) => Math.max(1, Math.round(w / set.wpm)), span = (w) => { const m = mins(w); return m < 60 ? `${m} min` : m < 600 ? `${Math.round(m / 30) / 2} hours`.replace(".5", "½").replace("1 hours", "1 hour").replace("0½", "½") : `${Math.round(m / 60)} hours`; };

// ---------- getting a book: Applet's cache first, then the Archive, then the edition's own home ----------
// Books are kept by fetch, not among the saved data. "have" only remembers which address each one came from, to ask the cache by.
const live = new Map(); let have = [];
async function cached(u) { try { const r = await fetch(u, { cache: "only-if-cached", mode: "same-origin" }), x = r.ok ? new Uint8Array(await r.arrayBuffer()) : null; return x && x.length > 2000 ? x : null; } catch { return null; } }
async function grab(u, tick, wait = 25000, cache = "force-cache") {            // gives up when nothing has arrived for a while
  const c = new AbortController(); let t = setTimeout(() => c.abort(), wait); const alive = () => { clearTimeout(t); t = setTimeout(() => c.abort(), wait); };
  try { const r = await fetch(u, { signal: c.signal, cache }); if (!r.ok) throw new Error("answer " + r.status); const total = +r.headers.get("content-length") || 0, rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; alive(); if (tick) tick(n, total); }
    const o = new Uint8Array(n); let a = 0; for (const p of parts) { o.set(p, a); a += p.length; } if (total && n < total) throw new Error("cut short"); return o; } finally { clearTimeout(t); }
}
const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
function fromHome(b) {                                  // Standard Ebooks keeps each book's pages in its own repository
  const base = `https://raw.githubusercontent.com/standardebooks/${b.i}/master/src/`, got = new Map(), pull = (n) => { if (!got.has(n)) got.set(n, grab(base + enc(n), null, 15000)); return got.get(n); };
  return { bytes: async (n) => (n === "META-INF/container.xml" ? new TextEncoder().encode('<container><rootfiles><rootfile full-path="epub/content.opf"/></rootfiles></container>') : pull(n)), async text(n) { const t = new TextDecoder().decode(await this.bytes(n)); if (/content\.opf$/.test(n)) for (const m of t.matchAll(/href="(text\/[^"]+\.xhtml)"/g)) pull("epub/" + m[1]).catch(() => {}); return t; } };
}
async function fetchBook(b, tick) {
  const was = have.find((h) => h.i === b.i); if (was) { const u = await cached(was.u); if (u) try { const k = await Epub.open(u, { tail: !b.live }); was.at = Date.now(); store.set("have", have); return k; } catch { /* fetch it again */ } }
  let err; for (const wait of b.f ? [0, 1500] : []) try { if (wait) await new Promise((r) => setTimeout(r, wait)); const a = `https://archive.org/download/${enc(b.f)}`, k = await Epub.open(await grab(a, tick, 25000, wait ? "reload" : "force-cache"), { tail: !b.live }); had(b, a); return k; } catch (e) { err = e; if (navigator.onLine === false) break; }
  if (b.g0) for (const f of b.k === "3" ? [`pg${b.g0}-images-3.epub`, `pg${b.g0}.epub`] : [`pg${b.g0}.epub`, `pg${b.g0}-images-3.epub`]) try { const a = `https://gutenberg.pglaf.org/cache/epub/${b.g0}/${f}`, k = await Epub.open(await grab(a, tick), { tail: !b.live }); had(b, a); return k; } catch (e) { err = e; if (navigator.onLine === false || !/answer 404/.test(e.message)) break; }
  if (b.g0 && navigator.onLine !== false) try { const q = await (await fetch(`https://archive.org/advancedsearch.php?q=identifier%3A*${String(b.g0).padStart(5, "0")}gut&fl%5B%5D=identifier&rows=2&output=json`, { signal: AbortSignal.timeout(12000), cache: "no-store" })).json(), i = q.response.docs.map((d) => d.identifier).find((x) => new RegExp(`\\D${String(b.g0).padStart(5, "0")}gut$`).test(x)); if (i) { const m = await (await fetch(`https://archive.org/metadata/${i}/files`, { signal: AbortSignal.timeout(12000), cache: "no-store" })).json(), f = m.result.map((x) => x.name).filter((n) => /\.epub$/.test(n)).sort((x, y) => /noimages/.test(x) - /noimages/.test(y))[0]; if (f) { const a = `https://archive.org/download/${enc(i + "/" + f)}`, k = await Epub.open(await grab(a, tick), { tail: !b.live }); had(b, a); return k; } } } catch (e) { err = err || e; }
  if (b.src === "se") try { return await Epub.open(fromHome(b), { tail: !b.live }); } catch (e) { err = e; }
  throw err;
}
const had = (b, u) => { have = [...have.filter((h) => h.i !== b.i), { i: b.i, u, at: Date.now() }].slice(-500); store.set("have", have); };
// earlier versions kept whole books among the saved data; those files are emptied once, as there is no way to delete them. Notes, places and the shelf are not touched
async function tidyOld() { if (!N || !N.data || (await store.get("tidied", 0))) return; try { for (const f of await N.data.list("books/")) if (f.size && /\.epub$/.test(f.path)) { await N.data.write("books/" + f.path.split("/").pop(), ""); await new Promise((r) => setTimeout(r, 80)); } store.set("tidied", 1); } catch { /* next time */ } }
function book(b, tick) { if (!live.has(b.i)) { const p = fetchBook(b, tick); live.set(b.i, p); p.catch(() => live.delete(b.i)); while (live.size > 6) live.delete(live.keys().next().value); } return live.get(b.i); }
const sorry = (b) => (navigator.onLine === false ? "You're offline, and this book hasn't been opened here before." : `${b && b.src === "live" ? "Project Gutenberg" : "The Internet Archive"} isn't answering just now. Try again in a minute.`);

// ---------- the wider library: an index of what is out of copyright, with no words from the books themselves ----------
let LIVE = [], liveJob = null;
const fold = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f’']/g, "");
const RCODE = ["ember", "ghost", "sea", "crime", "love", "wild", "still", "dusk", "odd", "star"];
function live_(r) {                                      // one line of the index: number, kind, title, author, language, year or life dates, thousands of words, room, ways, reach
  const [n, k, t, a, l, y, w, rm, g, d] = r, se = k === "s", b = { i: se ? n : "pg" + n, src: se ? "se" : "live", t, a, l, w: +w * 100, room: RCODE[+rm], ways: parseInt(g || "0", 36), d: +d || 0, live: true, m: "", s: "", p: "", n: "" };
  if (se) b.f = d === "x" ? "" : `standard-ebooks-epub-english/epub/${n}.epub`; else { b.g0 = +n; b.k = k; } if (/^\d+$/.test(y)) b.y = b.e = +y; else b.dates = y; return b;
}
function wide() { return (liveJob = liveJob || (async () => { const t = await (await fetch("index.tsv")).text(); for (const x of t.split("\n")) { if (!x) continue; const b = live_(x.split("\t")); if (byId.has(b.i)) continue; LIVE.push(b); byId.set(b.i, b); } for (const b of await store.get("fresh", [])) if (!byId.has(b.i)) { LIVE.push(b); byId.set(b.i, b); } for (const b of [...BOOKS, ...LIVE]) b._q = b._q || fold(`${b.t} ${b.a}`); return LIVE.length; })().catch((e) => { liveJob = null; console.warn("index", e); return 0; })); }
const when = (b) => (b.y ? "" + b.y : b.dates ? b.dates : "");
const remember = (b) => { if (b.live && !known[b.i]) { const { _q, ...x } = b; known[b.i] = x; save("known"); } };

// ---------- ways in: each is a rule over subjects, length or kind, worked out when the index was made ----------
const WAYS = ["A house with something in it", "Somewhere at sea", "Someone here is lying", "Falling in love, badly", "Read it in one sitting", "Letters not meant for you", "How to live", "Far from home", "The edge of the map", "Worlds that don't exist", "Told to children, kept by everyone", "Animals with opinions", "It's meant to be funny", "In the middle of a war", "What they had for dinner", "Out in the weather", "True, and hard to believe", "Said in a few lines", "Two people in a room, talking", "The West, when it was wide", "A life, by the one who lived it"];
const inWay = (b, w) => Math.floor((b.ways || 0) / 2 ** w) % 2 === 1;

// ---------- choosing ----------
const like = (a, b) => { let n = 0; for (let w = 0; w < WAYS.length; w++) if (w !== 4 && inWay(a, w) && inWay(b, w)) n++; return n * 1.6 + (a.room === b.room ? 1.2 : 0) + (a.l === b.l ? 0 : -4) + (a.s && a.s === b.s ? 1 : 0) + [...a.m].filter((x) => b.m.includes(x)).length * 0.8 + (a.a === b.a ? 0.6 : 0) + (!b.live ? 1.1 : Math.min(0.9, b.d / 60)) + (a.y && b.y && Math.abs(a.y - b.y) < 25 ? 0.5 : 0); };
function alike(b, n = 6) { const by = new Set([b.a]); return [...BOOKS, ...LIVE].filter((x) => x !== b && !nope[x.i]).map((x) => [like(b, x), x]).sort((p, q) => q[0] - p[0]).map((x) => x[1]).filter((x) => (by.has(x.a) ? false : by.add(x.a))).slice(0, n); }
const lang = (b) => set.langs.includes(b.l), offline = () => navigator.onLine === false, here_ = (b) => live.has(b.i) || have.some((h) => h.i === b.i);
function fits(p, min) { const m = p.w / set.wpm; return m >= (min === 5 ? 2 : min * 0.6) && m <= (min >= 60 ? 150 : min * 1.35); }
// what to offer next: something complete that fits the time, the start of a longer book, or a new find
function choose(min, way, skip) {
  const ok = (b) => lang(b) && !nope[b.i] && (way == null || inWay(b, way)) && !(offline() && !here_(b)) && !skip.has(b.i), any = (l) => l[Math.floor(Math.random() * l.length)], unseen = (l, f) => { const u = l.filter((x) => !seen.includes(f(x))); return u.length ? u : l; };
  const ps = PIECES.filter((p) => ok(p.b)), whole = ps.filter((p) => (!p.start || p.whole) && fits(p, min)), starts = ps.filter((p) => p.start && !p.whole), dice = Math.random(), fresh = LIVE.filter((b) => ok(b) && (way != null || b.d >= 45 || b.ways - (inWay(b, 4) ? 16 : 0) > 0)), pick = (l) => { const by = new Map(); for (const p of unseen(l, (p) => p.k)) by.set(p.b, [...(by.get(p.b) || []), p]); const b = any([...by.keys()]); return b && any(by.get(b)); };
  const order = dice < 0.36 ? [whole, starts, 0] : dice < 0.66 ? [starts, whole, 0] : [0, starts, whole];
  for (const l of order) { if (l === 0) { const f = unseen(fresh, (b) => b.i); if (!f.length) continue; const top = f.length > 60 && Math.random() < 0.6 ? f.filter((b) => b.d >= 40) : f, b = any(top.length > 12 ? top : f); return { b, c: null, start: true, k: b.i }; } const p = l.length && pick(l); if (p) return p; }
  return null;
}
