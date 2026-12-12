// Biblioteca de monumentos procedurales. Unidades: 1 = 1 celda = 16 m en horizontal; y en celdas ("juego"):
// las alturas se comprimen (H metros -> H/24) para que un monumento destaque sin romper la escala de la ciudad.
// Cada constructor recibe (c, p): c = {mk, beam, THREE}, p = parámetros en METROS (se convierten dentro).
export const LIB = {};
const U = 16, Hs = 24;                 // 16 m por celda en planta; 24 m de altura real por celda de juego
const m2 = v => v / U, h2 = v => v / Hs;

// edificio genérico apilado: segs = [[ancho m, fondo m, alto m, color?], ...]
LIB.stack = (c, p) => { let y = 0; for (const [w, d, h, col] of p.segs) { c.mk(c.box, col || p.col, 0, y + h2(h) / 2, 0, m2(w), h2(h), m2(d)); y += h2(h); } if (p.spire) c.mk(c.cone8, p.scol || '#c9ced6', 0, y + h2(p.spire) / 2, 0, m2(p.sw || 4), h2(p.spire), m2(p.sw || 4)); };
// tronco de pirámide / cono de base 4 lados (o n): w0 abajo, w1 arriba
LIB.taper = (c, p) => { const n = p.sides || 4, g = new c.THREE.CylinderGeometry(m2(p.w1) / (n === 4 ? Math.SQRT2 : 2), m2(p.w0) / (n === 4 ? Math.SQRT2 : 2), h2(p.h), n); if (n === 4) g.rotateY(Math.PI / 4); c.mk(g, p.col, 0, h2(p.h) / 2, 0, 1, 1, 1); if (p.spire) c.mk(c.cone8, p.scol || p.col, 0, h2(p.h) + h2(p.spire) / 2, 0, m2(p.sw || 3), h2(p.spire), m2(p.sw || 3)); };
// cilindro (rascacielos redondo) con corona
LIB.round = (c, p) => { c.mk(new c.THREE.CylinderGeometry(m2(p.w1 ?? p.w) / 2, m2(p.w) / 2, h2(p.h), 20), p.col, 0, h2(p.h) / 2, 0, 1, 1, 1); if (p.spire) c.mk(c.cone8, p.scol || '#c9ced6', 0, h2(p.h) + h2(p.spire) / 2, 0, m2(3), h2(p.spire), m2(3)); };
// Gherkin / formas de huso
LIB.spindle = (c, p) => { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, r = (0.25 + Math.sin(Math.PI * Math.pow(t, .8)) * .75) * m2(p.w) / 2; pts.push(new c.THREE.Vector2(Math.max(.01, r), h2(p.h) * t)); } c.mk(new c.THREE.LatheGeometry(pts, 20), p.col, 0, 0, 0, 1, 1, 1); c.mk(c.sphere, p.col, 0, h2(p.h), 0, .05, .05, .05); };
// torres de telecomunicaciones: fuste + bola + antena
LIB.tv = (c, p) => { const h = h2(p.h), r = m2(p.r); c.mk(new c.THREE.CylinderGeometry(r * .6, r, h * (p.fh || .55), 14), p.col, 0, h * (p.fh || .55) / 2, 0, 1, 1, 1); const by = h * (p.by || .6); c.mk(c.sphere, p.bcol || p.col, 0, by, 0, m2(p.br), m2(p.br) * .8, m2(p.br)); if (p.fh2) c.mk(new c.THREE.CylinderGeometry(r * .3, r * .5, h * .2, 10), p.col, 0, by + h * .12, 0, 1, 1, 1); c.mk(c.cone8, p.acol || '#d8dde5', 0, (by + h) / 2 + h * .1, 0, r * .25, h - by, r * .25); };
// torre de celosía (Eiffel, Tokyo Tower)
LIB.lattice = (c, p) => {
  const h = h2(p.h), b = m2(p.b), t = p.t || .2, lv = [[1, 0], [.5, .27], [.2, .55], [.075, .8], [0, .93]], T = c.THREE;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < lv.length - 1; i++) c.beam([sx * b * lv[i][0], h * lv[i][1], sz * b * lv[i][0]], [sx * b * lv[i + 1][0], h * lv[i + 1][1], sz * b * lv[i + 1][0]], t * (1.6 - i * .35), p.col);
  for (let i = 1; i < 4; i++) { const w = b * lv[i][0], y = h * lv[i][1]; for (const [a, d] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]].map(q => [[q[0] * w, y, q[1] * w], [q[2] * w, y, q[3] * w]])) c.beam(a, d, t * .7, p.col); }
  // cruces entre niveles (celosía)
  for (let i = 0; i < 3; i++) { const w0 = b * lv[i][0], w1 = b * lv[i + 1][0], y0 = h * lv[i][1], y1 = h * lv[i + 1][1]; for (const [sx, sz, tx, tz] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]]) c.beam([sx * w0, y0, sz * w0], [tx * w1, y1, tz * w1], t * .35, p.col); }
  // silueta translúcida para dar cuerpo
  const g = new T.CylinderGeometry(b * lv[3][0] * .6 * Math.SQRT2, b * .55 * Math.SQRT2, h * .8, 4).rotateY(Math.PI / 4); const m = c.mk(g, p.col, 0, h * .4, 0, 1, 1, 1); m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = .28; m.castShadow = false;
  const pw = [b * 1.02, b * .42, b * .16], py = [.27, .55, .8]; pw.forEach((w, i) => c.mk(c.box, p.col2 || p.col, 0, h * py[i], 0, w, .13, w));
  c.mk(c.cone8, p.col, 0, h * .93 + (h * .07) / 2 + .1, 0, .16, h * .07 + .25, .16);
};
// cúpulas / mezquitas / catedrales con cúpula; mins = minaretes [[x m, z m, h m]]
LIB.dome = (c, p) => {
  const bw = m2(p.w), bd = m2(p.d ?? p.w), bh = h2(p.bh), dr = m2(p.dr), T = c.THREE;
  c.mk(c.box, p.col, 0, bh / 2, 0, bw, bh, bd);
  if (p.drum) { c.mk(new T.CylinderGeometry(dr * 1.0, dr * 1.0, h2(p.drum), 24), p.col, 0, bh + h2(p.drum) / 2, 0, 1, 1, 1); }
  const dy = bh + (p.drum ? h2(p.drum) : 0); c.mk(new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), p.dc || p.col, 0, dy, 0, dr, p.dh ? h2(p.dh) : dr * .9, dr);
  if (p.semis) for (const [x, z] of p.semis) c.mk(new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), p.dc || p.col, m2(x), bh, m2(z), dr * .55, dr * .45, dr * .55);
  if (p.lantern) { c.mk(c.cyl, p.col, 0, dy + dr * .9 + .12, 0, .22, .25, .22); c.mk(c.cone8, p.lcol || '#d8b84a', 0, dy + dr * .9 + .4, 0, .2, .4, .2); }
  for (const [x, z, h] of (p.mins || [])) { c.mk(c.cyl, p.mcol || p.col, m2(x), h2(h) / 2, m2(z), .13, h2(h), .13); c.mk(c.cone8, p.mtop || '#8fa0aa', m2(x), h2(h) + .18, m2(z), .17, .38, .17); }
};
// obelisco / columna con estatua
LIB.obelisk = (c, p) => { const h = h2(p.h), w = m2(p.w); c.mk(new c.THREE.CylinderGeometry(w * .3, w * .5, h * .94, 4).rotateY(Math.PI / 4), p.col, 0, h * .47, 0, 1, 1, 1); c.mk(c.cone4, p.col, 0, h * .94 + h * .03, 0, w * .6, h * .06, w * .6); if (p.base) c.mk(c.box, p.col, 0, .06, 0, m2(p.base), .12, m2(p.base)); if (p.fig) c.mk(c.sphere, p.fig, 0, h + .05, 0, .16, .3, .16); };
// arco de triunfo / puerta con columnas: w total, d fondo, h alto, gap = hueco central, cols = nº de columnas (opcional)
LIB.arch = (c, p) => {
  const w = m2(p.w), d = m2(p.d), h = h2(p.h), g = m2(p.gap ?? p.w * .4), pw = (w - g) / 2;
  if (p.cols) { const n = p.cols; for (let i = 0; i < n; i++) c.mk(c.cyl, p.col, -w / 2 + (i + .5) * w / n, h * .45, 0, w / n * .55, h * .9, d * .55); c.mk(c.box, p.col, 0, h * .93, 0, w, h * .14, d); c.mk(c.box, p.col2 || p.col, 0, h + .12, 0, w * .35, .24, d * .5); return; }
  c.mk(c.box, p.col, -(g + pw) / 2, h * .42, 0, pw, h * .84, d); c.mk(c.box, p.col, (g + pw) / 2, h * .42, 0, pw, h * .84, d); c.mk(c.box, p.col, 0, h * .84 + h * .09, 0, w, h * .18, d); c.mk(c.box, p.col2 || p.col, 0, h * 1.02 + .03, 0, w * .96, h * .08, d * .95);
};
// torre del reloj (Big Ben) / campanario con remate piramidal
LIB.clock = (c, p) => { const w = m2(p.w), h = h2(p.h), T = c.THREE; c.mk(c.box, p.col, 0, h * .42, 0, w, h * .84, w); c.mk(c.box, p.col2 || p.col, 0, h * .88, 0, w * 1.08, h * .1, w * 1.08); c.mk(c.cone4, p.rcol || '#6e7f6a', 0, h * .93 + h * .1, 0, w * 1.3, h * .2, w * 1.3); c.mk(c.cone8, '#c9a84a', 0, h * 1.14 + .12, 0, .1, .35, .1); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.mk(new T.CylinderGeometry(1, 1, .02, 16).rotateZ(x ? Math.PI / 2 : 0).rotateX(z ? Math.PI / 2 : 0), '#f4ecc0', x * w * .52, h * .78, z * w * .52, w * .3, x ? w * .3 : 1, w * .3); };
// estadio
LIB.stadium = (c, p) => { const rx = m2(p.rx), rz = m2(p.rz), h = h2(p.h || 40), T = c.THREE; const m = c.mk(new T.CylinderGeometry(1, .8, 1, 40, 1, true), p.col, 0, h / 2, 0, rx, h, rz); m.material = m.material.clone(); m.material.side = T.DoubleSide; c.mk(new T.CylinderGeometry(1, 1, .05, 40), p.pitch || '#3f8f4a', 0, .04, 0, rx * .58, 1, rz * .58); c.mk(new T.TorusGeometry(1, .05, 6, 40).rotateX(Math.PI / 2), p.rim || '#cfd4dc', 0, h, 0, rx, 1, rz); };
// torres gemelas inclinadas (Puerta de Europa) / n torres
LIB.twins = (c, p) => { const n = p.n || 2, gap = m2(p.gap), w = m2(p.w), h = h2(p.h), tilt = (p.tilt || 0) * Math.PI / 180; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap, s = n === 2 ? (i ? -1 : 1) : 0, hh = h * (p.hs ? p.hs[i] : 1); const m = c.mk(c.box, p.col, x, hh / 2, 0, w, hh, w); if (tilt) { m.rotation.z = s * tilt; m.position.x = x - s * Math.sin(tilt) * hh / 2 * -1; } if (p.top) c.mk(c.box, p.top, x, hh + .03, 0, w * .9, .08, w * .9); } };
// pares de torres de puente: suspension (rojas/acero, con vigas) o gótico (Tower Bridge)
LIB.bridge = (c, p) => {
  const gap = m2(p.gap), h = h2(p.h), w = m2(p.w), t = p.type || 'susp';
  for (const s of [-1, 1]) {
    const x = s * gap / 2;
    if (t === 'susp') { c.mk(c.box, p.col, x, h / 2, -w * .6, w * .4, h, w * .35); c.mk(c.box, p.col, x, h / 2, w * .6, w * .4, h, w * .35); for (const f of [.3, .55, .8]) c.mk(c.box, p.col, x, h * f, 0, w * .38, h * .04, w * 1.5); }
    else { c.mk(c.box, p.col, x, h * .5, 0, w, h, w * 1.4); c.mk(c.cone4, p.rcol || '#5d7aa0', x, h + h * .09, 0, w * 1.15, h * .2, w * 1.55); for (const q of [-1, 1]) c.mk(c.cone4, p.rcol || '#5d7aa0', x + q * w * .55, h * .95, q * w * .5, w * .35, h * .2, w * .35); }
  }
  if (t === 'susp') { c.beam([-gap / 2, h * .96, 0], [0, h * .5 - .35, 0], .05, p.cab || p.col); c.beam([0, h * .5 - .35, 0], [gap / 2, h * .96, 0], .05, p.cab || p.col); }
  else { c.mk(c.box, p.col2 || '#7e9ec0', 0, h * .78, 0, gap, .08, w * .6); c.mk(c.box, '#2d3b4f', 0, h * .36, 0, gap, .08, w * 1.2); }
};
// cebollas de San Basilio
LIB.onion = (c, p) => { const T = c.THREE; c.mk(c.box, p.col, 0, .35, 0, m2(70), .7, m2(55)); c.mk(c.box, p.col, 0, h2(p.h) * .45, 0, m2(18), h2(p.h) * .9, m2(18)); c.mk(c.cone8, '#2e8f4d', 0, h2(p.h) * .9 + .6, 0, m2(18), 1.2, m2(18)); const cols = ['#d94b4b', '#3a8fd1', '#e8c04a', '#2f9d62', '#e07a3d']; [[-28, -18, 28], [28, -18, 26], [-28, 18, 24], [28, 18, 25], [0, 24, 22]].forEach(([x, z, h], i) => { c.mk(c.cyl, '#e8dccb', m2(x), h2(h) / 2, m2(z), m2(11), h2(h), m2(11)); c.mk(c.sphere, cols[i], m2(x), h2(h) + .25, m2(z), m2(13), .55, m2(13)); c.mk(c.cone8, '#e8c04a', m2(x), h2(h) + .68, m2(z), .07, .3, .07); }); };
// velas de la Ópera de Sídney
LIB.sails = (c, p) => { const T = c.THREE; c.mk(c.box, '#d8d2c4', 0, .12, 0, m2(180), .24, m2(110)); const sh = [[-38, -10, 42, 0], [-12, 6, 52, 0], [16, 18, 40, 0], [44, 34, 28, 0]]; const mk = (x, z, h, rot, s) => { const m = c.mk(new T.SphereGeometry(1, 20, 12, 0, Math.PI, 0, Math.PI / 2), '#f2efe6', m2(x), .24, m2(z), m2(h * .55) * s, h2(h) * 1.1, m2(h * .8) * s); m.rotation.y = rot; return m; }; [[-45, 18, 36, 1.6], [-18, 6, 46, 1.6], [12, -6, 56, 1.6]].forEach(([x, z, h, r]) => { mk(x, z, h, r, 1); mk(x, z + m2(0), h * .72, r + Math.PI, 1); }); mk(48, -24, 26, 1.6, 1); mk(48, -24, 18, 1.6 + Math.PI, 1); };
// noria: rueda vertical (plano local XY; rot gira alrededor de Y)
LIB.eye = (c, p) => { const r = m2(p.r), T = c.THREE, cy = r + .25; c.mk(new T.TorusGeometry(1, .03, 6, 48), p.col, 0, cy, 0, r, r, 1); c.mk(new T.TorusGeometry(1, .02, 6, 48), p.col, 0, cy, .1, r * .985, r * .985, 1); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; c.mk(c.box, '#e8eef5', Math.cos(a) * r, cy + Math.sin(a) * r, .12, .09, .09, .14); c.beam([0, cy, 0], [Math.cos(a) * r, cy + Math.sin(a) * r, 0], .012, '#e8eef5'); } c.beam([-r * .5, 0, .25], [0, cy, 0], .06, p.col); c.beam([r * .5, 0, .25], [0, cy, 0], .06, p.col); c.beam([-r * .5, 0, -.25], [0, cy, 0], .06, p.col); c.beam([r * .5, 0, -.25], [0, cy, 0], .06, p.col); };
// pagoda de varios pisos
LIB.pagoda = (c, p) => { let y = 0; const n = p.n || 5, w0 = m2(p.w); for (let i = 0; i < n; i++) { const w = w0 * (1 - i * .13); c.mk(c.box, p.col, 0, y + .15, 0, w * .8, .3, w * .8); c.mk(c.cone4, p.rcol || '#7a4a3a', 0, y + .42, 0, w * 1.45, .22, w * 1.45); y += .38; } c.mk(c.cone8, '#d9b84a', 0, y + .2, 0, .06, .5, .06); };
// catedral / iglesia: nave + dos torres + aguja
LIB.cathedral = (c, p) => { const w = m2(p.w), l = m2(p.l), h = h2(p.h), th = h2(p.th); c.mk(c.box, p.col, 0, h / 2, 0, w, h, l); c.mk(c.box, p.rcol || '#6a7480', 0, h + .08, 0, w * .9, .16, l * .96); for (const s of [-1, 1]) { c.mk(c.box, p.col, s * w * .32, th / 2, l * .5 - w * .18, w * .3, th, w * .3); if (p.spires) c.mk(c.cone4, p.rcol || '#6a7480', s * w * .32, th + .18, l * .5 - w * .18, w * .3, .36, w * .3); } if (p.spire) c.mk(c.cone4, p.rcol || '#6a7480', 0, h + h2(p.spire) / 2, -l * .08, w * .16, h2(p.spire), w * .16); };
// palacio / edificio institucional alargado
LIB.palace = (c, p) => { const w = m2(p.w), d = m2(p.d), h = h2(p.h); c.mk(c.box, p.col, 0, h / 2, 0, w, h, d); c.mk(c.box, p.rcol || '#7f8a92', 0, h + .05, 0, w * 1.02, .1, d * 1.02); for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.mk(c.box, p.col, sx * (w / 2 - .15), h * 1.1, sz * (d / 2 - .15), .5, h * 1.3, .5); if (p.center) c.mk(c.cone4, p.rcol || '#7f8a92', 0, h + .35, 0, w * .25, .5, d * .6); };
// pirámide de cristal
LIB.pyramid = (c, p) => { const m = c.mk(c.cone4, p.col || '#9fd2e8', 0, h2(p.h) / 2, 0, m2(p.w), h2(p.h), m2(p.w)); m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = .75; };
// castillo / fortaleza
LIB.castle = (c, p) => { const w = m2(p.w), d = m2(p.d), h = h2(p.h); c.mk(c.box, p.col, 0, h / 2, 0, w, h, d); c.mk(c.box, p.col, 0, h * 1.35, 0, w * .35, h * .7, d * .35); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { c.mk(c.cyl, p.col, sx * w / 2, h * .65, sz * d / 2, .55, h * 1.3, .55); c.mk(c.cone8, p.rcol || '#6e7f8a', sx * w / 2, h * 1.3 + .22, sz * d / 2, .65, .45, .65); } };
// edificio de torres múltiples tipo Willis: bloques de distinta altura
LIB.bundle = (c, p) => { const w = m2(p.w) / 3; const hs = p.hs; let k = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const hh = h2(p.h * hs[k++ % hs.length]); c.mk(c.box, p.col, (i - 1) * w, hh / 2, (j - 1) * w, w * .98, hh, w * .98); } c.mk(c.cone8, '#c9ced6', -w, h2(p.h) + .3, -w, .08, .8, .08); c.mk(c.cone8, '#c9ced6', w, h2(p.h) + .3, w, .08, .8, .08); };
// Torre de Belém / baluarte
LIB.bastion = (c, p) => { const w = m2(p.w), h = h2(p.h); c.mk(c.box, p.col, 0, .12, 0, w * 1.6, .24, w * 1.1); c.mk(c.box, p.col, 0, h / 2 + .24, 0, w, h, w); c.mk(c.box, p.col, 0, h + .3, 0, w * 1.1, .12, w * 1.1); for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.mk(c.cyl, p.col, sx * w * .52, h + .45, sz * w * .52, .22, .35, .22); c.mk(c.cone4, '#7f8a92', 0, h + .65, 0, w * .5, .6, w * .5); };
// edificio estrella: sólo bloque con color (fallback)
LIB.block = (c, p) => { c.mk(c.box, p.col, 0, h2(p.h) / 2, 0, m2(p.w), h2(p.h), m2(p.d ?? p.w)); };
