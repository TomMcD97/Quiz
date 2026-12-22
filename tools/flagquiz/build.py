# builds /home/claude/quiz/fq/: flag images (hashed names), doctored flags for "spot the real flag", and fq.json (names, image map, outlines)
import sys, json, math, hashlib, colorsys
import numpy as np
from PIL import Image
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import pool
OUT = '/home/claude/quiz/fq/'
def hid(code, v): return hashlib.sha1(f'dougle-fq-2026|{code}|{v}'.encode()).hexdigest()[:12]
def save(im, code, v):
    n = hid(code, v); im.save(OUT + n + '.webp', 'WEBP', quality=86, method=6); return n
def load(c): return Image.open(f'/home/claude/fq/png/{c}.png').convert('RGBA')

def main_colours(a, k=4):
    rgb = a[..., :3][a[..., 3] > 200].reshape(-1, 3)
    q = (rgb // 24).astype(np.int32); key = q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2]
    u, cnt = np.unique(key, return_counts=True); order = np.argsort(-cnt)
    cols = []
    for i in order:
        if cnt[i] < 0.03 * len(key): break
        m = rgb[key == u[i]].mean(0)
        if all(np.abs(m - c).sum() > 60 for c in cols): cols.append(m)
        if len(cols) >= k: break
    return cols

def remap(im, cols, newcols):
    a = np.asarray(im).astype(np.float32); rgb = a[..., :3]
    d = np.stack([np.abs(rgb - c).sum(-1) for c in cols], -1); idx = d.argmin(-1); dm = d.min(-1)
    out = rgb.copy()
    for i, (c, n) in enumerate(zip(cols, newcols)):
        m = (idx == i) & (dm < 140)
        out[m] = np.clip(rgb[m] - c + n, 0, 255)
    a[..., :3] = out; return Image.fromarray(a.astype(np.uint8), 'RGBA')

def hue_wrong(c, others):
    r, g, b = [x / 255 for x in c]; h, l, s = colorsys.rgb_to_hls(r, g, b)
    if s < 0.25 or l > 0.92 or l < 0.08:  # white or black: make it a colour
        opts = [np.array([0, 122, 61.0]), np.array([200, 16, 46.0]), np.array([0, 61, 165.0])]
    else:
        opts = []
        for dh in (0.38, 0.6, 0.2, 0.5):
            r, g, b = colorsys.hls_to_rgb((h + dh) % 1, min(max(l, .3), .55), min(max(s, .6), .8)); opts.append(np.array([r, g, b]) * 255)
    for o in opts:
        if all(np.abs(o - x).sum() > 150 for x in others): return o
    return opts[0]

def diff(a, b):
    if a.size != b.size: return 1e9
    x = np.asarray(a).astype(np.int16); y = np.asarray(b).astype(np.int16); return np.abs(x - y).mean()

data = {'names': {**pool.NAME, **{k: v for k, v in pool.EXTRA_NAMES.items() if k != 'TX'}}, 'region': {i: r for i, n, r, t in pool.FLAGS},
        'tier': {i: t for i, n, r, t in pool.FLAGS}, 'look': pool.LOOK, 'flag': {}, 'fake': {}, 'shape': {}, 's1': pool.S1, 's2': pool.S2, 's3': pool.S3, 'real': []}
for c in pool.NAME:
    data['flag'][c] = save(load(c), c, 'real')

for c in pool.REAL:
    im = load(c); a = np.asarray(im).astype(np.float32); cols = main_colours(a)
    cand = []
    cand.append(('mirror', im.transpose(Image.FLIP_LEFT_RIGHT)))
    cand.append(('flip', im.transpose(Image.FLIP_TOP_BOTTOM)))
    if len(cols) >= 2:
        sw = list(cols); sw[0], sw[1] = cols[1], cols[0]; cand.append(('swap01', remap(im, cols, sw)))
    if len(cols) >= 3:
        sw = list(cols); sw[1], sw[2] = cols[2], cols[1]; cand.append(('swap12', remap(im, cols, sw)))
        sw = list(cols); sw[0], sw[2] = cols[2], cols[0]; cand.append(('swap02', remap(im, cols, sw)))
    # one colour changed to the wrong one: the most saturated main colour
    sat = sorted(range(len(cols)), key=lambda i: -(max(cols[i]) - min(cols[i])))
    for j, i in enumerate(sat[:2]):
        nc = list(cols); nc[i] = hue_wrong(cols[i], [x for k, x in enumerate(cols) if k != i]); cand.append((f'hue{j}', remap(im, cols, nc)))
    geo = [x for x in cand if x[0] in ('mirror', 'flip') and diff(x[1], im) > 12]
    colr = [x for x in cand if x[0] not in ('mirror', 'flip') and diff(x[1], im) > 8]
    pick = geo[:1] + colr
    picked = []
    for n, f in pick:
        if all(diff(f, g) > 8 for _, g in picked): picked.append((n, f))
        if len(picked) == 3: break
    if len(picked) < 3:
        for n, f in geo[1:]:
            if len(picked) < 3 and all(diff(f, g) > 8 for _, g in picked): picked.append((n, f))
    if len(picked) < 3: print('skip', c, [n for n, _ in picked]); continue
    data['fake'][c] = [save(f, c, n) for n, f in picked]; data['real'].append(c)
    print(c, [n for n, _ in picked])

# outlines
world = json.load(open('/home/claude/ctry/world.json')); by = {f['iso2']: f for f in world}
def area(r): a = np.array(r); return abs(np.dot(a[:, 0], np.roll(a[:, 1], 1)) - np.dot(a[:, 1], np.roll(a[:, 0], 1))) / 2
def main_polys(f):
    big = max(f['polys'], key=lambda p: area(p[0])); bc = np.mean(np.array(big[0]), axis=0)
    ab = area(big[0]); keep = [p for p in f['polys'] if (d := np.linalg.norm(np.mean(np.array(p[0]), axis=0) - bc)) < (60 if f['iso2'] in ('CA', 'RU') else 16) and (d < 5 or area(p[0]) > .02 * ab)]  # far-off specks (Okinawa, Hawaii-style chains) make the main shape tiny
    clip = {'NOR': lambda c: c[1] < 72, 'NZL': lambda c: c[1] > -47.5 and c[0] > 0}.get(f['iso3'])
    if clip: keep = [p for p in keep if clip(np.mean(np.array(p[0]), axis=0))]
    return keep
def dp(P, eps):
    if len(P) < 4: return P
    s, e = P[0], P[-1]; v = e - s; L = np.hypot(*v)
    d = np.abs(v[0] * (P[:, 1] - s[1]) - v[1] * (P[:, 0] - s[0])) / L if L > 0 else np.hypot(*(P - s).T)
    i = int(d.argmax())
    if d[i] > eps: return np.vstack([dp(P[:i + 1], eps)[:-1], dp(P[i:], eps)])
    return np.array([s, e])
for c in pool.S1 + pool.S2 + pool.S3:
    f = by[c]; mp = main_polys(f); pts = np.concatenate([np.array(p[0]) for p in mp])
    lon0 = (pts[:, 0].min() + pts[:, 0].max()) / 2; lat0 = (pts[:, 1].min() + pts[:, 1].max()) / 2; k = math.cos(math.radians(lat0))
    proj = lambda a: np.stack([np.radians(np.asarray(a)[:, 0] - lon0), -np.log(np.tan(np.pi / 4 + np.radians(np.clip(np.asarray(a)[:, 1], -84, 84)) / 2))], 1)  # Mercator: the shapes people know from maps
    P = proj(pts); s = 200 / max(np.ptp(P[:, 0]), np.ptp(P[:, 1])); mn = P.min(0)
    W, H = np.ptp(P[:, 0]) * s, np.ptp(P[:, 1]) * s
    d = []
    for poly in mp:
        for ring in poly[:1]:
            R = (proj(ring) - mn) * s
            if area(R) < 6: continue
            R = dp(np.vstack([R, R[:1]]), 0.45)
            if len(R) < 4: continue
            d.append('M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in R) + 'Z')
    data['shape'][c] = [round(W), round(H), ''.join(d)]
json.dump(data, open(OUT + 'fq.json', 'w'), separators=(',', ':'))
import os; tot = sum(os.path.getsize(OUT + x) for x in os.listdir(OUT)); print('files', len(os.listdir(OUT)), 'bytes', tot, 'json', os.path.getsize(OUT + 'fq.json'))
