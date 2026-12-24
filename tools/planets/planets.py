# planets.py [px] [names...] : every planet of the levels, painted by planet.c into assets/planet_<level>_<n>.webp. planets.json = GH_LEVELS[*].env.planets
import json, subprocess, sys, os, numpy as np
from PIL import Image
P = json.load(open('planets.json')); K = dict(gas=0, ocean=1, ice=2, rock=3, lava=4); px = int(sys.argv[1]); names = sys.argv[2:] or list(P); out = os.environ.get('OUT', '/tmp/planets'); os.makedirs(out, exist_ok=True); tot = 0
h = lambda s: [int(s[i:i + 2], 16) for i in (1, 3, 5)]
for n in names:
    p = P[n]; a = h(p['c1']); x = h(p['c3']) if p.get('c3') else [round(v + (255 - v) * 0.5) for v in a]; ring = 1 if p.get('ring') else 0; big = min(1, max(0.42, p['r'] / 800)); R = px * big * (0.84 if ring else 1) / 2 / 1.09; hx, hy = (2.09, 1.11) if ring else (1.09, 1.09); W, H = int(R * hx * 2 + 0.5), int(R * hy * 2 + 0.5); dim = p.get('dim') or 0.5
    r = subprocess.run(['./planet', str(K[p.get('kind') or 'rock']), str(p.get('seed', round(p['x']) % 97) % 60), str(dim * float(os.environ.get('DIM', 1.0))), str(ring), str(W), str(H), str(R), str(W / 2), str(H / 2)] + [str(v) for v in a + h(p['c2']) + x + h(p.get('ringC') or p['c1'])], capture_output=True).stdout
    im = Image.fromarray(np.frombuffer(r, np.uint8).reshape(H, W, 4)); f = f'{out}/planet_{n}.webp'; im.save(f, quality=80, method=6, alpha_quality=88); s = os.path.getsize(f); tot += s; print(n, W, H, s // 1000, 'k')
print(tot // 1000, 'k')
