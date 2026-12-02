import sys; sys.path.insert(0, '/tmp/claude-0/-home-user-minikada/2113838d-9e4a-5505-adb8-162777bc54db/scratchpad/tiles')
from planlib import *
t = Tile('t8')
x, z = X, Z
# odalar (zemin)
t.room('OPEN OFFICE', 'Açık Ofis', x(200), z(648.5), x(346), z(798), '#d8d2c6')
t.room('THINK TANK', 'Düşünce Odası', x(227.5), z(600), x(267), z(648.3), '#c9b79c')
t.room('SHARED OFFICE', 'Paylaşılan Ofis', x(186.7), z(600), x(225), z(648.3), '#c9b79c')
t.room('STAGING ROOM', 'Hazırlık Odası', x(270), z(600), x(303), z(648.3), '#cfd3d8')
t.room('CONNECTIVITY ROOM', 'Bağlantı Odası', x(306), z(600), x(345.5), z(648.3), '#cfd3d8')
# duvarlar
HZ = z(648.4)
t.wall(x(186.7), HZ, x(268.6), HZ, t=0.15, color='wall', doors=[(x(218), 1.5), (x(234), 1.5)])
t.wall(x(268.6), HZ, x(347), HZ, t=0.25, color='wallDark', doors=[(x(295.8), 1.35), (x(314.7), 1.35)])
t.wall(x(226), z(600), x(226), z(649.5), t=0.3, color='wallDark')
t.wall(x(268.6), z(600), x(268.6), z(649.7), t=0.3, color='wallDark')
t.wall(x(304.5), z(600), x(304.5), z(649.7), t=0.35, color='wallDark')
t.wall(x(277.2), z(611), x(277.2), z(647), t=0.06, glass=True)
t.wall(x(277.2), z(615.2), x(302.8), z(615.2), t=0.06, glass=True)
# dış duvarlar
RX = x(347.2)
t.wall(RX, z(600), RX, z(672), t=0.4, color='wallDark')
t.wall(RX, z(672), RX, z(767), t=0.15, glass=True)
t.wall(RX, z(767), RX, z(799), t=0.4, color='wallDark')
BZ = z(797.5)
t.wall(x(200), BZ, x(228), BZ, t=0.15, glass=True)
t.wall(x(228), BZ, x(251.5), BZ, t=0.35, color='wallDark')
t.wall(x(251.5), BZ, x(325), BZ, t=0.15, glass=True)
t.wall(x(325), BZ, x(350.5), BZ, t=0.35, color='wallDark')
# kolonlar
for (u, v, w, d) in [(341.3, 664.5, 0.62, 0.75), (341.3, 791, 0.62, 0.7), (239.7, 791, 0.75, 0.7), (200, 664.5, 0.9, 0.8)]:
    t.box(x(u) - w / 2, z(v) - d / 2, x(u) + w / 2, z(v) + d / 2, 2.7, 'black', name='column', collide='kolon')
# yan yana iki kabin (pod A, B): 4 yan koltuk
def side_pod(name, u0, u1, ud, uL, uR, uend0, uend1):
    cols = [((u0 + ud) / 2), ((ud + u1) / 2)]
    rows = [(675.4, 701.0), (701.0, 724.6)]
    for cu in cols:
        for r0, r1 in rows:
            t.desk(x(cu), z((r0 + r1) / 2), w=(ud - u0) * S, d=(r1 - r0) * S, collide='masa')
    for (v0, v1) in [(669.4, 675.4), (724.6, 730.6)]:
        t.box(x(uend0), z(v0), x(uend1), z(v1), 0.75, 'wood', name='cabinet', collide='dolap')
    for cv, (r0, r1) in zip((687, 712.4), rows):
        dv = (r0 + r1) / 2
        t.seat(x(uL), z(cv), PI / 2, x(cols[0]), z(dv), pod=name)
        t.seat(x(uR), z(cv), -PI / 2, x(cols[1]), z(dv), pod=name)
        t.seat  # noqa
side_pod('FMP-1A', 230, 252, 241, 226, 256, 228.4, 253.6)
side_pod('FMP-1B', 294.4, 315, 304, 289, 319, 292.4, 317)
# alt kabinler C, D: 2x2, üstte/altta koltuk
def row_pod(name, u0, ud, u1, cu_chairs):
    cols = [(u0 + ud) / 2, (ud + u1) / 2]
    for cu in cols:
        for (v0, v1) in [(754, 764.2), (764.2, 774.4)]:
            t.desk(x(cu), z((v0 + v1) / 2), w=(ud - u0) * S, d=(v1 - v0) * S, collide='masa')
    for cu, dc in zip(cu_chairs, cols):
        t.seat(x(cu), z(749.5), 0.0, x(dc), z(759.1), pod=name)
        t.seat(x(cu), z(778.5), PI, x(dc), z(769.3), pod=name)
row_pod('FMP-2C', 221.4, 241.6, 262.6, (230.5, 252))
row_pod('FMP-2D', 282.4, 303.6, 324.6, (291.6, 313))
# düşünce odası: yuvarlak masa + statik sandalyeler
tc = (x(248), z(626.5))
t.round_table(tc[0], tc[1], r=0.92, collide='masa')
for (u, v) in [(259.5, 621), (236, 630.5), (252, 637.5)]:
    cx_, cz_ = x(u), z(v)
    t.chair(cx_, cz_, math.atan2(tc[0] - cx_, tc[1] - cz_), color='fabric2')
t.notes += ['Düşünce Odası 5. sandalye (v~614.5) karo sınırının kuzeyinde, t6 sahiplenir.',
            'Paylaşılan Ofis masa/sandalyeleri u<200 olduğundan t7 sahiplenir.',
            'Hazırlık Odası solundaki kesik çizgili şerit (u270-277) ve iç ince çizgiler: ne olduğu okunamadı; ince cam bölme olarak çizildi.',
            'Bağlantı Odası ve Hazırlık Odası kuzey sınırı karo dışında; oda dikdörtgeni yaklaşık.',
            'Sağ dış duvarda v672-767 arası cam şerit, alt duvarda pencere şeritleri cam olarak çizildi; kapı kanatları modellenmedi (sadece boşluk).',
            'RP-1(2) uç parçaları (kabin başı) alçak dolap olarak modellendi.']
m = t.save()
print({k: len(m[k]) for k in ('rects', 'seats', 'doors', 'rooms')}, sum(1 for r in m['rects'] if r[4] == 'duvar'))
