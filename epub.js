"use strict";
// Opens a book file and turns it into clean chapters. Used by the app and by the tool that builds the catalogue.
const Epub = (() => {
  const dec = new TextDecoder();
  async function inflate(u) { return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()); }
  function unzip(u) {                                   // the zip's own directory sits at its end
    const d = new DataView(u.buffer, u.byteOffset, u.length); let e = u.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("This book didn't arrive whole."); const files = new Map(); let p = d.getUint32(e + 16, true);
    for (let i = d.getUint16(e + 10, true); i > 0; i--) {
      const m = d.getUint16(p + 10, true), c = d.getUint32(p + 20, true), n = d.getUint16(p + 28, true), x = d.getUint16(p + 30, true), k = d.getUint16(p + 32, true), o = d.getUint32(p + 42, true);
      files.set(dec.decode(u.subarray(p + 46, p + 46 + n)), { m, c, o }); p += 46 + n + x + k;
    }
    const bytes = async (name) => { const f = files.get(name); if (!f) return null; const a = f.o + 30 + d.getUint16(f.o + 26, true) + d.getUint16(f.o + 28, true), r = u.subarray(a, a + f.c); return f.m ? inflate(r) : r; };
    return { names: [...files.keys()], bytes, text: async (n) => { const b = await bytes(n); return b ? dec.decode(b) : null; } };
  }
  const join = (base, rel) => { const o = base.split("/").slice(0, -1); for (const s of decodeURIComponent(rel).split("/")) s === ".." ? o.pop() : s !== "." && s && o.push(s); return o.join("/"); };
  const words = (t) => (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu) || []).length;
  const tidy = (t) => (t || "").replace(/[\u2060\ufeff\u00ad]/g, "").replace(/\s+/g, " ").trim();
  const SMALL = new Set("a an and as at but by for from in into nor of on or the to with de la le les du des et der die das und von el los las y del di il e o".split(" "));
  function nice(t, l) {                                 // titles printed in capitals are set as ordinary titles
    if (t.length < 5 || t.toUpperCase() !== t || !/\p{L}{4}/u.test(t)) return t; if (!/^en/.test(l || "en")) { const i = t.search(/\p{L}/u); return t.slice(0, i + 1) + t.slice(i + 1).toLowerCase(); }
    return t.toLowerCase().split(" ").map((w, i) => (i && SMALL.has(w) ? w : /^[ivxlc]+[.:]?$/.test(w) && !/^(i|mix)$/.test(w) ? w.toUpperCase() : w.replace(/\p{L}/u, (c) => c.toUpperCase()))).join(" ");
  }
  const BLOCK = /^(P|DIV|SECTION|ARTICLE|HEADER|FOOTER|H[1-6]|BLOCKQUOTE|UL|OL|LI|DL|DT|DD|TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|CAPTION|FIGURE|FIGCAPTION|PRE|HR|ASIDE|MAIN|NAV|HGROUP|CENTER|BR)$/;
  const KEEP = new Set("P DIV SECTION ARTICLE HEADER FOOTER H1 H2 H3 H4 H5 H6 BLOCKQUOTE UL OL LI DL DT DD TABLE THEAD TBODY TFOOT TR TD TH CAPTION FIGURE FIGCAPTION PRE HR ASIDE HGROUP BR SPAN A I B EM STRONG CITE Q ABBR SMALL SUB SUP IMG TIME S U INS DEL CODE RUBY RT RP WBR BDO VAR DFN".split(" "));
  const SKIP = /titlepage|halftitle|imprint|colophon|uncopyright|copyright-page|dramatis-skip|(^|\/)toc|cover|wrap0000|loi\.|nav\.x/i;
  // the few classes and types that carry meaning are kept, everything else about the old layout is dropped
  function clean(src, out, file) {
    for (const n of src.childNodes) {
      if (n.nodeType === 3) { out.append(n.data); continue; }
      if (n.nodeType !== 1) continue;
      let t = n.tagName.toUpperCase().replace(/^.*:/, "");
      if (/^(SCRIPT|STYLE|LINK|META|TITLE|HEAD|MATH|OBJECT|IFRAME|MAP|FORM|INPUT)$/.test(t)) continue;
      if (t === "SVG") { const im = n.getElementsByTagNameNS("*", "image")[0]; const h = im && (im.getAttribute("href") || im.getAttributeNS("http://www.w3.org/1999/xlink", "href")); if (h && !/^data:/.test(h)) { const e = document.createElement("img"); e.dataset.src = join(file, h); out.append(e); } continue; }
      if (/^(TT|KBD|SAMP)$/.test(t)) t = "CODE"; if (/^(BIG|FONT|CENTER|ACRONYM|MAIN|BODY)$/.test(t)) t = t === "CENTER" || t === "MAIN" || t === "BODY" ? "DIV" : "SPAN";
      if (!KEEP.has(t)) { clean(n, out, file); continue; }
      const e = document.createElement(t), type = n.getAttribute("epub:type") || "", cl = n.getAttribute("class") || "", st = n.getAttribute("style") || "", id = n.getAttribute("id") || (t === "A" && n.getAttribute("name"));
      if (id) e.dataset.id = file + "#" + id;
      const l = n.getAttribute("xml:lang") || n.getAttribute("lang"); if (l) e.lang = l;
      const k = [];
      if (/z3998:(poem|verse|song|hymn)/.test(type) || /(^|\s)(poem|poetry|poetry-container|verse)(\s|$)/i.test(cl)) k.push("poem");
      if (/(^|\s)(stanza)(\s|$)/i.test(cl)) k.push("stanza");
      const ind = cl.match(/(?:^|\s)i(\d{1,2})(?:\s|$)/); if (ind) k.push("in" + Math.min(8, Math.ceil(ind[1] / 2)));
      if (/z3998:(letter|recipient|sender)|(^|\s)(letter)(\s|$)/.test(type + " " + cl)) k.push("letter");
      if (/signature|sender|valediction/.test(type) || /(^|\s)(signature|right|author|sig)(\s|$)/i.test(cl)) k.push("right");
      if (/epigraph|dedication/.test(type)) k.push("epigraph");
      if (/z3998:persona/.test(type)) k.push("persona");
      if (/(^|\s)(center|centre|c|tac|ph1|ph2|ph3)(\s|$)/i.test(cl) || /text-align:\s*center/i.test(st)) k.push("mid");
      if (/(^|\s)(smcap|smallcaps|sc)(\s|$)/i.test(cl) || /small-caps/.test(type + st)) k.push("sc");
      if (/z3998:(name\.vessel|publication|translation)|se:name\.|se:foreign/.test(type) && t === "SPAN") k.push("it");
      if (/(^|\s)(pagenum|pageno|pagebreak|page-number|pgnum|pb)(\s|$)/i.test(cl) || /pagebreak/.test(type)) continue;
      if (/noteref/.test(type) || (t === "A" && /fnanchor|noteref|footnote_?ref/i.test(cl))) k.push("ref");
      if (/(^|\s)(footnotes?|endnotes?|note)(\s|$)/i.test(cl) || /footnote|endnote/.test(type)) k.push("note");
      if (/backlink/.test(type)) continue;
      if (/(^|\s)(pgheader|pg-boilerplate|pgfooter)(\s|$)/i.test(cl) || /^pg-(header|footer)/.test(id || "")) k.push("pg");
      if (k.length) e.className = k.join(" ");
      if (t === "A") { const h = n.getAttribute("href") || ""; if (/^https?:|^mailto:/.test(h)) { e.href = h; e.target = "_blank"; e.rel = "noopener"; } else if (h) e.dataset.to = h[0] === "#" ? file + h : join(file, h.split("#")[0]) + (h.includes("#") ? "#" + h.split("#")[1] : ""); }
      if (t === "IMG") { const h = n.getAttribute("src"); if (!h) continue; e.dataset.src = join(file, h); const a = n.getAttribute("alt"); if (a) e.alt = a.slice(0, 300); out.append(e); continue; }
      if (t === "TD" || t === "TH") for (const a of ["colspan", "rowspan"]) if (n.getAttribute(a)) e.setAttribute(a, n.getAttribute(a));
      clean(n, e, file); out.append(e);
    }
  }
  function parse(x, name) { let d = new DOMParser().parseFromString(x, "application/xhtml+xml"); if (d.getElementsByTagName("parsererror").length || !d.getElementsByTagName("body").length) d = new DOMParser().parseFromString(x.replace(/<\?xml[^>]*\?>/, "").replace(/<(a|span|p|div|i|b|em|td)([^<>]*)\/>/g, "<$1$2></$1>"), "text/html"); return d; }
  async function open(u8, o = {}) {
    const z = u8.text ? u8 : unzip(u8), con = await z.text("META-INF/container.xml"), opfName = con && (con.match(/full-path="([^"]+)"/) || [])[1]; if (!opfName) throw new Error("This book file can't be read.");
    const opf = new DOMParser().parseFromString(await z.text(opfName), "application/xml"), all = (t) => [...opf.getElementsByTagNameNS("*", t)], items = new Map();
    for (const i of all("item")) items.set(i.getAttribute("id"), { file: join(opfName, i.getAttribute("href")), type: i.getAttribute("media-type"), prop: i.getAttribute("properties") || "" });
    const spine = all("itemref").map((r) => items.get(r.getAttribute("idref"))).filter((i) => i && /html/.test(i.type || "")).map((i) => i.file);
    // contents list: the newer nav file if there is one, else the older ncx
    const toc = []; const nav = [...items.values()].find((i) => /\bnav\b/.test(i.prop)), ncx = [...items.values()].find((i) => /ncx/.test(i.type || ""));
    if (nav) { const d = parse(await z.text(nav.file), nav.file), n = [...d.getElementsByTagName("nav")].find((x) => /toc/.test(x.getAttribute("epub:type") || "")) || d.body || d.documentElement;
      const walk = (ol, depth) => { for (const li of ol.children) if (li.tagName.toLowerCase() === "li") { const a = [...li.children].find((c) => c.tagName.toLowerCase() === "a"), sub = [...li.children].find((c) => c.tagName.toLowerCase() === "ol"); if (a) toc.push({ to: join(nav.file, a.getAttribute("href").split("#")[0]) + (a.getAttribute("href").includes("#") ? "#" + a.getAttribute("href").split("#")[1] : ""), title: tidy(a.textContent), depth }); if (sub) walk(sub, depth + 1); } };
      const ol = n.getElementsByTagName("ol")[0]; if (ol) walk(ol, 0); }
    else if (ncx) { const d = new DOMParser().parseFromString(await z.text(ncx.file), "application/xml");
      const walk = (p, depth) => { for (const n of p.children) if (n.localName === "navPoint") { const c = [...n.children].find((x) => x.localName === "content"), l = [...n.children].find((x) => x.localName === "navLabel"), s = c && c.getAttribute("src"); if (s) toc.push({ to: join(ncx.file, s.split("#")[0]) + (s.includes("#") ? "#" + s.split("#")[1] : ""), title: tidy(l && l.textContent), depth }); walk(n, depth + 1); } };
      const m = d.getElementsByTagNameNS("*", "navMap")[0]; if (m) walk(m, 0); }
    const whole = document.createElement("div"), notes = new Map();
    for (const f of spine) { const x = await z.text(f); if (!x) continue; const d = parse(x, f), s = document.createElement("section"); s.dataset.id = f; clean(d.body || d.getElementsByTagName("body")[0], s, f); whole.append(s); }
    const by = new Map(); for (const e of whole.querySelectorAll("[data-id]")) if (!by.has(e.dataset.id)) by.set(e.dataset.id, e);
    // licence text the source asks to keep with the book: moved to its own last part
    let legal = null; const lic = document.createElement("section");
    for (const e of [...whole.querySelectorAll(".pg")]) if (e.isConnected || whole.contains(e)) lic.append(e);
    const cut = (re, before) => { const w = document.createTreeWalker(whole, 4); let n; while ((n = w.nextNode())) if (re.test(n.data)) { let b = n.parentElement; while (b.parentElement !== whole && b.parentElement.tagName !== "SECTION" && !BLOCK.test(b.tagName)) b = b.parentElement; const r = document.createRange(); if (before) { r.setStart(whole, 0); r.setEndAfter(b); } else { r.setStartBefore(b); r.setEnd(whole, whole.childNodes.length); } const f = r.extractContents(); if (words(f.textContent) > 0) lic.append(f); return true; } return false; };
    cut(/\*{3}\s?START OF (THE|THIS) PROJECT/i, true); cut(/\*{3}\s?END OF (THE|THIS) PROJECT|^\s*End of (the )?Project Gutenberg/i, false);
    if (words(lic.textContent) > 20) legal = lic;
    for (const e of whole.querySelectorAll("[data-id]")) if (!by.has(e.dataset.id) || !whole.contains(by.get(e.dataset.id))) by.set(e.dataset.id, e);
    // chapter starts: where the contents list points, moved up to the heading or section it belongs to
    const starts = [], seen = new Set();
    const inner = (e) => { const h = e.closest("h1,h2,h3,h4,h5,h6,hgroup"); if (h) e = h.closest("hgroup") || h; while (e.parentElement && e.parentElement !== whole && !tidy(textBefore(e))) { const p = e.parentElement; if (p.tagName === "SECTION" && p.dataset.id && !p.dataset.id.includes("#")) break; e = p; if (e.dataset.id && seen.has(e)) break; } return e; };
    const textBefore = (e) => { let t = ""; for (let s = e.previousSibling; s; s = s.previousSibling) t += s.nodeType === 1 && s.querySelector && (s.tagName === "IMG" || s.querySelector("img")) ? "x" : s.textContent; return t; };
    for (const t of toc) { let e = by.get(t.to) || by.get(t.to.split("#")[0]); if (!e || !whole.contains(e)) continue; if (SKIP.test(t.to.split("#")[0].split("/").pop()) && !t.to.includes("#")) { starts.push({ e, title: t.title, skip: true }); seen.add(e); continue; } e = inner(e); if (seen.has(e)) { const s = starts.find((x) => x.e === e); if (s && !s.skip && t.depth > s.depth) s.title += ": " + t.title; continue; } seen.add(e); starts.push({ e, title: t.title, depth: t.depth }); }
    for (const s of whole.children) if (SKIP.test((s.dataset.id || "").split("/").pop()) && !seen.has(s)) { starts.push({ e: s, title: "", skip: true }); seen.add(s); }
    const meta = (t) => all(t).map((e) => tidy(e.textContent)).filter(Boolean);
    if (starts.every((s) => s.skip)) { const e = [...whole.children].find((c) => !SKIP.test((c.dataset.id || "").split("/").pop()) && words(c.textContent) > 0); if (e) { starts.push({ e, title: (meta("title")[0] || "The book").split(/ \/ |: |; /)[0], depth: 0 }); seen.add(e); } }   // no contents list to go by
    starts.sort((a, b) => (a.e === b.e ? 0 : a.e.compareDocumentPosition(b.e) & 4 ? -1 : 1));
    const late = [];   // books people already keep places in must not be renumbered: for those, short title pages go last
    // pages between a cover and the first entry in the contents belong to the book, not to the cover
    for (let i = 0; i < starts.length; i++) { const c = starts[i]; if (!c.skip || c.e.parentElement !== whole) continue; let e = c.e.nextElementSibling; if (!e || seen.has(e) || (starts[i + 1] && starts[i + 1].e === e)) continue; const r = document.createRange(); r.setStartBefore(e); if (starts[i + 1]) { if (!(e.compareDocumentPosition(starts[i + 1].e) & 4)) continue; r.setEndBefore(starts[i + 1].e); } else r.setEnd(whole, whole.childNodes.length); const n = words(r.toString()); if (n < 40) continue; if (o.tail && n <= 1500) { const box = document.createElement("div"); box.append(r.cloneContents()); late.push({ title: "Title pages", depth: 0, box, words: n, notes: true, front: true }); continue; } starts.splice(i + 1, 0, { e, title: n > 1500 ? (meta("title")[0] || "The book").split(/ \/ |: |; /)[0] : "Before the book begins", depth: 0, front: n <= 1500 }); seen.add(e); }
    if (!starts.length || (whole.firstChild && starts[0].e !== whole.firstChild)) starts.unshift({ e: whole.firstChild || whole, title: "Before the book begins", depth: 0, front: true });
    const chapters = [], skipped = []; let held = null, lead = null, tail = null;
    for (let i = 0; i < starts.length; i++) {
      const s = starts[i], r = document.createRange(); r.setStartBefore(s.e); if (starts[i + 1]) r.setEndBefore(starts[i + 1].e); else r.setEnd(whole, whole.childNodes.length);
      const box = document.createElement("div"); box.append(r.cloneContents());
      for (const e of [...box.querySelectorAll("section,div,p,span,h1,h2,h3")].reverse()) if (!e.firstChild && !e.dataset.id) e.remove();
      if (starts[i + 1] && !s.skip) {                    // a bare number at the very end belongs to the chapter after it
        const w = document.createTreeWalker(box, 4); let l = null, t; while ((t = w.nextNode())) if (/\S/.test(t.data)) l = t; let p = l && l.parentElement; while (p && p !== box && !BLOCK.test(p.tagName)) p = p.parentElement;
        if (p && p !== box && /^[IVXLC\d]{1,8}\.?$/.test(tidy(p.textContent)) && words(box.textContent) > 20) { tail = document.createElement("div"); tail.append(p); }
      }
      if (lead) { const f = box.querySelector("h1,h2,h3,h4,h5,h6,p") ; if (f && !s.skip) { f.before(...lead.childNodes); } lead = null; }
      lead = tail; tail = null;
      const n = words(box.textContent), img = box.querySelectorAll("img").length; if (s.skip || (!n && !img)) { if (n) skipped.push([(s.e.dataset.id || "").split("/").pop(), n]); continue; }
      const isNotes = /endnotes|footnotes/i.test((s.e.dataset.id || "").split("/").pop()) || /^(end)?notes$|^footnotes$/i.test(s.title);
      if (n < 14 && !img && !isNotes && starts[i + 1]) { held = held || []; held.push(box); continue; }   // a part title joins the chapter after it
      if (held) { for (const h of held.reverse()) box.prepend(...h.childNodes); held = null; }
      chapters.push({ title: s.title || "Untitled", depth: s.depth || 0, box, words: words(box.textContent), notes: isNotes, front: !!s.front || /^(contents|table of contents|list of illustrations|illustrations|index|errata|transcriber.*|inhalt|table des mati[eè]res|[ií]ndice|inhoud|tavola)\b/i.test(s.title) });
    }
    chapters.push(...late);
    if (legal) chapters.push({ title: "The source's licence", depth: 0, box: legal, words: words(legal.textContent), legal: true });
    const where = new Map(); chapters.forEach((c, i) => { for (const e of c.box.querySelectorAll("[data-id]")) if (!where.has(e.dataset.id)) where.set(e.dataset.id, i); });
    const tongue = tidy((all("language")[0] || {}).textContent); for (const c of chapters) c.title = nice(c.title, tongue);
    return { chapters, where, skipped, title: meta("title")[0], author: meta("creator"), lang: meta("language")[0], total: words(whole.textContent), kept: chapters.reduce((a, c) => a + (c.legal ? 0 : c.words), 0),
      async image(n) { const b = await z.bytes(n); if (!b) return null; const t = /\.svg$/i.test(n) ? "image/svg+xml" : /\.png$/i.test(n) ? "image/png" : /\.gif$/i.test(n) ? "image/gif" : "image/jpeg"; return URL.createObjectURL(new Blob([b], { type: t })); } };
  }
  return { open, words, tidy, BLOCK };
})();
