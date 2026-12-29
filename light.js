"use strict";
// The light behind the words. The page is dark and the letters are cut through it; a flame moves behind them.
// Every kind of book gets its own room: colour, how the flame behaves, and the type that suits it.
const ROOMS = {                       // a: glow, b: heart, f: flicker amount, s: flicker speed, y: how much it sways, r: rays, d: brightness
  ember: { a: [1, 0.56, 0.22], b: [1, 0.92, 0.72], f: 0.16, s: 1, y: 14, r: 1, d: 1, face: '"Hoefler Text","Iowan Old Style",Georgia,serif', w: 400, st: "normal" },
  ghost: { a: [0.42, 0.68, 0.70], b: [0.86, 0.97, 0.94], f: 0.42, s: 1.7, y: 26, r: 0.8, d: 0.74, face: 'Cochin,"Hoefler Text",Georgia,serif', w: 400, st: "normal" },
  sea: { a: [0.16, 0.56, 0.62], b: [0.84, 0.97, 0.95], f: 0.10, s: 0.35, y: 120, r: 1.15, d: 0.95, face: 'Baskerville,"Hoefler Text",Georgia,serif', w: 400, st: "normal" },
  crime: { a: [0.98, 0.74, 0.38], b: [1, 0.98, 0.90], f: 0.03, s: 0.5, y: 200, r: 1.35, d: 1.05, face: '"Bodoni 72",Didot,"Hoefler Text",serif', w: 500, st: "normal" },
  love: { a: [1, 0.42, 0.36], b: [1, 0.90, 0.82], f: 0.09, s: 0.7, y: 18, r: 0.8, d: 0.95, face: '"Hoefler Text","Iowan Old Style",Georgia,serif', w: 400, st: "italic" },
  wild: { a: [1, 0.40, 0.10], b: [1, 0.86, 0.56], f: 0.30, s: 1.5, y: 40, r: 1.2, d: 1.08, face: 'Baskerville,"Hoefler Text",Georgia,serif', w: 600, st: "normal" },
  still: { a: [0.93, 0.76, 0.48], b: [1, 0.97, 0.87], f: 0.03, s: 0.4, y: 4, r: 0.7, d: 0.95, face: '"Iowan Old Style","Palatino Nova",Palatino,Georgia,serif', w: 400, st: "normal" },
  dusk: { a: [0.62, 0.50, 0.78], b: [0.97, 0.92, 0.95], f: 0.12, s: 0.6, y: 12, r: 0.75, d: 0.8, face: 'Cochin,"Hoefler Text",Georgia,serif', w: 400, st: "normal" },
  odd: { a: [0.72, 0.80, 0.26], b: [0.98, 0.99, 0.80], f: 0.20, s: 1.1, y: 60, r: 1.1, d: 0.9, face: '"Bodoni 72",Didot,"Hoefler Text",serif', w: 400, st: "italic" },
  star: { a: [0.40, 0.50, 1], b: [0.90, 0.94, 1], f: 0.05, s: 0.5, y: 30, r: 1.4, d: 1, face: 'Didot,"Bodoni 72","Hoefler Text",serif', w: 400, st: "normal" },
};
const Light = (() => {
  const c = document.getElementById("light"), calm = matchMedia("(prefers-reduced-motion: reduce)"), HEAD = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D T0,T1,G;uniform vec2 R,L;uniform vec3 A,B;uniform vec4 K;uniform float t,mixv,I,rays,rad;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float cut(vec2 u){vec2 a=texture(T0,u).rg,b=texture(T1,u).rg;return a.r*smoothstep(K.x,K.x-.10,a.g/max(a.r,.004)*.9)*(1.-K.z)+b.r*smoothstep(K.y,K.y-.10,b.g/max(b.r,.004)*.9)*K.w;}`;
  const RAY = HEAD + `void main(){vec2 p=vec2(v.x,1.-v.y)*R,d=L-p;float a=0.,j=h1(p*.37);const int N=44;for(int i=0;i<N;i++){float s=(float(i)+j)/float(N);vec2 q=(p+d*s*.60)/R;a+=cut(q)*pow(1.-s,1.7);}a/=float(N);o=vec4(sqrt(a)+(h1(p*1.31+fract(t))-.5)/200.);}`;
  const END = HEAD + `void main(){vec2 u=vec2(v.x,1.-v.y),p=u*R;float r=length(p-L),at=1./(1.+pow(r/rad,2.));float m=smoothstep(.12,1.,cut(u)),a=texture(G,v).r;a*=a;
 float hp=n2(p*vec2(.55,.62))*.6+n2(p*1.9)*.4+n2(p*.012)*.2;
 float fire=.86+.28*n2(p*.012+vec2(t*.2,-t*.9));
 vec3 col=vec3(.0105,.0082,.0063)*(.6+hp*.6)+A*.034*I*at*(.72+hp*.4);
 col+=A*a*rays*2.7*I*at*(.86+.28*hp);
 vec3 back=mix(A*1.05,B*1.55,clamp(at*1.25,0.,1.))*(.40+1.25*at)*fire*mix(1.,I,.55);
 col=mix(col,back,m*.97);
 col*=1.-.30*pow(length((v-.5)*vec2(1.15,1.)),2.2);
 col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);col=pow(max(col,0.),vec3(1./2.2));col+=(h1(p*1.7+fract(t))-.5)*.016;o=vec4(col,1);}`;
  let g = null, P = [], fb = null, ftex = null, tex = [], dpr = 1, W = 0, H = 0, on = false, raf = 0, room = ROOMS.ember, cA = [...room.a], cB = [...room.b], cf = { ...room };
  let k0 = 1.2, k1 = 0, f0 = 1, f1 = 1, goal1 = 1.12, speed = 0.9, glow = 0, glowTo = 1, pos = [0, 0], to = [0, 0], span = null, hand = 0, hx = 0, hy = 0, last = 0, tall = 0.4, big = 0.4, slow = 0, frames = 0;
  const comp = (t, s) => { const k = g.createShader(t); g.shaderSource(k, s); g.compileShader(k); if (!g.getShaderParameter(k, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(k)); return k; };
  const VS = "#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}";
  function prog_(fs) { const p = g.createProgram(); g.attachShader(p, comp(g.VERTEX_SHADER, VS)); g.attachShader(p, comp(g.FRAGMENT_SHADER, fs)); g.bindAttribLocation(p, 0, "p"); g.linkProgram(p); const u = {}; return { p, u: (n) => u[n] || (u[n] = g.getUniformLocation(p, n)) }; }
  function newTex() { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return t; }
  function boot() {
    try { g = c.getContext("webgl2", { antialias: false, alpha: false }); if (!g) throw new Error("none");
      P = [prog_(RAY), prog_(END)]; g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); tex = [newTex(), newTex()]; ftex = newTex(); fb = g.createFramebuffer(); size();
    } catch (e) { console.warn("light", e.message); g = null; document.documentElement.classList.add("nogl"); }
  }
  c.addEventListener("webglcontextlost", (e) => { e.preventDefault(); g = null; document.documentElement.classList.add("nogl"); });
  function size() { if (!g) return; W = innerWidth; H = innerHeight; const max = navigator.maxTouchPoints > 0 ? 1.5 : 2; dpr = Math.min(devicePixelRatio || 1, max) * (slow ? 0.7 : 1); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const w = Math.max(2, Math.round(W * 0.5)), h = Math.max(2, Math.round(H * 0.5)); fb.w = w; fb.h = h; g.bindTexture(g.TEXTURE_2D, ftex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, ftex, 0); }
  function paint(box) {                                  // draws the words exactly where the page has set them; green carries the reading order
    const m = document.createElement("canvas"); m.width = c.width; m.height = c.height; const x = m.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, m.width, m.height); if (!box) return m; x.scale(m.width / W, m.height / H); const cs = getComputedStyle(box); x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.textBaseline = "alphabetic"; if ("letterSpacing" in x) x.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing; x.fontKerning = "normal";
    const ws = [...box.querySelectorAll("i")], mt = x.measureText("x"), asc = mt.fontBoundingBoxAscent, desc = mt.fontBoundingBoxDescent; span = null; const rs = ws.map((w) => w.getBoundingClientRect()); if (!rs.length) return m; const L = Math.min(...rs.map((r) => r.left)), R_ = Math.max(...rs.map((r) => r.right)), T = Math.min(...rs.map((r) => r.top)), B = Math.max(...rs.map((r) => r.bottom)); span = { L, R: R_, T, B, rs };
    ws.forEach((w, i) => { const r = rs[i], a = Math.round((i / Math.max(1, ws.length)) * 255), b = Math.round(((i + 1) / ws.length) * 255), gr = x.createLinearGradient(r.left, 0, r.right + 1, 0); gr.addColorStop(0, `rgb(255,${a},0)`); gr.addColorStop(1, `rgb(255,${b},0)`); x.fillStyle = gr; x.fillText(w.textContent, r.left, r.top + (r.height - asc - desc) / 2 + asc); }); return m;
  }
  function up(i, m) { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, tex[i]); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, m); }
  let box1 = null;
  function say(box, o = {}) {                            // the line before burns out while this one catches, word by word
    box1 = box; if (!g) return; [tex[0], tex[1]] = [tex[1], tex[0]]; const m = paint(box); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex[0]); up(1, m); k0 = k1; f0 = f1 * (o.cut ? 0 : 1); k1 = o.whole ? 1.12 : -0.02; f1 = 1; speed = o.whole ? 9 : 1.05 / Math.max(0.7, o.secs || 1.6); hand = Math.min(hand, performance.now() - 2500); start();
  }
  function redo() { if (!g) return; size(); if (box1 && box1.isConnected) { up(1, paint(box1)); f0 = 0; } if (on) draw(performance.now()); }
  function draw(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; const ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r)), t = now / 1000;
    k1 = Math.min(1.12, k1 + dt * speed); f0 = Math.max(0, f0 - dt * 1.7); big = ease(big, tall, 5); glow = ease(glow, glowTo, glowTo > glow ? 1.6 : 4); for (let i = 0; i < 3; i++) { cA[i] = ease(cA[i], room.a[i], 1.8); cB[i] = ease(cB[i], room.b[i], 1.8); } for (const q of ["f", "s", "y", "r", "d"]) cf[q] = ease(cf[q], room[q], 1.8);
    if (span) { const q = Math.max(0, Math.min(1, k1)), r = span.rs[Math.min(span.rs.length - 1, Math.floor(q * span.rs.length))], near = hx > span.L - 170 && hx < span.R + 170 && hy > span.T - 130 && hy < span.B + 130, held = near && now - hand < 2600; if (held) to = [hx, hy]; else if (k1 < 1.02) to = [r.left + r.width * 0.7, (r.top + r.bottom) / 2 + 6]; else to = [(span.L + span.R) / 2 + Math.sin(t * 0.33) * (span.R - span.L) * 0.22, (span.T + span.B) / 2 + Math.sin(t * 0.21) * 16]; }
    const v = calm.matches ? 0 : 1; pos[0] = ease(pos[0], to[0], now - hand < 2600 ? 7 : 2.6); pos[1] = ease(pos[1], to[1], now - hand < 2600 ? 7 : 2.6);
    const fl = v * cf.f * (0.5 * Math.sin(t * 9.1 * cf.s) * Math.sin(t * 3.7 * cf.s + 1) + 0.35 * Math.sin(t * 17.3 * cf.s + Math.sin(t * 2.1)) + 0.6 * Math.min(0, Math.sin(t * 0.9 * cf.s) * Math.sin(t * 2.3 * cf.s) + 0.55) * -1), sway = v * cf.y;
    const L = [pos[0] + sway * 0.5 * Math.sin(t * 0.7 * Math.max(0.6, cf.s)), pos[1] + Math.min(16, sway * 0.18) * Math.sin(t * 1.1)], I = glow * cf.d * Math.max(0.25, 1 + fl) * (0.8 + big * 0.42), rad = Math.max(190, Math.min(W, 1500) * (0.17 + big * 0.24));
    const set_ = (p) => { g.useProgram(p.p); g.uniform1i(p.u("T0"), 0); g.uniform1i(p.u("T1"), 1); g.uniform1i(p.u("G"), 2); g.uniform2f(p.u("R"), W, H); g.uniform2f(p.u("L"), L[0], L[1]); g.uniform3f(p.u("A"), ...cA); g.uniform3f(p.u("B"), ...cB); g.uniform4f(p.u("K"), k0, k1, 1 - f0 * f0, f1); g.uniform1f(p.u("t"), v ? t % 1000 : 3); g.uniform1f(p.u("I"), I); g.uniform1f(p.u("rays"), cf.r); g.uniform1f(p.u("rad"), rad); };
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex[0]); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, tex[1]); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, null);
    g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, fb.w, fb.h); set_(P[0]); g.drawArrays(g.TRIANGLES, 0, 3); g.bindTexture(g.TEXTURE_2D, ftex); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, c.width, c.height); set_(P[1]); g.drawArrays(g.TRIANGLES, 0, 3); frames++;
  }
  let gap = 16;
  function loop(now) { raf = 0; if (!on || !g) return; const d = now - last; if (d < 200) gap = gap * 0.95 + d * 0.05; if (!slow && frames > 120 && gap > 36) { slow = 1; redo(); } draw(now); raf = requestAnimationFrame(loop); }
  function start() { on = true; if (!raf && g) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; hand = performance.now(); hx = e.clientX; hy = e.clientY; }, { passive: true });
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(redo, 90); });
  boot(); pos = [innerWidth * 0.4, innerHeight * 0.5]; to = [...pos];
  return { say, start, stop() { on = false; }, room(n) { room = ROOMS[n] || ROOMS.ember; }, dim(v) { glowTo = v; }, tall(v) { tall = v; }, hush() { hand = 0; }, get gl() { return !!g; }, state: () => ({ k1, f0, glow, pos, on, gap, dpr, frames }), whole() { k1 = 1.12; } };
})();
