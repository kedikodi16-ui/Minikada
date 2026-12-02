"""Kat planı → Blender (bpy) yardımcı kütüphanesi. Tüm ajanlar AYNI koordinat sistemini bu dosya ile kullanır.
Plan koordinatları: X = doğu(+), Z = güney(+; görselde AŞAĞI), Y = yukarı; birim metre. Görsel pikseli (u,v) → X=(u-12)*0.115, Z=(v-25)*0.115.
Yön (ry): Three.js rotation.y gibi. ry=0 → nesnenin 'önü' +Z (görselde aşağı); ry=pi/2 → +X (sağ); ry=pi → -Z (yukarı); ry=-pi/2 → -X (sol).
Kullanım:  import sys; sys.path.insert(0, '<bu klasör>'); from planlib import *;  t = Tile('t1');  ... ;  t.save()
"""
import bpy, bmesh, json, math, os
from mathutils import Vector

IMG = '/root/.claude/uploads/2113838d-9e4a-5505-adb8-162777bc54db/23b02d26-image.webp'
S, U0, V0 = 0.115, 12, 25
HERE = os.path.dirname(os.path.abspath(__file__))
# Karolar: (u0,u1,v0,v1) — çakışmasız; her şey merkezine göre bir karoya aittir
TILES = {'t1': (0, 200, 0, 205), 't2': (200, 403, 0, 205), 't3': (0, 200, 205, 410), 't4': (200, 403, 205, 410),
         't5': (0, 200, 410, 615), 't6': (200, 403, 410, 615), 't7': (0, 200, 615, 819), 't8': (200, 403, 615, 819)}
def X(u): return (u - U0) * S
def Z(v): return (v - V0) * S
def U(x): return x / S + U0
def V(z): return z / S + V0
PI = math.pi
PAL = {'wall': '#e9e4da', 'wallDark': '#3a3d46', 'glass': '#bcd9e8', 'wood': '#b98d62', 'woodDark': '#6b4a30', 'desk': '#d9c9a8', 'metal': '#8a93a3',
       'fabric': '#5a7fb0', 'fabric2': '#c9788f', 'white': '#f2f2f2', 'tile': '#dfe6ec', 'carpet': '#8a6a5a', 'black': '#2a2d36', 'green': '#4c9a5a', 'chrome': '#c3ccdc'}
def col(c): return PAL.get(c, c)

class Tile:
    def __init__(self, tid):
        self.id = tid
        u0, u1, v0, v1 = TILES[tid]
        self.bx0, self.bx1, self.bz0, self.bz1 = X(u0), X(u1), Z(v0), Z(v1)
        self.dir = os.path.join(HERE, tid); os.makedirs(self.dir, exist_ok=True)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.mats = {}
        self.rects, self.seats, self.doors, self.rooms, self.notes, self.draw = [], [], [], [], [], []
    # --- yardımcılar
    def owns(self, x, z): return self.bx0 <= x < self.bx1 and self.bz0 <= z < self.bz1
    def _mat(self, c):
        c = col(c)
        if c not in self.mats:
            m = bpy.data.materials.new(c); m.use_nodes = True
            h = c.lstrip('#'); r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
            lin = lambda v: ((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92
            m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (lin(r), lin(g), lin(b), 1)
            m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.85
            self.mats[c] = m
        return self.mats[c]
    def _mesh(self, name, verts, faces, color):
        # verts: plan (X, Y yukarı, Z) → Blender (x, -Z, y)
        me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in verts], [], faces); me.update()
        me.materials.append(self._mat(color)); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
        return ob
    def box(self, x0, z0, x1, z1, h, color, y0=0.0, name='box', collide=None, clip=True):
        """Eksene hizalı kutu (x0<x1, z0<z1). clip=True: karo sınırına kırpılır (duvar/zemin için). collide='ad' → çarpışma dikdörtgeni."""
        x0, x1 = min(x0, x1), max(x0, x1); z0, z1 = min(z0, z1), max(z0, z1)
        if clip: x0, x1, z0, z1 = max(x0, self.bx0), min(x1, self.bx1), max(z0, self.bz0), min(z1, self.bz1)
        if x1 - x0 < 0.01 or z1 - z0 < 0.01: return None
        v = [(x, y, z) for y in (y0, y0 + h) for z in (z0, z1) for x in (x0, x1)]
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        o = self._mesh(name, v, f, color)
        self.draw.append((x0, z0, x1, z1, col(color), y0 + h))
        if collide: self.rects.append([round(x0, 3), round(z0, 3), round(x1, 3), round(z1, 3), collide])
        return o
    def rbox(self, cx, cz, w, d, h, color, ry=0.0, y0=0.0, name='rbox', collide=None):
        """Döndürülebilir kutu (merkez cx,cz; yerel x=w, yerel z=d). Merkezi bu karodaysa tamamı bu karoya aittir (kırpılmaz)."""
        if not self.owns(cx, cz): return None
        c, s = math.cos(ry), math.sin(ry)
        loc = [(-w / 2, -d / 2), (w / 2, -d / 2), (-w / 2, d / 2), (w / 2, d / 2)]
        pts = [(cx + lx * c + lz * s, cz - lx * s + lz * c) for lx, lz in loc]
        v = [(p[0], y, p[1]) for y in (y0, y0 + h) for p in pts]
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        o = self._mesh(name, v, f, color)
        xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
        self.draw.append((min(xs), min(zs), max(xs), max(zs), col(color), y0 + h))
        if collide: self.rects.append([round(min(xs), 3), round(min(zs), 3), round(max(xs), 3), round(max(zs), 3), collide])
        return o
    def cyl(self, cx, cz, r, h, color, y0=0.0, seg=14, name='cyl', collide=None):
        if not self.owns(cx, cz): return None
        v = [(cx + r * math.cos(2 * PI * i / seg), y, cz + r * math.sin(2 * PI * i / seg)) for y in (y0, y0 + h) for i in range(seg)]
        f = [tuple(range(seg - 1, -1, -1)), tuple(range(seg, 2 * seg))] + [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]
        o = self._mesh(name, v, f, color)
        self.draw.append((cx - r, cz - r, cx + r, cz + r, col(color), y0 + h))
        if collide: self.rects.append([round(cx - r, 3), round(cz - r, 3), round(cx + r, 3), round(cz + r, 3), collide])
        return o
    # --- bina öğeleri
    def floor(self, x0, z0, x1, z1, color, name='floor'):
        return self.box(x0, z0, x1, z1, 0.05, color, y0=-0.05, name=name)
    def wall(self, x0, z0, x1, z1, t=0.2, h=2.7, color='wall', doors=(), glass=False):
        """Düz duvar (yatay ya da dikey). doors: [(eksen boyunca konum m, genişlik m), ...] boşluk bırakır; kapı kaydı JSON'a eklenir.
        Karo sınırına kırpılır (sınırı aşan duvar iki karoda parça parça çizilir)."""
        horiz = abs(z1 - z0) < 1e-6
        a, b = (min(x0, x1), max(x0, x1)) if horiz else (min(z0, z1), max(z0, z1))
        gaps = sorted([(at - w / 2, at + w / 2) for at, w in doors])
        segs, cur = [], a
        for g0, g1 in gaps:
            if g0 > cur: segs.append((cur, g0))
            cur = g1
        if b > cur: segs.append((cur, b))
        for s, e in segs:
            if horiz: self.box(s - t / 2, z0 - t / 2, e + t / 2, z0 + t / 2, h, 'glass' if glass else color, name='wall', collide='duvar')
            else: self.box(x0 - t / 2, s - t / 2, x0 + t / 2, e + t / 2, h, 'glass' if glass else color, name='wall', collide='duvar')
        for at, w in doors:
            px, pz = (at, z0) if horiz else (x0, at)
            if self.owns(px, pz): self.doors.append({'x': round(px, 3), 'z': round(pz, 3), 'w': w, 'axis': 'x' if horiz else 'z'})
    def room(self, name, name_tr, x0, z0, x1, z1, floor_color=None):
        """Etiketli oda kaydı (plandaki yazı). Merkezi bu karodaysa kaydedilir; zemin renkli düz plaka çizilir."""
        if floor_color: self.floor(x0, z0, x1, z1, floor_color, name='floor:' + name)
        if self.owns((x0 + x1) / 2, (z0 + z1) / 2): self.rooms.append({'name': name, 'name_tr': name_tr, 'x0': round(x0, 3), 'z0': round(z0, 3), 'x1': round(x1, 3), 'z1': round(z1, 3)})
    def seat(self, x, z, ry, desk_x, desk_z, pod='', kind='work'):
        """Ajan oturma noktası (oturan kişinin merkezi); ry = kişinin baktığı yön (masaya doğru). Sandalyeyi KODUM yapar (burada modelleme)."""
        if self.owns(x, z): self.seats.append({'x': round(x, 3), 'z': round(z, 3), 'ry': round(ry, 4), 'desk': [round(desk_x, 3), round(desk_z, 3)], 'pod': pod, 'kind': kind})
    # --- hazır mobilya (merkezi karoya ait olanlar çizilir)
    def desk(self, cx, cz, w=1.4, d=0.7, ry=0.0, collide='masa'):
        self.rbox(cx, cz, w, d, 0.05, 'desk', ry, y0=0.72, name='desk_top', collide=collide)
        for sx in (-1, 1):
            for sz in (-1, 1):
                c, s = math.cos(ry), math.sin(ry); lx, lz = sx * (w / 2 - 0.05), sz * (d / 2 - 0.05)
                self.rbox(cx + lx * c + lz * s, cz - lx * s + lz * c, 0.05, 0.05, 0.72, 'metal', ry, name='desk_leg')
    def chair(self, cx, cz, ry=0.0, color='fabric', collide='sandalye'):
        """Statik sandalye (toplantı vb.); ön yüz ry yönüne bakar. İŞ KOLTUĞU için chair değil seat() kullan."""
        self.rbox(cx, cz, 0.45, 0.45, 0.06, color, ry, y0=0.42, name='chair_seat', collide=collide)
        c, s = math.cos(ry), math.sin(ry)
        self.rbox(cx - 0.2 * s, cz - 0.2 * c, 0.45, 0.06, 0.5, color, ry, y0=0.45, name='chair_back')
        self.rbox(cx, cz, 0.08, 0.08, 0.42, 'metal', ry, name='chair_post')
    def round_table(self, cx, cz, r=0.6, h=0.74, color='wood', collide='masa'):
        self.cyl(cx, cz, r, 0.05, color, y0=h, name='table_top', collide=collide); self.cyl(cx, cz, 0.06, h, 'metal', name='table_leg')
    def table(self, cx, cz, w, d, ry=0.0, h=0.74, color='wood', collide='masa'):
        self.rbox(cx, cz, w, d, 0.05, color, ry, y0=h, name='table_top', collide=collide)
        c, s = math.cos(ry), math.sin(ry)
        for sx in (-1, 1):
            for sz in (-1, 1):
                lx, lz = sx * (w / 2 - 0.08), sz * (d / 2 - 0.08)
                self.rbox(cx + lx * c + lz * s, cz - lx * s + lz * c, 0.06, 0.06, h, 'metal', ry, name='table_leg')
    def sofa(self, cx, cz, w=2.0, d=0.85, ry=0.0, color='fabric2', collide='koltuk'):
        self.rbox(cx, cz, w, d, 0.4, color, ry, name='sofa_base', collide=collide)
        c, s = math.cos(ry), math.sin(ry)
        self.rbox(cx - 0.34 * s, cz - 0.34 * c, w, 0.18, 0.5, color, ry, y0=0.4, name='sofa_back')
    def toilet(self, cx, cz, ry=0.0):
        self.rbox(cx, cz, 0.4, 0.65, 0.4, 'white', ry, name='toilet', collide='klozet')
    def sink(self, cx, cz, ry=0.0, w=0.6):
        self.rbox(cx, cz, w, 0.45, 0.85, 'white', ry, name='sink', collide='lavabo')
    def plant(self, cx, cz, h=1.0):
        self.cyl(cx, cz, 0.25, 0.4, 'woodDark', name='pot'); self.cyl(cx, cz, 0.3, h, 'green', y0=0.4, seg=8, name='plant', collide='bitki')
    # --- çıktı
    def save(self):
        bpy.ops.export_scene.gltf(filepath=os.path.join(self.dir, self.id + '.glb'), export_format='GLB', export_apply=True)
        meta = {'tile': self.id, 'bounds': [round(self.bx0, 3), round(self.bz0, 3), round(self.bx1, 3), round(self.bz1, 3)], 'rects': self.rects, 'seats': self.seats,
                'doors': self.doors, 'rooms': self.rooms, 'notes': self.notes}
        json.dump(meta, open(os.path.join(self.dir, self.id + '.json'), 'w'), ensure_ascii=False, indent=1)
        self.preview()
        return meta
    def preview(self, scale=4):
        """preview.png: solda planın bu karosu, sağda modellediklerin (üstten) — karşılaştır! Kırmızı çerçeve=çarpışma, mavi nokta=koltuk(çizgi=bakış), yeşil=kapı."""
        from PIL import Image, ImageDraw
        im = Image.open(IMG).convert('RGB'); u0, u1, v0, v1 = TILES[self.id]
        crop = im.crop((u0, v0, u1, v1)).resize(((u1 - u0) * scale, (v1 - v0) * scale), Image.LANCZOS)
        W, H = crop.size; out = Image.new('RGB', (W * 2 + 10, H), 'white'); out.paste(crop, (0, 0))
        d = ImageDraw.Draw(out); ox = W + 10
        P = lambda x, z: ((U(x) - u0) * scale + ox, (V(z) - v0) * scale)
        for x0, z0, x1, z1, c, h in sorted(self.draw, key=lambda t: t[5]):
            a, b = P(x0, z0), P(x1, z1); d.rectangle([a, b], fill=c, outline='#00000030')
        for r in self.rects:
            a, b = P(r[0], r[1]), P(r[2], r[3]); d.rectangle([a, b], outline='#ff0000')
        for s in self.seats:
            p = P(s['x'], s['z']); d.ellipse([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5], fill='#0050ff')
            q = P(s['x'] + math.sin(s['ry']) * 0.6, s['z'] + math.cos(s['ry']) * 0.6); d.line([p, q], fill='#0050ff', width=3)
        for dr in self.doors:
            p = P(dr['x'], dr['z']); d.ellipse([p[0] - 6, p[1] - 6, p[0] + 6, p[1] + 6], outline='#00aa00', width=3)
        out.save(os.path.join(self.dir, 'preview.png'))
