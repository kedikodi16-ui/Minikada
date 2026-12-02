import sys; sys.path.insert(0, '/tmp/claude-0/-home-user-minikada/2113838d-9e4a-5505-adb8-162777bc54db/scratchpad/tiles')
from planlib import *
t = Tile('t5')
x, z = X, Z
GREY = '#b9bdc6'
# ---- odalar / zeminler
t.room('COLLABORATION AREA', 'İşbirliği Alanı', x(28), z(420), x(146), z(558), '#cfc8bb')
t.room('CORRIDOR', 'Koridor', x(146), z(420), x(200), z(558), '#dfe6ec')
t.room('MEETING ROOM', 'Toplantı Odası', x(43.5), z(559.5), x(132), z(615), '#a8b0bd')
t.room('UTILITY AREA', 'Yardımcı Alan', x(135), z(560), x(152), z(615), '#dfe6ec')
t.room('CORRIDOR 2', 'Koridor', x(152), z(560), x(185), z(615), '#dfe6ec')
# ---- duvarlar
t.wall(x(27), z(405), x(27), z(558.6), t=0.3, color='wallDark')                      # batı dış duvar
t.wall(x(25), z(558.6), x(44), z(558.6), t=0.3, color='wallDark')                    # gri köşe
t.wall(x(42.2), z(558.6), x(42.2), z(616), t=0.3, color='wallDark')                  # toplantı odası batı
t.wall(x(29), z(419.2), x(62.5), z(419.2), t=0.25, color='wallDark')                 # üst duvar kalın
t.wall(x(62.5), z(419.2), x(128), z(419.2), t=0.1, doors=[(x(81.7), 1.7), (x(96.7), 1.7)])  # ince + çift kanat kapı
t.wall(x(127), z(420), x(158), z(420), t=0.25, color='wallDark')                     # sağ üst oda alt duvarı
t.wall(x(129), z(405), x(129), z(420), t=0.25, color='wallDark')
t.wall(x(158.3), z(405), x(158.3), z(420), t=0.25, color='wallDark')
t.wall(x(42), z(558.6), x(93), z(558.6), t=0.3, color='wallDark')                    # toplantı odası üst kalın
t.wall(x(93), z(558.6), x(133), z(558.6), t=0.1, doors=[(x(125.4), 1.4)])            # ince + kapı
t.wall(x(131.5), z(558.6), x(151), z(558.6), t=0.3, color='wallDark')                # utility üst
t.wall(x(133.4), z(558), x(133.4), z(616), t=0.3, color='wallDark')                  # toplantı/utility arası
t.wall(x(185.8), z(557.5), x(185.8), z(616), t=0.28, color='wallDark')               # think tank batı
t.wall(x(178), z(559), x(186), z(559), t=0.3, color='wallDark')                      # kalın ağız
t.wall(x(186), z(558.5), x(200), z(558.5), t=0.1)                                    # think tank üst
t.wall(x(186), z(605.6), x(200), z(605.6), t=0.12)                                   # think tank alt
# batı duvardaki gri kolon/pencere şeridi
t.box(x(25), z(437), x(29), z(452), 2.7, GREY, name='kolon', collide='kolon')
t.box(x(29), z(441), x(36), z(447), 1.0, GREY, name='kutu', collide='kutu')
t.box(x(29), z(551), x(36), z(557), 1.0, GREY, name='kutu', collide='kutu')
# ---- İşbirliği alanı
t.sofa(x(85), z(447.5), w=3.0, d=1.1, ry=0, color='#4a5568', collide='koltuk')
t.sofa(x(85), z(467.2), w=3.0, d=1.1, ry=PI, color='#4a5568', collide='koltuk')
t.table(x(85), z(457.7), 2.5, 1.0, h=0.45, color='wood')
# gri kenar koltuk grupları (iki sütun, karşılıklı)
for i in range(5):
    v = 439.6 + 5.8 * i
    t.sofa(x(119.5), z(v), w=0.62, d=0.95, ry=PI / 2, color=GREY, collide='koltuk')
    t.sofa(x(128), z(v), w=0.62, d=0.95, ry=-PI / 2, color=GREY, collide='koltuk')
    v2 = 513.4 + 5.8 * i
    t.sofa(x(119.5), z(v2), w=0.62, d=0.95, ry=PI / 2, color=GREY, collide='koltuk')
    t.sofa(x(128), z(v2), w=0.62, d=0.95, ry=-PI / 2, color=GREY, collide='koltuk')
# EP.1 masaları (2x2 hücre)
for v0, v1 in ((438, 463.7), (510, 535.6)):
    vm = (v0 + v1) / 2
    for a, b in ((v0, vm), (vm, v1)):
        t.box(x(146.2), z(a), x(158.7), z(b), 0.9, 'desk', name='EP1', collide='masa', clip=False)
# turuncu vurgulu tezgâh (RT.12)
t.box(x(135), z(481), x(159.4), z(494), 0.9, 'wood', name='tezgah', collide='tezgah', clip=False)
t.cyl(x(131), z(487), 0.36, 0.5, 'wood', name='yan_masa', collide='masa')
t.cyl(x(92.5), z(483), 0.38, 0.5, GREY, name='yan_masa2', collide='masa')
# sol duvar: gri koltuklar
t.rbox(x(43.3), z(453.5), 1.0, 1.0, 0.45, GREY, ry=-0.35, name='koltuk', collide='koltuk')
t.rbox(x(37), z(463.5), 0.7, 0.5, 0.4, GREY, ry=0.5, name='puf', collide='puf')
t.rbox(x(38), z(525.5), 0.7, 0.5, 0.4, GREY, ry=-0.5, name='puf', collide='puf')
t.rbox(x(43), z(535), 1.0, 1.0, 0.45, GREY, ry=0.4, name='koltuk', collide='koltuk')
# sol masa + 2 sandalye
t.table(x(37.7), z(493), 1.4, 1.5, color=GREY)
t.chair(x(37.7), z(483.3), ry=0, color=GREY)
t.chair(x(37.7), z(503), ry=PI, color=GREY)
# yuvarlak masa + 4 koltuk
t.round_table(x(85), z(513.5), r=0.75, color='white')
for (u, v, ry) in ((73, 502, PI / 4), (96, 502, -PI / 4), (73, 524, 3 * PI / 4), (96, 524, -3 * PI / 4)):
    t.chair(x(u), z(v), ry=ry, color='black')
# ---- Toplantı odası
t.table(x(82.5), z(588.3), 4.8, 2.1, color='white')
for u in (66.7, 77, 87.5, 97.5):
    t.chair(x(u), z(575), ry=0, color='black'); t.chair(x(u), z(601.7), ry=PI, color='black')
t.chair(x(55.8), z(588.3), ry=PI / 2, color='black'); t.chair(x(109.2), z(588.3), ry=-PI / 2, color='black')
t.box(x(124.2), z(574.2), x(131.7), z(599.2), 0.8, 'wood', name='RT1', collide='dolap', clip=False)
# ---- Utility area dolapları
t.box(x(135.5), z(560), x(142.5), z(575), 0.9, 'metal', name='dolap', collide='dolap')
t.box(x(135.5), z(577.5), x(142), z(595), 0.9, 'white', name='tezgah', collide='dolap')
t.box(x(136), z(596), x(141.5), z(604), 0.9, 'white', name='dolap', collide='dolap')
t.box(x(136.5), z(606), x(144), z(614.5), 0.9, 'white', name='dolap', collide='dolap')
# ---- Think tank yanı sıra koltuklar + içerideki 2 sandalye
for i in range(8):
    t.sofa(x(181.2), z(565.6 + 6.25 * i), w=0.62, d=0.8, ry=PI / 2, color=GREY, collide='koltuk')
t.chair(x(193), z(585), ry=PI / 2, color='black'); t.chair(x(193), z(597.5), ry=PI / 2, color='black')
t.notes += ['Gri çizilen koltuk sütunları (u115-132 iki sütun, u178-185 tek sütun) koltuk/sıra olarak yorumlandı; tür belirsiz.',
 'Turuncu vurgulu blok (RT.12) tezgâh olarak; EP.1 2x2 hücreli bloklar masa olarak yorumlandı.',
 'Gri çapraz ince çizgiler ve (92.5,483) çember: tür belirsiz; yalnızca çember küçük masa olarak çizildi.',
 'u>=200 olan desk pod, think tank masası ve sandalyeleri t6\'ya ait; bu karoda iş sandalyesi yok.',
 'Think Tank odası (u187+) başka karoda kayıtlı; burada yalnızca batı duvarı/sol sandalyeler var.',
 'Üst çift kapı (u74-104) iki kanat 1.7m olarak alındı.']
m = t.save()
print({k: len(v) for k, v in m.items() if isinstance(v, list)})
