// Generación en tiempo real de un barrio desde OpenStreetMap (Overpass) → formato de tesela del juego.
// Una sola petición por barrio, desde el navegador del jugador. Datos © colaboradores de OpenStreetMap (ODbL).
const HW = {
  motorway: [18, 'a'], trunk: [16, 'a'], primary: [14, 'a'], secondary: [12, 'b'], tertiary: [10, 'b'], residential: [7, 'c'], unclassified: [7, 'c'], living_street: [6, 'c'],
  pedestrian: [5, 'd'], service: [4, 'd'], motorway_link: [8, 'a'], trunk_link: [8, 'a'], primary_link: [8, 'b'], secondary_link: [7, 'b'], tertiary_link: [6, 'b']
};
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const KY = 111320;

export async function geocode(q) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=0&accept-language=' + (document.documentElement.lang || 'es') + '&q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error('geocode ' + r.status);
  return (await r.json()).map(x => ({ lat: +x.lat, lon: +x.lon, name: x.display_name }));
}

export const LP = { bytes: 0 };
async function overpass(bb) {
  const ql = `[out:json][timeout:50];(
 way["highway"~"^(${Object.keys(HW).join('|')})$"]${bb};
 way["building"]${bb}; relation["building"]${bb};
 way["railway"~"^(rail|light_rail|tram)$"]${bb};
 way["natural"~"^(water|wood|scrub)$"]${bb}; way["waterway"~"^(river|canal|riverbank)$"]${bb};
 relation["natural"="water"]${bb}; relation["waterway"="riverbank"]${bb};
 way["landuse"~"^(forest|grass|recreation_ground|village_green|cemetery|reservoir|industrial|commercial|retail)$"]${bb};
 way["leisure"~"^(park|garden|playground|pitch|stadium)$"]${bb}; relation["leisure"="park"]${bb};
 way["aeroway"~"^(aerodrome|apron|terminal)$"]${bb}; way["amenity"~"^(university|college|hospital)$"]${bb};
);out geom qt;`;
  const errs = [];
  for (const url of MIRRORS) {
    try {
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), 75000);
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(ql), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ac.signal }); clearTimeout(to);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      let txt; if (r.body && r.body.getReader) { const rd = r.body.getReader(), parts = []; LP.bytes = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); LP.bytes += value.length; } const all = new Uint8Array(LP.bytes); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } txt = new TextDecoder().decode(all); } else txt = await r.text();
      const d = JSON.parse(txt); if (!Array.isArray(d.elements)) throw new Error(d.error || 'respuesta inválida');
      return d;
    } catch (e) { errs.push(new URL(url).host + ': ' + (e.name === 'AbortError' ? 'timeout' : e.message)); }
  }
  throw new Error(errs.join(' | '));
}

function simplify(p, eps) {
  if (p.length < 3) return p;
  const a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); let md = -1, mi = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = L > 1e-9 ? Math.abs(dz * (p[i][0] - a[0]) - dx * (p[i][1] - a[1])) / L : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > md) { md = d; mi = i; } }
  if (md > eps) return simplify(p.slice(0, mi + 1), eps).slice(0, -1).concat(simplify(p.slice(mi), eps));
  return [a, b];
}
const flat = p => { const o = []; for (const q of p) o.push(Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10); return o; };
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const j = (i + p.length - 1) % p.length; s += p[i][0] * p[j][1] - p[j][0] * p[i][1]; } return Math.abs(s) / 2; };
const eq = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
function stitch(lines) { // une segmentos abiertos en anillos cerrados
  const out = [], pool = lines.filter(l => l.length > 1).map(l => l.slice());
  while (pool.length) {
    let cur = pool.pop(), guard = 0;
    while (!eq(cur[0], cur[cur.length - 1]) && guard++ < 500) {
      let found = -1, rev = false;
      for (let i = 0; i < pool.length; i++) { if (eq(pool[i][0], cur[cur.length - 1])) { found = i; break; } if (eq(pool[i][pool[i].length - 1], cur[cur.length - 1])) { found = i; rev = true; break; } }
      if (found < 0) break; let n = pool.splice(found, 1)[0]; if (rev) n = n.reverse(); cur = cur.concat(n.slice(1));
    }
    if (cur.length >= 4 && eq(cur[0], cur[cur.length - 1])) out.push(cur);
  }
  return out;
}
function zoneKind(t) {
  const lu = t.landuse;
  if (t.aeroway === 'aerodrome' || t.aeroway === 'apron' || t.aeroway === 'terminal') return 'air';
  if (lu === 'industrial') return 'ind'; if (lu === 'commercial' || lu === 'retail') return 'com';
  if (t.amenity === 'university' || t.amenity === 'college') return 'uni'; if (t.amenity === 'hospital') return 'hos'; if (t.leisure === 'stadium') return 'sta';
  return null;
}

// Devuelve { meta:{lat0,lon0,T}, tile } con coordenadas en metros locales (x este, z sur) respecto a (lat,lon).
export async function liveTile(lat, lon, halfKm = 1.7, onStatus) {
  const dLat = halfKm * 1000 / KY, kx = KY * Math.cos(lat * Math.PI / 180), dLon = halfKm * 1000 / kx;
  const bb = `(${(lat - dLat).toFixed(5)},${(lon - dLon).toFixed(5)},${(lat + dLat).toFixed(5)},${(lon + dLon).toFixed(5)})`;
  if (onStatus) onStatus('overpass');
  const data = await overpass(bb);
  const P = g => g.map(q => [(q.lon - lon) * kx, -(q.lat - lat) * KY]);
  const tile = { roads: [], blds: [], water: [], wlines: [], green: [], rails: [], trees: [], zones: [] };
  const poly = (t, rings, inner) => {
    if ('building' in t && !('building:part' in t)) return building(t, rings, inner);
    if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir') { for (const r of rings) tile.water.push([flat(simplify(r, .8)), inner.map(h => flat(simplify(h, .8)))]); return; }
    const zk = zoneKind(t); if (zk) { for (const r of rings) tile.zones.push([zk, flat(simplify(r, 1))]); return; }
    if (t.natural === 'wood' || t.natural === 'scrub' || t.landuse === 'forest') { for (const r of rings) tile.green.push(['w', flat(simplify(r, 1))]); return; }
    if (t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'playground' || t.leisure === 'pitch' || ['grass', 'recreation_ground', 'village_green', 'cemetery'].includes(t.landuse)) {
      const k = t.leisure === 'pitch' ? 'p' : (t.leisure === 'park' || t.leisure === 'garden') ? 'g' : 'l'; for (const r of rings) tile.green.push([k, flat(simplify(r, 1))]);
    }
  };
  function building(t, rings, inner) {
    const bt = t.building || 'yes';
    for (const ring of rings) {
      if (ring.length < 4) continue; let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; } cx /= ring.length; cz /= ring.length; const a = area(ring);
      let h = parseFloat((t.height || '').replace(/[^\d.]/g, '')) || 0;
      if (!h) { const lv = parseFloat((t['building:levels'] || '').split(/[;,]/)[0]); if (lv) h = lv * 3.2 + 1; }
      const seed = (Math.floor(Math.abs(cx * 7.3 + cz * 3.1)) % 100) / 100;
      if (!h) h = (a < 120 ? 6 : a < 400 ? 9 : a < 1500 ? 14 : 18) * (.8 + seed * .5);
      if (['house', 'detached', 'shed', 'garage', 'garages', 'cabin', 'hut', 'roof', 'carport'].includes(bt)) h = 3.5 + seed * 3;
      let kind = 'r';
      if (['commercial', 'retail', 'office', 'supermarket', 'hotel', 'kiosk'].includes(bt) || t.shop || t.office) kind = 'c';
      else if (['industrial', 'warehouse', 'factory', 'manufacture', 'storage_tank', 'silo', 'power'].includes(bt)) kind = 'i';
      else if (['church', 'cathedral', 'chapel', 'mosque', 'temple', 'synagogue'].includes(bt)) kind = 'w';
      else if (['school', 'hospital', 'civic', 'public', 'university', 'college', 'museum', 'train_station', 'government', 'stadium'].includes(bt) || ['school', 'hospital', 'townhall', 'university', 'college'].includes(t.amenity)) kind = 'p';
      const m = /^#([0-9a-fA-F]{6})$/.exec((t['building:colour'] || t.colour || '').trim());
      tile.blds.push([Math.round(h * 10) / 10, kind, m ? m[1].toLowerCase() : '', flat(simplify(ring, .4)), inner.filter(x => x.length > 3 && x.length < 400).map(x => flat(simplify(x, .5)))]);
    }
  }
  for (const el of data.elements || []) {
    const t = el.tags || {};
    if (el.type === 'way' && el.geometry) {
      const pts = P(el.geometry); if (pts.length < 2) continue; const closed = pts.length > 3 && eq(pts[0], pts[pts.length - 1]);
      if (t.highway && HW[t.highway]) {
        if (['yes', 'building_passage', 'culvert'].includes(t.tunnel) || ['parking_aisle', 'driveway', 'drive-through'].includes(t.service)) continue;
        let [wd, cls] = HW[t.highway]; const ln = parseFloat((t.lanes || '0').split(';')[0]); if (ln) wd = Math.max(wd, Math.min(30, ln * 3.2 + 1));
        tile.roads.push([cls, wd, t.bridge && t.bridge !== 'no' ? 1 : 0, flat(simplify(pts, .8))]);
      } else if (['rail', 'light_rail', 'tram'].includes(t.railway)) tile.rails.push(flat(simplify(pts, 1)));
      else if (t.waterway === 'river' || t.waterway === 'canal') tile.wlines.push([t.waterway === 'river' ? 14 : 10, flat(simplify(pts, 1))]);
      else if (closed) poly(t, [pts], []);
    } else if (el.type === 'relation' && el.members) {
      const outer = [], inner = [];
      for (const m of el.members) if (m.type === 'way' && m.geometry) (m.role === 'inner' ? inner : outer).push(P(m.geometry));
      try { poly(t, stitch(outer), stitch(inner)); } catch (e) { }
    }
  }
  tile.stats = { blds: tile.blds.length, roads: tile.roads.length };
  return { meta: { name: 'live', lat0: lat, lon0: lon, T: 1000, tiles: {} }, tile };
}

// Terreno procedural para "Crear mi ciudad": río sinuoso, un lago y bosques; el centro (±600 m) queda llano.
export function blankTile(name) {
  let h = 1779033703; for (const ch of name) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  let st = h >>> 0; const rnd = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const th = rnd() * Math.PI, cs = Math.cos(th), sn = Math.sin(th), rot = (x, z) => [x * cs - z * sn, x * sn + z * cs];
  const off = (rnd() < .5 ? -1 : 1) * (750 + rnd() * 450), A = 120 + rnd() * 160, f = .0016 + rnd() * .0018, ph = rnd() * 6.28, wd = 30 + rnd() * 40;
  const up = [], dn = []; for (let x = -2200; x <= 2200; x += 80) { const y = off + A * Math.sin(x * f + ph), w = wd * (1 + .3 * Math.sin(x * .004 + ph)); up.push(rot(x, y - w)); dn.push(rot(x, y + w)); }
  const river = up.concat(dn.reverse()); river.push(river[0]);
  const blob = (cx, cz, r, n = 14) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, rr = r * (.7 + rnd() * .5); o.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]); } o.push(o[0]); return o; };
  const far = (min) => { for (;;) { const x = (rnd() - .5) * 2800, z = (rnd() - .5) * 2800; if (Math.hypot(x, z) > min) return [x, z]; } };
  const tile = { roads: [], blds: [], water: [[flat(river), []]], wlines: [], green: [], rails: [], trees: [], zones: [], stats: {} };
  const [lx, lz] = far(900); tile.water.push([flat(blob(lx, lz, 180 + rnd() * 160, 18)), []]);
  for (let i = 0; i < 5; i++) { const [x, z] = far(550); tile.green.push(['w', flat(blob(x, z, 150 + rnd() * 200, 12))]); }
  for (let i = 0; i < 3; i++) { const [x, z] = far(350); tile.green.push(['g', flat(blob(x, z, 70 + rnd() * 60, 10))]); }
  return { meta: { name: 'blank', lat0: 0, lon0: 0, T: 1000, tiles: {} }, tile };
}
