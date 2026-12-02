#!/usr/bin/env python3
"""Kat planı karolarını (scripts/plan-src/tN/tN.json — Blender ile üretildi) birleştirip public/plan-data.js üretir.
Plan 180° döndürülür (asansör holü/giriş güneyde, sokağa bakar). Kullanım: python3 scripts/build-plan.py"""
import json, glob, math, os, itertools
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S, U0, V0 = 0.115, 12, 25
rects, seats, rooms, doors = [], [], [], []
for f in sorted(glob.glob(f'{ROOT}/scripts/plan-src/t[1-8]/t[1-8].json')):
    m = json.load(open(f)); rects += m['rects']; seats += m['seats']; rooms += m['rooms']; doors += m['doors']
# dış uzantı (binanın doğusundaki kuzey duvar uzantısı) dışarıda kalır
walls = [r for r in rects if r[4] == 'duvar' and r[2] < 40]
WB = round(max(r[2] for r in walls), 2)                 # bina genişliği (döndürme ekseni)
ZMAX = round(max(r[3] for r in rects), 2)
ENT = next(d for d in doors if d['z'] < 1.0 and d['w'] > 2)  # giriş kapısı (planın üst kenarı)
D = round(ZMAX - ENT['z'], 2)                            # giriş duvarı = güney kenar
rx = lambda x: round(WB - x, 3)
rz = lambda z: round(ZMAX - z, 3)
ry_ = lambda a: round((a + math.pi + math.pi) % (2 * math.pi) - math.pi, 4)
R = []
for r in rects:
    if r[0] > 39.5: continue
    R.append([rx(r[2]), rz(r[3]), rx(r[0]), rz(r[1]), r[4]])
rooms2 = []
for i, r in enumerate(rooms):
    if r['x0'] > 39.5: continue
    rooms2.append({'id': f'r{i}', 'name': r['name'], 'name_tr': r['name_tr'], 'x0': rx(r['x1']), 'z0': rz(r['z1']), 'x1': rx(r['x0']), 'z1': rz(r['z0'])})
doors2 = [{'x': rx(d['x']), 'z': rz(d['z']), 'w': d['w'], 'axis': d['axis']} for d in doors if d['x'] < 39.5]
ent = {'x': rx(ENT['x']), 'z': D, 'w': ENT['w']}
S2 = [{'x': rx(s['x']), 'z': rz(s['z']), 'ry': ry_(s['ry']), 'desk': [rx(s['desk'][0]), rz(s['desk'][1])], 'pod': s['pod'], 'kind': s.get('kind', 'work')} for s in seats if s['x'] < 39.5]
# --- kümeler: aynı kabindeki koltuklar (masalar ≤2.8 m) ---
parent = list(range(len(S2)))
def find(i):
    while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
    return i
for i, j in itertools.combinations(range(len(S2)), 2):
    if math.hypot(S2[i]['desk'][0] - S2[j]['desk'][0], S2[i]['desk'][1] - S2[j]['desk'][1]) <= 2.8: parent[find(i)] = find(j)
cl = {}
for i in range(len(S2)): cl.setdefault(find(i), []).append(i)
clusters = sorted(cl.values(), key=lambda c: (round(sum(S2[i]['z'] for i in c) / len(c) / 14), sum(S2[i]['x'] for i in c) / len(c)))
big = [c for c in clusters if len(c) >= 4]
zones = {'research': [], 'dev': [], 'writing': [], 'review': [], 'exec': [], 'spare': []}
def take(zone, cs, n):
    for c in cs:
        if len([1 for _ in zones[zone]]) >= n: break
        zones[zone] += [S2[i] for i in sorted(c, key=lambda i: (round(S2[i]['z']), S2[i]['x']))]
bigs = list(big)
for zone, n in [('research', 8), ('dev', 8), ('writing', 4), ('review', 4)]:
    while len(zones[zone]) < n and bigs: zones[zone] += [S2[i] for i in sorted(bigs.pop(0), key=lambda i: (round(S2[i]['z']), S2[i]['x']))]
used = {id(s) for z in zones.values() for s in z}
ex = next((s for s in S2 if s['pod'] == 'shared'), None) or next(s for s in S2 if id(s) not in used)
zones['exec'] = [ex]; used.add(id(ex))
zones['spare'] = [s for s in S2 if id(s) not in used]
for k, v in zones.items(): print(k, len(v))
# --- duruş noktaları (plan pikselinden → döndürülmüş metre) ---
def P(u, v): return (rx((u - U0) * S), rz((v - V0) * S))
def rect_px(r): return ((r[0] + r[2]) / 2 / S + U0, (r[1] + r[3]) / 2 / S + V0)
rawR = [[round(r[0], 3), round(r[1], 3), round(r[2], 3), round(r[3], 3), r[4]] for r in R]
def centers(name): return [((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) for r in rawR if r[4] == name]
tables = centers('masa')
def face_to(x, z, tx, tz): return round(math.atan2(tx - x, tz - z), 4)
def chair_spots(prefix, boxes):
    out = []
    for r in rawR:
        if r[4] not in ('sandalye', 'puf'): continue
        cx, cz = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
        u, v = (WB - cx) / S + U0, (ZMAX - cz) / S + V0
        if any(b[0] <= u <= b[1] and b[2] <= v <= b[3] for b in boxes):
            tx, tz = min(tables, key=lambda t: math.hypot(t[0] - cx, t[1] - cz))
            out.append({'id': f'{prefix}{len(out) + 1}', 'x': round(cx, 3), 'z': round(cz, 3), 'face': face_to(cx, cz, tx, tz), 'sit': True, 'chair': [r[0], r[1], r[2], r[3]]})
    return out
lunch = chair_spots('ln', [(25, 110, 240, 330), (120, 145, 250, 300)])
game = chair_spots('gm', [(25, 110, 440, 545)])
coffee = []
for i, (u, v) in enumerate([(62, 241), (75, 241), (95, 241), (230, 297), (246, 297), (261, 297)]):
    x, z = P(u, v); coffee.append({'id': f'cf{i + 1}', 'x': round(x, 3), 'z': round(z, 3), 'face': round(math.pi, 4) if v < 250 else 0})
# kahve/yemek tezgahı kuzeye bakar (döndürme sonrası güneye): yönü tezgâha doğru hesapla
cnt = centers('tezgah')
for c in coffee:
    tx, tz = min(cnt, key=lambda t: math.hypot(t[0] - c['x'], t[1] - c['z'])); c['face'] = face_to(c['x'], c['z'], tx, tz)
lunch_stand = [dict(c, id='ls' + c['id'][2:]) for c in coffee[:3]]
smoke = [{'id': f'sm{i + 1}', 'x': round(ent['x'] + dx, 3), 'z': round(D + dz, 3), 'face': f} for i, (dx, dz, f) in enumerate([(-2.6, 1.6, round(math.pi / 2, 4)), (2.6, 1.6, round(-math.pi / 2, 4)), (-3.6, 2.4, round(math.pi / 4, 4)), (3.6, 2.4, round(-math.pi / 4, 4))])]
def wcgroup(r_px):
    u = r_px[0]
    return 'k' if u < 243 else ('e' if u < 280 else 'x')
toilets = [{'x': round((r[0] + r[2]) / 2, 3), 'z': round((r[1] + r[3]) / 2, 3), 'g': wcgroup(rect_px(r))} for r in rawR if r[4] == 'klozet']
sinks = [{'x': round((r[0] + r[2]) / 2, 3), 'z': round((r[1] + r[3]) / 2, 3), 'g': wcgroup(rect_px(r))} for r in rawR if r[4] == 'lavabo']
glbs = [f'/plan/t{i}.glb' for i in range(1, 9)]
data = {'W': WB, 'D': D, 'ZMAX': ZMAX, 'entrance': ent, 'rects': rawR, 'rooms': rooms2, 'doors': doors2, 'glb': glbs, 'seats': zones,
        'spots': {'lunch': lunch + lunch_stand, 'coffee': coffee, 'game': game, 'smoke': smoke, 'toilets': toilets, 'sinks': sinks}}
out = '// OTOMATİK ÜRETİLDİ: python3 scripts/build-plan.py (kaynak: scripts/plan-src, Blender ile modellenen kat planı). Elle düzenleme.\nexport const PLAN = ' + json.dumps(data, ensure_ascii=False) + '\n'
open(f'{ROOT}/public/plan-data.js', 'w').write(out)
print('W', WB, 'D', D, 'rects', len(R), 'rooms', len(rooms2), 'spots', {k: len(v) for k, v in data['spots'].items()})
