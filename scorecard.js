"use strict";
/* The picture that goes with a shared score. When somebody posts "Can you beat me?" the link carries their score and squares
   (never the answers), and X, WhatsApp, iMessage and the rest show this: the quiz's name and their squares on the sign, and
   their score on the wooden blocks. Each quiz has its own set behind them: the studio, a wall of letter tiles, a wall of flags
   or a football pitch.
   The sets, blocks, digits and names were drawn beforehand and are kept as plain PNGs in /sc. This puts them together and
   saves a JPEG. It takes about 20 thousandths of a second and needs no npm packages. */
const fs = require("fs"), path = require("path"), zlib = require("zlib"), DIR = path.join(__dirname, "sc"), W = 1200, H = 630;
const LOOK = 1; /* add one whenever the picture changes, so saved copies aren't reused */

/* ---------------- what's in a shared link:  /daily?r=1230-870-<squares>   /grid?r=1230-540-<words found> ---------------- */
const KIND = {
  daily: { path: "daily", on: "the Daily Dougle", name: "Daily Dougle", max: 1500, n: 15, d: "15 quick questions, new every morning. Free, no download." },
  grid: { path: "grid", on: "the Word Grid", name: "Word Grid", max: 9999, d: "One grid, 60 seconds, the same for everyone. Free, no download." },
  flags: { path: "flags", on: "Flags & Shapes", name: "Flags & Shapes", max: 1000, n: 10, d: "10 flags and country shapes, new every morning. Free, no download." },
  pl: { path: "pl", on: "the Premier League quiz", name: "Premier League quiz", max: 1000, n: 10, d: "10 football questions, new every Saturday. Free, no download." }
};
function read(kind, code) {
  const K = KIND[kind], m = /^((?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))-(0|[1-9]\d{0,3})-([0-9a-z]{1,7})$/.exec(String(code || "")); if (!K || !m || +m[2] > K.max) return null;
  const r = { kind, code: m[0], score: +m[2] };
  if (kind === "grid") { if (!/^(0|[1-9]\d?)$/.test(m[3])) return null; r.words = +m[3]; return r; }
  /* the squares are a 1, then two bits for each: 0 nothing, 1 a little, 2 nearly, 3 spot on */
  const b = parseInt(m[3], 36).toString(2); if (b.length !== 1 + 2 * K.n) return null;
  r.sq = b.slice(1).match(/../g).map(t => parseInt(t, 2)); return r;
}
const num = n => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const title = r => { const K = KIND[r.kind]; return r.score && r.score === K.max ? `Can you match ${num(r.score)} on ${K.on}?` : `Can you beat ${r.score ? num(r.score) : "me"} on ${K.on}?`; };

/* ---------------- a small page for the apps that only want the title and picture ---------------- */
/* only the ones that fetch a link to show a preview. People, and search engines, always get the real page */
const PREVIEW = /Twitterbot|facebookexternalhit|Facebot|meta-external|^WhatsApp\/|TelegramBot|Discordbot|Slackbot|Slack-ImgProxy|LinkedInBot|redditbot|SkypeUriPreview|Snap URL Preview|Pinterestbot|Cardyb|Mastodon|Iframely|Embedly|vkShare|Viber bot|Line-poker|kakaotalk-scrap|Google-PageRenderer|OpenGraph/i;
const wantsCard = ua => PREVIEW.test(String(ua || ""));
const E = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
function page(r, site) { const K = KIND[r.kind], t = E(title(r)), d = E(K.d), u = `${site}/${K.path}`, im = `${site}/sc/${r.kind}-${r.code}.jpg?v=${LOOK}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${t}</title><meta name="description" content="${d}"><link rel="canonical" href="${u}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Dougle"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:url" content="${u}?r=${r.code}">
<meta property="og:image" content="${im}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="${W}"><meta property="og:image:height" content="${H}"><meta property="og:image:alt" content="${E(K.name)}: ${num(r.score)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${d}"><meta name="twitter:image" content="${im}">
<link rel="icon" href="${site}/icon-192.png"></head><body><h1>${t}</h1><p>${d}</p><p><a href="${u}">Play now</a></p></body></html>`; }

/* ---------------- the pieces ---------------- */
function unpng(file) { const b = fs.readFileSync(path.join(DIR, file)), z = []; let w = 0, h = 0, c = 3;
  for (let p = 8; p < b.length;) { const n = b.readUInt32BE(p), t = b.toString("latin1", p + 4, p + 8); if (t === "IHDR") { w = b.readUInt32BE(p + 8); h = b.readUInt32BE(p + 12); c = b[p + 17] === 6 ? 4 : 3; } else if (t === "IDAT") z.push(b.subarray(p + 8, p + 8 + n)); p += 12 + n; }
  const r = zlib.inflateSync(Buffer.concat(z)), s = w * c, d = new Uint8Array(s * h);
  for (let y = 0; y < h; y++) { const i = y * (s + 1) + 1, f = r[i - 1], o = y * s;
    for (let x = 0; x < s; x++) { const L = x >= c ? d[o + x - c] : 0, U = y ? d[o + x - s] : 0; let v = r[i + x];
      if (f === 1) v += L; else if (f === 2) v += U; else if (f === 3) v += (L + U) >> 1;
      else if (f === 4) { const Q = x >= c && y ? d[o + x - s - c] : 0, a = Math.abs(U - Q), e = Math.abs(L - Q), g = Math.abs(L + U - 2 * Q); v += a <= e && a <= g ? L : e <= g ? U : Q; }
      d[o + x] = v; } }
  return { w, h, d }; }
let P = null; const SET = {}, ROW = {}, STILL = {}; /* read in the first time each is needed */
function pieces() { return P || (P = { m: JSON.parse(fs.readFileSync(path.join(DIR, "pieces.json"), "utf8")), sheet: unpng("pieces.png"), px: new Uint8Array(W * H * 3) }); }
/* lay one see-through piece over the picture with its top left corner at x0,y0, and note which bands of the picture it touched */
function lay(px, touched, k, x0, y0) { const { m, sheet } = P, [sx, sy, w, h] = m.s[k].r; x0 = Math.round(x0); y0 = Math.round(y0);
  for (let y = Math.max(0, -y0); y < h && y0 + y < H; y++) { touched[(y0 + y) >> 3] = 1; let s = ((sy + y) * sheet.w + sx) * 4, o = ((y0 + y) * W + x0) * 3;
    for (let x = 0; x < w; x++, s += 4, o += 3) { const a = sheet.d[s + 3]; if (!a || x0 + x < 0 || x0 + x >= W) continue; const q = 255 - a; for (let c = 0; c < 3; c++) { const v = sheet.d[s + c] + px[o + c] * q / 255; px[o + c] = v > 254.5 ? 255 : v + .5; } } } }
function draw(r) { const { m, px } = pieces(), t = new Uint8Array(Math.ceil(H / 8)), k0 = r.kind, ds = String(r.score), n = ds.length, kn = k0 + n;
  const set = SET[k0] || (SET[k0] = unpng(k0 + ".png")), R = ROW[kn] || (ROW[kn] = unpng(kn + ".png")), [bx, by] = m.strip[k0][n], [x0, y0, x1, y1] = m.led[k0], cx = (x0 + x1) / 2, yq = y0 + (y1 - y0) * .757;
  px.set(set.d); for (let y = 0; y < R.h; y++) px.set(R.d.subarray(y * R.w * 3, (y + 1) * R.w * 3), ((by + y) * W + bx) * 3);
  const at = (k, x, y) => lay(px, t, k, x - m.s[k].ax, y - m.s[k].ay), nm = m.s["n_" + k0];
  [...ds].forEach((c, i) => { const s = m.s["d" + c]; lay(px, t, "d" + c, m.face[n][i] - s.ax, s.y); });
  at("n_" + k0, cx, y0 + 79 + nm.z * .35);
  if (r.sq) { const z = k0 === "daily" ? "qa" : "qb", step = k0 === "daily" ? 55 : 60, a = cx - (r.sq.length - 1) * step / 2; for (const lit of [0, 1]) r.sq.forEach((q, i) => { if (+!!q === lit) at(z + q, a + i * step, yq); }); }
  else { const w = [...String(r.words)].map(c => "w" + c).concat(r.words === 1 ? "w_1" : "w_s"); let x = cx - w.reduce((a, k) => a + m.s[k].adv, 0) / 2; for (const k of w) { at(k, x, yq + 19); x += m.s[k].adv; } }
  return jpeg(px, t, STILL[kn] || (STILL[kn] = [])); }

/* ---------------- a plain JPEG writer (baseline, full colour) ----------------
   Each band of 8 rows is packed on its own, so the bands nothing was laid over are packed once and used again. */
const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const QL = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const QC = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66].concat(Array(38).fill(99));
const hex = s => [...Buffer.from(s.replace(/ /g, ""), "hex")];
const HUF = [ /* the four standard code tables: how many codes of each length, then what they stand for */
  [0x00, hex("00010501010101010100000000000000"), hex("000102030405060708090a0b")],
  [0x10, hex("0002010303020403050504040000017d"), hex("01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa")],
  [0x01, hex("00030101010101010101010000000000"), hex("000102030405060708090a0b")],
  [0x11, hex("00020102040403040705040400010277"), hex("0001020311040521310612415107617113223281081442 91a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa")]];
const QUAL = 88, qs = T => T.map(v => Math.max(1, Math.min(255, Math.floor((v * (200 - QUAL * 2) + 50) / 100)))), TQ = [qs(QL), qs(QC)];
const AAN = [1, 1.387039845, 1.306562965, 1.175875602, 1, .785694958, .5411961, .275899379], DIV = TQ.map(T => Float64Array.from(T, (v, i) => 1 / (v * AAN[i >> 3] * AAN[i & 7] * 8)));
const CODE = HUF.map(([, bits, vals]) => { const c = new Uint16Array(256), l = new Uint8Array(256); let k = 0, v = 0; bits.forEach((n, i) => { for (let j = 0; j < n; j++) { c[vals[k]] = v++; l[vals[k++]] = i + 1; } v <<= 1; }); return { c, l }; });
const HEAD = (() => { const o = [0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0], seg = (t, a) => o.push(0xff, t, (a.length + 2) >> 8, (a.length + 2) & 255, ...a);
  TQ.forEach((T, i) => seg(0xdb, [i, ...ZZ.map(z => T[z])])); seg(0xc0, [8, H >> 8, H & 255, W >> 8, W & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]); HUF.forEach(([id, b, v]) => seg(0xc4, [id, ...b, ...v])); seg(0xdd, [0, W / 8]); seg(0xda, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0]); return Buffer.from(o); })();
function dct(d) { /* the usual fast one (AAN): rows, then columns */
  for (let pass = 0; pass < 2; pass++) { const s = pass ? 8 : 1, g = pass ? 1 : 8;
    for (let k = 0, i = 0; k < 8; k++, i += g) { const a = d[i], b = d[i + s], c = d[i + 2 * s], e = d[i + 3 * s], f = d[i + 4 * s], h = d[i + 5 * s], j = d[i + 6 * s], l = d[i + 7 * s];
      const t0 = a + l, t7 = a - l, t1 = b + j, t6 = b - j, t2 = c + h, t5 = c - h, t3 = e + f, t4 = e - f; let x0 = t0 + t3, x3 = t0 - t3, x1 = t1 + t2, x2 = t1 - t2;
      d[i] = x0 + x1; d[i + 4 * s] = x0 - x1; const z1 = (x2 + x3) * .707106781; d[i + 2 * s] = x3 + z1; d[i + 6 * s] = x3 - z1;
      x0 = t4 + t5; x1 = t5 + t6; x2 = t6 + t7; const z5 = (x0 - x2) * .382683433, z2 = .5411961 * x0 + z5, z4 = 1.306562965 * x2 + z5, z3 = x1 * .707106781, y1 = t7 + z3, y3 = t7 - z3;
      d[i + 5 * s] = y3 + z2; d[i + 3 * s] = y3 - z2; d[i + s] = y1 + z4; d[i + 7 * s] = y1 - z4; } } }
const OUT = Buffer.alloc(W * 64), Y = new Float64Array(64), CB = new Float64Array(64), CR = new Float64Array(64), Z = new Int32Array(64);
function band(px, r) { let p = 0, acc = 0, cnt = 0; const dc = [0, 0, 0];
  const put = (v, n) => { acc = (acc << n) | v; cnt += n; while (cnt >= 8) { const b = (acc >> (cnt - 8)) & 255; OUT[p++] = b; if (b === 255) OUT[p++] = 0; cnt -= 8; } acc &= (1 << cnt) - 1; };
  const block = (d, q, i, D, A) => { dct(d); let last = 0; for (let k = 0; k < 64; k++) { const v = Math.round(d[ZZ[k]] * DIV[q][ZZ[k]]); Z[k] = v; if (v) last = k; }
    const df = Z[0] - dc[i]; dc[i] = Z[0]; let n = 32 - Math.clz32(Math.abs(df)); put(D.c[n], D.l[n]); if (n) put(df < 0 ? df + (1 << n) - 1 : df, n);
    let run = 0; for (let k = 1; k <= last; k++) { const v = Z[k]; if (!v) { run++; continue; } while (run > 15) { put(A.c[0xf0], A.l[0xf0]); run -= 16; } n = 32 - Math.clz32(Math.abs(v)); const s = run << 4 | n; put(A.c[s], A.l[s]); put(v < 0 ? v + (1 << n) - 1 : v, n); run = 0; }
    if (last < 63) put(A.c[0], A.l[0]); };
  for (let bx = 0; bx < W; bx += 8) {
    for (let y = 0, k = 0; y < 8; y++) { let o = (Math.min(H - 1, r * 8 + y) * W + bx) * 3; for (let x = 0; x < 8; x++, k++, o += 3) { const a = px[o], b = px[o + 1], c = px[o + 2]; Y[k] = .299 * a + .587 * b + .114 * c - 128; CB[k] = -.168736 * a - .331264 * b + .5 * c; CR[k] = .5 * a - .418688 * b - .081312 * c; } }
    block(Y, 0, 0, CODE[0], CODE[1]); block(CB, 1, 1, CODE[2], CODE[3]); block(CR, 1, 2, CODE[2], CODE[3]); }
  if (cnt) put((1 << (8 - cnt)) - 1, 8 - cnt); return Buffer.from(OUT.subarray(0, p)); }
function jpeg(px, touched, still) { const o = [HEAD], n = Math.ceil(H / 8); for (let r = 0; r < n; r++) { o.push(touched[r] ? band(px, r) : still[r] || (still[r] = band(px, r))); if (r < n - 1) o.push(Buffer.from([0xff, 0xd0 + r % 8])); } o.push(Buffer.from([0xff, 0xd9])); return Buffer.concat(o); }

/* ---------------- handing them out ---------------- */
const KEEP = new Map(); let made = [];
/* the finished picture, or null when far too many are being asked for at once (then the plain one goes out instead) */
function picture(r) { const k = r.kind + "-" + r.code; let b = KEEP.get(k); if (b) { KEEP.delete(k); KEEP.set(k, b); return b; }
  const now = Date.now(); made = made.filter(t => now - t < 10e3); if (made.length >= 60) return null; made.push(now);
  b = draw(r); KEEP.set(k, b); if (KEEP.size > 120) KEEP.delete(KEEP.keys().next().value); return b; }

module.exports = { read, page, picture, wantsCard, title, LOOK };
