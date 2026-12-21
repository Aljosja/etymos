// Het weefsel: canvas, veerphysics, camera en gebaren.
import { REL, groupOf } from './langs.js';

const STEP = 1 / 120;           // vaste tijdstap van de physics
const MIN_K = 0.28, MAX_K = 3.2;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Gedempte veer op één getal. Doel en snelheid mogen op elk moment veranderen. */
const spring = (o, p, v, target, k, c, dt) => { o[v] += ((target - o[p]) * k - o[v] * c) * dt; o[p] += o[v] * dt; };

export class Web {
  constructor(canvas, linen, { onTap, onEmpty }) {
    Object.assign(this, { canvas, linen, onTap, onEmpty });
    this.ctx = canvas.getContext('2d');
    this.nodes = new Map(); this.edges = new Map(); this.rings = [];
    this.cam = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, tx: 0, ty: 0, tz: 0, follow: true };
    this.inset = { top: 0, bottom: 0, left: 0, right: 0 };
    this.time = 0; this.acc = 0; this.last = 0; this.calm = 0; this.slow = 0; this.maxDpr = 2; this.frame = 0;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.motion.addEventListener('change', () => this.wake());
    this.pointers = new Map(); this.trail = []; this.focus = null;
    this.bindGestures();
    new ResizeObserver(() => this.resize()).observe(canvas);
    document.addEventListener('visibilitychange', () => { this.last = 0; this.wake(); });
    document.fonts?.addEventListener('loadingdone', () => { for (const n of this.nodes.values()) this.measure(n); this.wake(); });
    this.resize();
  }
  get still() { return this.motion.matches; }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, this.maxDpr);
    this.w = r.width; this.h = r.height; this.dpr = dpr;
    this.canvas.width = Math.round(r.width * dpr); this.canvas.height = Math.round(r.height * dpr);
    if (this.fitBox) this.aim();
    this.wake();
  }
  setInset(i) { Object.assign(this.inset, i); if (this.fitBox && this.cam.follow) this.aim(); this.wake(); }
  setColors(c) { this.colors = c; this.wake(); }

  /* -------------------------------------------------------------- inhoud */

  measure(n) {
    const c = this.ctx;
    n.font = n.lang === 'nl' || n.kind !== 'word' ? '600 17px Bricolage, system-ui, sans-serif' : 'italic 19px Gentium, Georgia, serif';
    c.font = n.font;
    n.tw = c.measureText(n.label).width;
    c.font = '500 11px Bricolage, system-ui, sans-serif';
    n.sw = n.sub ? c.measureText(n.sub).width : 0;
    n.w = Math.max(n.tw, n.sw) + (n.kind === 'more' ? 22 : 30);
    n.h = n.sub ? 47 : 38;
  }

  /** Tik: het woord groeit en de camera vertrekt meteen, nog voordat de data er is. */
  promote(id) {
    const n = this.nodes.get(id);
    this.focus = id;
    if (!n) return;
    n.active = true; n.leaving = false; n.vs += 3.5;
    this.rings.push({ id, t: 0 });
    this.fitBox = null; this.cam.follow = true;
    this.cam.tx = n.x; this.cam.ty = n.y; this.cam.tz = Math.max(this.cam.z, Math.log(0.85));
    this.offsetTarget();
    this.wake();
  }

  /**
   * Weeft het web rond `focus`. Items krijgen een rustplek ten opzichte van hun ouder;
   * veren trekken ze daarheen, dus een nieuw web kan een lopend web op elk moment overnemen.
   */
  weave(focus, items, trail) {
    const seen = new Set([focus.id, ...items.map((i) => i.id)]);
    let f = this.nodes.get(focus.id);
    if (!f) {
      f = this.spawn(focus, null, 0);
      const c = this.nodes.size > 1 && this.cam;
      if (c) { f.x = c.x; f.y = c.y; }
    }
    Object.assign(f, focus);
    f.active = true; f.leaving = false; f.anchor = null; f.hx = f.x; f.hy = f.y; f.px = f.py = 0; f.kind = 'word';
    this.focus = focus.id; this.measure(f);
    const box = this.layout(f, items);

    items.forEach((it, i) => {
      let n = this.nodes.get(it.id);
      const p = this.nodes.get(it.from) || f;
      if (!n) n = this.spawn(it, p, 0.03 + it.depth * 0.075 + (i % 9) * 0.028);
      Object.assign(n, { label: it.label, sub: it.sub, kind: it.kind, active: true, leaving: false, anchor: p, ax: it.x - (p === f ? 0 : p.px), ay: it.y - (p === f ? 0 : p.py) });
      n.px = it.x; n.py = it.y;
      this.measure(n);
      this.connect(it.from, it.id, it.rel, n.wait);
    });

    // Het pad waarlangs je kwam blijft zichtbaar, zachter; de rest rolt zich op.
    const path = trail.filter((id) => id !== focus.id && this.nodes.has(id)).slice(-4);
    let prev = f;
    for (const id of path.reverse()) {
      const n = this.nodes.get(id);
      if (seen.has(id)) { prev = n; continue; }
      if (!this.edges.has(id < prev.id ? id + '|' + prev.id : prev.id + '|' + id)) break; // gezocht, niet aangetikt: geen draad, dus loslaten
      let dx = n.x - prev.x, dy = n.y - prev.y; const d = Math.hypot(dx, dy) || 1, far = prev === f ? 330 : 170;
      if (d < 1.5) { dx = 1; dy = 0.2; }
      Object.assign(n, { active: false, leaving: false, anchor: prev, ax: (dx / d) * far, ay: (dy / d) * far });
      seen.add(id); prev = n;
    }
    for (const n of this.nodes.values()) if (!seen.has(n.id)) { n.leaving = true; n.active = false; }

    this.fitBox = box; this.fitNode = f; this.cam.follow = true; this.aim();
    if (this.still) this.settle();
    this.calm = 0; this.wake();
  }

  spawn(it, from, wait) {
    const ang = Math.random() * TAU;
    const n = { ...it, x: (from?.x ?? 0) + Math.cos(ang) * 2, y: (from?.y ?? 0) + Math.sin(ang) * 2, vx: 0, vy: 0, s: 0, vs: 0, a: 0, va: 0, wait, born: false, seed: Math.random() * 100, px: 0, py: 0, ax: 0, ay: 0, from };
    this.measure(n); this.nodes.set(it.id, n);
    return n;
  }
  connect(a, b, rel, wait = 0) {
    const id = a < b ? a + '|' + b : b + '|' + a;
    const have = this.edges.get(id);
    if (have) { have.kind = REL[rel]?.[0] || 'der'; return; }
    this.edges.set(id, { id, a, b, kind: REL[rel]?.[0] || 'der', g: 0, vg: 0, wait: wait + 0.02, bend: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.07), mx: null, my: 0, mvx: 0, mvy: 0 });
  }

  /** Rustplekken: omhoog is ouder, opzij is verwant, omlaag is jonger. */
  layout(f, items) {
    const by = new Map(items.map((i) => [i.id, i])), GAP = 16, ROW = 86;
    for (const it of items) { this.measure(it); it.depth = it.from === f.id ? 1 : (by.get(it.from)?.depth || 0) + 1; }
    const ups = items.filter((i) => i.zone === 'up');
    const kids = (id) => ups.filter((i) => i.from === id);
    const span = (i) => (i.span = Math.max(i.w + GAP, kids(i.id).reduce((s, k) => s + span(k), 0)));
    const wide = Math.max(300, Math.min(520, (this.w - this.inset.left - this.inset.right) / 0.82));
    const place = (id, cx, y) => {
      const list = kids(id); if (!list.length) return;
      const total = list.reduce((s, k) => s + span(k), 0);
      const squeeze = total > wide && list.length > 1;
      const scale = squeeze ? wide / total : 1;
      let x = cx - (total * scale) / 2;
      list.forEach((k, i) => {
        k.x = x + (k.span * scale) / 2 + (list.length === 1 && k.depth > 1 ? (k.depth % 2 ? 9 : -9) : 0);
        k.y = y - ROW - (squeeze && i % 2 ? 50 : 0) - (k.depth === 1 ? 10 : 0);
        x += k.span * scale; place(k.id, k.x, k.y);
      });
    };
    place(f.id, 0, 0);

    const near = new Map(); // verwanten naast hun gedeelde voorouder
    for (const it of items.filter((i) => i.zone === 'sib')) {
      const p = by.get(it.from) || f, n = near.get(it.from) || 0; near.set(it.from, n + 1);
      const side = (p.depth + n) % 2 ? 1 : -1;
      it.x = (p.x || 0) + side * (p.w / 2 + 30 + it.w / 2); it.y = (p.y || 0) + (n > 1 ? 44 : 0) - 8;
    }
    const fw = f.w * 1.3, sides = items.filter((i) => i.zone === 'side');
    const below = fw > wide * 0.42;
    sides.forEach((it, i) => {
      const s = i % 2 ? 1 : -1, r = Math.floor(i / 2);
      it.x = s * ((below ? 26 : fw / 2 + 30) + it.w / 2 - r * 6); it.y = (below ? 78 : 14) + r * 54;
    });
    let y = Math.max(92, sides.length ? (below ? 78 : 14) + Math.ceil(sides.length / 2) * 54 + 34 : 0);
    let row = [], rw = 0;
    const flush = () => { let x = -(rw - GAP) / 2; for (const it of row) { it.x = x + it.w / 2; it.y = y + (row.indexOf(it) % 2 ? 7 : -3); x += it.w + GAP; } y += 60; row = []; rw = 0; };
    for (const it of items.filter((i) => i.zone === 'down')) { if (row.length && rw + it.w > wide) flush(); row.push(it); rw += it.w + GAP; }
    if (row.length) flush();

    const b = { l: -fw / 2, r: fw / 2, t: -34, b: 34 };
    for (const it of items) { b.l = Math.min(b.l, it.x - it.w / 2); b.r = Math.max(b.r, it.x + it.w / 2); b.t = Math.min(b.t, it.y - it.h / 2); b.b = Math.max(b.b, it.y + it.h / 2); }
    return b;
  }

  /** Richt de camera zo dat het hele web past in de ruimte tussen zoekbalk en paneel. */
  aim() {
    const { fitBox: b, fitNode: f, inset, cam } = this;
    if (!b) return;
    const vw = this.w - inset.left - inset.right - 28, vh = this.h - inset.top - inset.bottom - 34;
    const want = Math.min(vw / (b.r - b.l), vh / (b.b - b.t));
    const k = clamp(want, Math.min(0.62, MAX_K), 1.12);
    cam.tz = Math.log(k);
    let cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2;
    // Past het niet, houd dan in elk geval het gekozen woord ruim in beeld.
    const mx = Math.max(0, vw / k / 2 - f.w * 0.8), my = Math.max(0, vh / k / 2 - 60);
    cx = clamp(cx, -mx, mx); cy = clamp(cy, -my, my);
    cam.tx = f.hx + cx; cam.ty = f.hy + cy;
    this.offsetTarget();
  }
  offsetTarget() {
    const { inset, cam } = this, k = Math.exp(cam.tz);
    cam.tx -= (inset.left - inset.right) / 2 / k; cam.ty -= (inset.top - inset.bottom) / 2 / k;
  }
  recenter() { this.cam.follow = true; this.fling = null; this.aim(); this.wake(); }
  zoomBy(f) { this.zoomAt(this.w / 2, this.h / 2, f, true); }

  /* -------------------------------------------------------------- physics */

  step(dt) {
    this.time += dt;
    let energy = 0;
    const list = [...this.nodes.values()];
    for (const n of list) {
      if (!n.born) { n.wait -= dt; if (n.wait > 0) { if (n.from) { n.x = n.from.x; n.y = n.from.y; } continue; } n.born = true; if (n.anchor) { n.vx = n.ax * 3.2 + n.anchor.vx * 0.5; n.vy = n.ay * 3.2 + n.anchor.vy * 0.5; } }
      const held = this.drag?.node === n;
      if (n.leaving) { const p = n.anchor || n.from; if (p) { n.vx += (p.x - n.x) * 60 * dt; n.vy += (p.y - n.y) * 60 * dt; } }
      else if (!held) {
        const gx = n.anchor ? n.anchor.x + n.ax : n.hx, gy = n.anchor ? n.anchor.y + n.ay : n.hy;
        const k = n.active ? 95 : 34;
        const fx = (gx - n.x) * k, fy = (gy - n.y) * k;
        n.vx += fx * dt; n.vy += fy * dt;
        if (n.anchor && n.anchor.born && this.drag?.node !== n.anchor) { const back = n.id === this.focus ? 0 : 0.05; n.anchor.vx -= fx * back * dt; n.anchor.vy -= fy * back * dt; }
      }
      const damp = Math.exp(-(n.leaving ? 16 : 12.5) * dt);
      n.vx *= damp; n.vy *= damp;
    }
    // Labels duwen elkaar weg als rechthoeken: brede woorden krijgen vanzelf meer ruimte.
    for (let i = 0; i < list.length; i++) {
      const a = list[i]; if (!a.born || a.leaving) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]; if (!b.born || b.leaving) continue;
        const sa = a.id === this.focus ? 1.3 : 1, sb = b.id === this.focus ? 1.3 : 1;
        const dx = b.x - a.x, dy = b.y - a.y;
        const ox = (a.w * sa + b.w * sb) / 2 + 12 - Math.abs(dx), oy = (a.h * sa + b.h * sb) / 2 + 11 - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        const ma = a.id === this.focus ? 0.12 : a.active ? 1 : 1.8, mb = b.id === this.focus ? 0.12 : b.active ? 1 : 1.8;
        const f = Math.min(ox, oy) * 260 * dt * Math.min(a.s, b.s, 1);
        // Duw richting de rustplek, niet naar de kant waar ze toevallig zijn: anders lopen passerende labels vast.
        const both = a.active && b.active, gx = both ? b.px - a.px : dx, gy = both ? b.py - a.py : dy;
        if (oy < ox) { const s = (Math.abs(gy) > 4 ? gy : dy) < 0 ? -1 : 1; a.vy -= s * f * ma; b.vy += s * f * mb; } else { const s = (Math.abs(gx) > 4 ? gx : dx) < 0 ? -1 : 1; a.vx -= s * f * ma; b.vx += s * f * mb; }
      }
    }
    for (const n of list) {
      if (!n.born) { energy += 1; continue; }
      if (this.drag?.node === n) { n.vx = (this.drag.x - n.x) / 0.03; n.vy = (this.drag.y - n.y) / 0.03; }
      n.x += n.vx * dt; n.y += n.vy * dt;
      const size = n.leaving ? 0 : (n.id === this.focus ? 1.3 : n.active ? 1 : 0.8) * (this.pressed === n ? 0.92 : 1);
      spring(n, 's', 'vs', size, 210, 18, dt);
      spring(n, 'a', 'va', n.leaving ? 0 : n.active ? 1 : 0.5, 130, 22, dt);
      energy += Math.abs(n.vx) + Math.abs(n.vy) + Math.abs(n.vs) * 30 + Math.abs(n.va) * 30;
      if (n.leaving && n.s < 0.04) this.nodes.delete(n.id);
    }
    for (const e of this.edges.values()) {
      const a = this.nodes.get(e.a), b = this.nodes.get(e.b);
      if (!a || !b) { this.edges.delete(e.id); continue; }
      if (e.wait > 0) { e.wait -= dt; continue; }
      const gone = a.leaving || b.leaving;
      spring(e, 'g', 'vg', gone ? 0 : 1, 85, 15, dt);
      // Het midden van de draad sleept na: zo golft hij bij beweging.
      const dx = b.x - a.x, dy = b.y - a.y, tx = (a.x + b.x) / 2 - dy * e.bend, ty = (a.y + b.y) / 2 + dx * e.bend;
      if (e.mx === null) { e.mx = tx; e.my = ty; }
      spring(e, 'mx', 'mvx', tx, 240, 13, dt); spring(e, 'my', 'mvy', ty, 240, 13, dt);
    }
    this.rings = this.rings.filter((r) => (r.t += dt) < 0.7);
    energy += this.rings.length * 50 + this.stepCamera(dt);
    return energy;
  }

  stepCamera(dt) {
    const c = this.cam;
    if (this.pointers.size && !this.drag) return 10;
    if (c.follow && this.still) { c.x = c.tx; c.y = c.ty; c.z = c.tz; c.vx = c.vy = c.vz = 0; return 0; }
    if (c.follow) {
      const k = 62, d = 14.5;
      spring(c, 'z', 'vz', c.tz, k, d, dt); spring(c, 'x', 'vx', c.tx, k, d, dt); spring(c, 'y', 'vy', c.ty, k, d, dt);
      return (Math.abs(c.vx) + Math.abs(c.vy)) + Math.abs(c.vz) * 100;
    }
    const f = this.fling; // uitrollen na slepen of knijpen
    if (!f) { c.vx = c.vy = c.vz = 0; return 0; }
    const damp = Math.exp(-3.6 * dt), k = Math.exp(c.z);
    c.x -= (f.vx / k) * dt; c.y -= (f.vy / k) * dt; f.vx *= damp; f.vy *= damp;
    if (Math.abs(f.vz) > 0.01) { this.zoomAt(f.x, f.y, Math.exp(f.vz * dt)); f.vz *= Math.exp(-6.5 * dt); }
    if (f.toZ !== undefined) { const d = (f.toZ - c.z); this.zoomAt(f.x, f.y, Math.exp(d * (1 - Math.exp(-11 * dt)))); if (Math.abs(d) < 0.002) f.toZ = undefined; }
    const e = Math.hypot(f.vx, f.vy) + Math.abs(f.vz) * 100 + (f.toZ !== undefined ? 50 : 0);
    if (e < 3) this.fling = null;
    return e;
  }

  /** Verminderde beweging: reken het eindbeeld in één keer uit. */
  settle() {
    for (const n of this.nodes.values()) n.wait = 0;
    for (const e of this.edges.values()) e.wait = 0;
    for (let i = 0; i < 420; i++) this.step(STEP);
    const c = this.cam; c.x = c.tx; c.y = c.ty; c.z = c.tz; c.vx = c.vy = c.vz = 0; this.rings = [];
  }

  /* -------------------------------------------------------------- lus */

  wake() { this.calm = 0; if (!this.raf && !document.hidden) this.raf = requestAnimationFrame((t) => this.loop(t)); }
  loop(t) {
    this.raf = 0;
    if (document.hidden) return;
    const gap = this.last ? (t - this.last) / 1000 : STEP * 2;
    this.last = t; this.frame++;
    this.acc += Math.min(gap, 0.05);
    let energy = 0;
    while (this.acc >= STEP) { energy = this.step(STEP); this.acc -= STEP; }
    this.calm = energy < 14 && !this.pointers.size ? this.calm + gap : 0;
    // In rust alleen nog ademen: halve beeldsnelheid spaart de accu.
    if (this.calm < 1.5 || this.frame % 2) this.draw();
    // Structureel te traag? Teken dan met minder pixels.
    if (gap > 0.024 && gap < 0.2 && this.calm === 0) { if (++this.slow > 45 && this.maxDpr > 1.25) { this.maxDpr = Math.max(1.25, this.maxDpr - 0.4); this.slow = 0; this.resize(); } } else if (this.slow > 0) this.slow -= 0.5;
    if (this.still && this.calm > 0.3) { this.last = 0; return; }
    this.raf = requestAnimationFrame((x) => this.loop(x));
  }

  /* -------------------------------------------------------------- tekenen */

  breathe(n) {
    if (this.still || this.drag?.node === n) return [n.x, n.y];
    const t = this.time * 0.75 + n.seed;
    return [n.x + Math.sin(t) * 2.4, n.y + Math.cos(t * 0.83) * 3];
  }

  draw() {
    const { ctx: c, cam, dpr, colors } = this;
    if (!colors || !this.w) return;
    const k = Math.exp(cam.z), ox = this.w / 2 - cam.x * k, oy = this.h / 2 - cam.y * k;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(dpr * k, 0, 0, dpr * k, ox * dpr, oy * dpr);
    if (this.linen) { const T = 48; this.linen.style.transform = `translate3d(${((ox % T) + T) % T}px,${((oy % T) + T) % T}px,0)`; }
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const n of this.nodes.values()) [n.rx, n.ry] = this.breathe(n);
    for (const e of this.edges.values()) this.drawThread(c, e);
    for (const r of this.rings) {
      const n = this.nodes.get(r.id); if (!n) continue;
      const p = 1 - Math.pow(1 - r.t / 0.7, 3), g = p * 44;
      c.globalAlpha = (1 - p) * 0.9; c.strokeStyle = this.dye(n); c.lineWidth = 3; c.setLineDash([9, 8]);
      pill(c, n.rx, n.ry, n.w * n.s + g * 2, n.h * n.s + g * 2); c.stroke(); c.setLineDash([]);
    }
    const f = this.nodes.get(this.focus);
    for (const n of this.nodes.values()) if (n !== f) this.drawNode(c, n);
    if (f) this.drawNode(c, f);
    c.globalAlpha = 1;
  }
  dye(n) { return this.colors.dyes[n.kind === 'home' ? 'nl' : groupOf(n.lang)][0]; }

  drawThread(c, e) {
    const a = this.nodes.get(e.a), b = this.nodes.get(e.b);
    if (!a || !b || e.mx === null || e.g <= 0.01) return;
    const g = Math.min(1, e.g);
    const mx = e.mx + (a.rx - a.x + b.rx - b.x) / 2, my = e.my + (a.ry - a.y + b.ry - b.y) / 2;
    // Deel van de kromme tot g: de draad groeit van a naar b.
    const q1x = a.rx + (mx - a.rx) * g, q1y = a.ry + (my - a.ry) * g;
    const l2x = mx + (b.rx - mx) * g, l2y = my + (b.ry - my) * g;
    const ex = q1x + (l2x - q1x) * g, ey = q1y + (l2y - q1y) * g;
    c.globalAlpha = Math.max(0, Math.min(a.a, b.a, 1)) * (a.active && b.active ? 0.95 : 0.6);
    c.strokeStyle = this.colors.threads[e.kind];
    const line = () => { c.beginPath(); c.moveTo(a.rx, a.ry); c.quadraticCurveTo(q1x, q1y, ex, ey); c.stroke(); };
    if (e.kind === 'inh') { c.lineWidth = 4.2; line(); }
    else if (e.kind === 'bor') { c.lineWidth = 3.4; c.setLineDash([11, 9]); line(); c.setLineDash([]); }
    else if (e.kind === 'der') { c.lineWidth = 3.6; c.setLineDash([0.1, 7.5]); line(); c.setLineDash([]); }
    else if (e.kind === 'comp') { c.lineWidth = 6.4; line(); c.strokeStyle = this.colors.ground; c.lineWidth = 2.4; c.globalAlpha = 1; line(); }
    else {
      c.lineWidth = 1.9; c.beginPath();
      const len = Math.hypot(b.rx - a.rx, b.ry - a.ry), n = Math.max(8, Math.min(26, Math.round(len / 6)));
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * g, u = 1 - t;
        const x = u * u * a.rx + 2 * u * t * mx + t * t * b.rx, y = u * u * a.ry + 2 * u * t * my + t * t * b.ry;
        const w = Math.sin((t * len) / 5.2) * 3, nx = -(b.ry - a.ry) / (len || 1), ny = (b.rx - a.rx) / (len || 1);
        if (i) c.lineTo(x + nx * w, y + ny * w); else c.moveTo(x, y);
      }
      c.stroke();
    }
  }

  drawNode(c, n) {
    if (!n.born || n.s <= 0.02) return;
    const focus = n.id === this.focus;
    const [fill, ink, edge] = n.kind === 'more' ? this.colors.more : this.colors.dyes[n.kind === 'home' ? 'nl' : groupOf(n.lang)];
    c.save();
    c.globalAlpha = clamp(n.a, 0, 1);
    c.translate(n.rx, n.ry);
    // Een vleugje rek in de bewegingsrichting.
    const sp = Math.min(0.12, Math.hypot(n.vx, n.vy) / 9000), hor = Math.abs(n.vx) > Math.abs(n.vy) ? 1 : -1;
    const br = focus && !this.still ? 1 + Math.sin(this.time * 1.5) * 0.012 : 1;
    c.scale(n.s * br * (1 + sp * hor), n.s * br * (1 - sp * hor));
    pill(c, 0, 3.2, n.w, n.h); c.fillStyle = edge; c.fill();           // dikte van de stof
    pill(c, 0, 0, n.w, n.h); c.fillStyle = fill; c.fill();
    if (focus || n.kind === 'more') { c.strokeStyle = ink; c.globalAlpha *= focus ? 0.75 : 0.4; c.lineWidth = 1.3; c.setLineDash([4.5, 4]); if (focus && !this.still) c.lineDashOffset = -this.time * 5; pill(c, 0, 0, n.w - 7, n.h - 7); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; c.globalAlpha = clamp(n.a, 0, 1); }
    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.font = n.font; c.fillText(n.label, 0, n.sub ? 1.5 : 6);
    if (n.sub) { c.font = '500 11px Bricolage, system-ui, sans-serif'; c.fillText(n.sub, 0, 15.5); }
    c.restore();
  }

  /* -------------------------------------------------------------- gebaren */

  world(sx, sy) { const k = Math.exp(this.cam.z); return [(sx - this.w / 2) / k + this.cam.x, (sy - this.h / 2) / k + this.cam.y]; }
  screen(id) { const n = this.nodes.get(id), k = Math.exp(this.cam.z); return n && { x: (n.x - this.cam.x) * k + this.w / 2, y: (n.y - this.cam.y) * k + this.h / 2, w: n.w * n.s * k, h: n.h * n.s * k }; }

  /** Raakvlak van minstens 44 x 44 px, hoe ver je ook bent uitgezoomd. */
  hit(sx, sy) {
    let best = null, score = Infinity;
    for (const n of this.nodes.values()) {
      if (n.leaving || !n.born) continue;
      const p = this.screen(n.id), dx = Math.abs(sx - p.x), dy = Math.abs(sy - p.y);
      if (dx > Math.max(22, p.w / 2 + 3) || dy > Math.max(22, p.h / 2 + 3)) continue;
      const d = (dx / Math.max(p.w, 1)) ** 2 + (dy / Math.max(p.h, 1)) ** 2 + (n.active ? 0 : 1);
      if (d < score) { score = d; best = n; }
    }
    return best;
  }
  zoomAt(sx, sy, factor) {
    const c = this.cam, [wx, wy] = this.world(sx, sy);
    c.z = clamp(c.z + Math.log(factor), Math.log(MIN_K), Math.log(MAX_K));
    const k = Math.exp(c.z); c.x = wx - (sx - this.w / 2) / k; c.y = wy - (sy - this.h / 2) / k;
  }
  smoothZoom(x, y, factor) {
    const from = this.fling?.toZ ?? this.cam.z;
    this.free(); this.fling = { vx: 0, vy: 0, vz: 0, x, y, toZ: clamp(from + Math.log(factor), Math.log(MIN_K), Math.log(MAX_K)) };
    this.wake();
  }
  free() { this.cam.follow = false; this.cam.vx = this.cam.vy = this.cam.vz = 0; }

  bindGestures() {
    const el = this.canvas, P = this.pointers;
    let start = null, track = [], pinch = null, lastTap = null;
    const at = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const mid = () => { const [a, b] = [...P.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    const note = (x, y, z) => { const t = performance.now(); track.push({ t, x, y, z }); while (track.length > 2 && t - track[0].t > 90) track.shift(); };
    const speed = () => {
      const a = track[0], b = track.at(-1), dt = b && (b.t - a.t) / 1000;
      if (!dt || dt < 0.008 || performance.now() - b.t > 70) return { vx: 0, vy: 0, vz: 0 };
      return { vx: clamp((b.x - a.x) / dt, -4500, 4500), vy: clamp((b.y - a.y) / dt, -4500, 4500), vz: clamp((b.z - a.z) / dt, -5, 5) };
    };

    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button) return;
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer al weg */ }
      const p = at(e); P.set(e.pointerId, p);
      if (P.size === 1) {
        this.pressed = this.hit(p.x, p.y);
        start = { ...p, t: performance.now(), node: this.pressed, moved: false }; track = []; note(p.x, p.y, 0);
        this.wasMoving = !!this.fling; this.fling = null;
      } else if (P.size === 2) {
        this.pressed = null; if (this.drag) this.dropNode({ vx: 0, vy: 0 });
        start = null; this.free(); this.fling = null; pinch = mid(); track = []; note(pinch.x, pinch.y, this.cam.z);
      }
      this.wake();
    });
    el.addEventListener('pointermove', (e) => {
      const old = P.get(e.pointerId);
      if (!old) { if (e.pointerType === 'mouse') { const p = at(e); el.style.cursor = this.hit(p.x, p.y) ? 'pointer' : 'grab'; } return; }
      const p = at(e); P.set(e.pointerId, p);
      if (P.size === 2 && pinch) {
        const m = mid(), c = this.cam, k = Math.exp(c.z);
        c.x -= (m.x - pinch.x) / k; c.y -= (m.y - pinch.y) / k;
        this.zoomAt(m.x, m.y, m.d / pinch.d); pinch = m; note(m.x, m.y, c.z);
      } else if (start) {
        if (!start.moved && Math.hypot(p.x - start.x, p.y - start.y) > (e.pointerType === 'mouse' ? 4 : 8)) {
          start.moved = true; this.pressed = null;
          if (start.node) { const [x, y] = this.world(p.x, p.y); this.drag = { node: start.node, dx: start.node.x - x, dy: start.node.y - y, x: start.node.x, y: start.node.y }; }
          else this.free();
        }
        if (start.moved) {
          note(p.x, p.y, 0);
          if (this.drag) { const [x, y] = this.world(p.x, p.y); this.drag.x = x + this.drag.dx; this.drag.y = y + this.drag.dy; }
          else { const k = Math.exp(this.cam.z); this.cam.x -= (p.x - old.x) / k; this.cam.y -= (p.y - old.y) / k; }
        }
      }
      this.wake();
    });
    const up = (e) => {
      if (!P.has(e.pointerId)) return;
      const p = P.get(e.pointerId); P.delete(e.pointerId);
      if (pinch) {
        if (P.size === 1) { const s = speed(); this.pinchEnd = { ...s, x: pinch.x, y: pinch.y }; const [q] = P.values(); start = { ...q, node: null, moved: true }; track = []; note(q.x, q.y, 0); pinch = null; if (Math.abs(s.vz) > 0.3) this.pinchAt = performance.now(); }
        return this.wake();
      }
      const s = start; start = null; this.pressed = null;
      if (!s || e.type === 'pointercancel') { if (this.drag) this.dropNode({ vx: 0, vy: 0 }); return this.wake(); }
      if (s.moved) {
        const v = speed();
        if (this.drag) this.dropNode(v);
        else {
          this.fling = { ...v, vz: 0, x: p.x, y: p.y };
          if (this.pinchEnd && performance.now() - this.pinchAt < 160) this.fling = { ...this.pinchEnd }; // beide vingers los: zoom rolt uit
        }
        this.pinchEnd = null;
      } else {
        const now = performance.now(), twice = lastTap && now - lastTap.t < 320 && Math.hypot(lastTap.x - p.x, lastTap.y - p.y) < 34;
        lastTap = twice ? null : { t: now, x: p.x, y: p.y };
        if (twice) this.smoothZoom(p.x, p.y, 1.8);
        else if (s.node) this.onTap(s.node);
        else if (!this.wasMoving) this.onEmpty?.();
      }
      this.wake();
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = at(e), unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
      const wheel = !e.ctrlKey && (e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 100 && Number.isInteger(e.deltaY)));
      if (wheel) this.smoothZoom(p.x, p.y, Math.exp(clamp(-e.deltaY * unit, -240, 240) * 0.0022));
      else if (e.ctrlKey) { this.free(); this.fling = null; this.zoomAt(p.x, p.y, Math.exp(clamp(-e.deltaY, -60, 60) * 0.011)); }
      else { this.free(); this.fling = null; const k = Math.exp(this.cam.z); this.cam.x += e.deltaX / k; this.cam.y += e.deltaY / k; }
      this.wake();
    }, { passive: false });
    // iOS Safari kent eigen knijpgebaren naast touch-action; die mogen de pagina niet zoomen.
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    for (const t of ['touchstart', 'touchmove']) el.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  /** Losgelaten knoop: houdt zijn nieuwe plek en neemt de zwaai mee. */
  dropNode(v) {
    const { node: n } = this.drag; this.drag = null;
    const k = Math.exp(this.cam.z);
    n.vx = clamp(v.vx / k, -1600, 1600); n.vy = clamp(v.vy / k, -1600, 1600);
    const f = this.nodes.get(this.focus); if (f && f !== n) { n.px = n.x - f.x; n.py = n.y - f.y; }
    if (n.anchor) { n.ax = n.x - n.anchor.x + n.vx * 0.04; n.ay = n.y - n.anchor.y + n.vy * 0.04; } else { n.hx = n.x + n.vx * 0.04; n.hy = n.y + n.vy * 0.04; }
  }
}

function pill(c, x, y, w, h) { const r = Math.min(h / 2, 15); c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, r); }
