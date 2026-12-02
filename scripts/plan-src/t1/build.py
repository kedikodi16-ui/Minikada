import sys; sys.path.insert(0, '/tmp/claude-0/-home-user-minikada/2113838d-9e4a-5505-adb8-162777bc54db/scratchpad/tiles')
from planlib import *
t = Tile('t1')
D = 'wallDark'
# ---- zeminler / odalar (u,v piksel -> m)
def room(n, tr, u0, v0, u1, v1, c): t.room(n, tr, X(u0), Z(v0), X(u1), Z(v1), c)
room('UNLABELED SHAFT', 'Etiketsiz oda (kuzeybatı)', 20.6, 31, 46.5, 69.5, 'tile')
room('ELEVATOR LOBBY', 'Asansör Lobisi', 48.8, 31, 181, 70, 'tile')
room('ELEVATOR LOBBY', 'Asansör Lobisi', 114.4, 70, 181, 94, 'tile')
room('ELEVATOR LOBBY', 'Asansör Lobisi', 103.7, 94, 181, 115, 'tile')
room('STAIR #1', 'Merdiven 1', 20.6, 72, 100.6, 113, '#cfd3d8')
room('MEETING ROOM', 'Toplantı Odası', 28.5, 119, 116.3, 220, '#b9a99a')
room('RECEPTION', 'Resepsiyon', 119, 118, 198.6, 205, '#cdbfae')
# ---- duvarlar
t.wall(X(17.8), Z(27.5), X(17.8), Z(115.5), t=.6, color=D)            # batı dış duvar (üst kısım)
t.wall(X(26.8), Z(115.5), X(26.8), Z(205), t=.35, color=D)            # batı dış duvar (toplantı odası)
t.wall(X(15), Z(29.7), X(48), Z(29.7), t=.5, color=D)                 # kuzey, kalın kısım
t.wall(X(48), Z(30.4), X(181.5), Z(30.4), t=.3, color=D, doors=[(X(166.5), 2.8)])   # lobi kuzey + giriş kapısı
t.wall(X(151.8), Z(22), X(151.8), Z(29), t=.2, color=D)               # dışa çıkıntı
t.wall(X(47), Z(31), X(47), Z(34.5), t=.3, color=D)
t.wall(X(47), Z(34.5), X(47), Z(48), t=.3, glass=True)
t.wall(X(47), Z(48), X(47), Z(70), t=.3, color=D)
t.wall(X(15), Z(70.3), X(103.7), Z(70.3), t=.3, color=D, doors=[(X(93.5), 1.4)])    # merdiven kuzey duvarı + kapı
t.wall(X(102.2), Z(70), X(102.2), Z(116), t=.3, color=D)              # merdiven doğu
t.box(X(103.7), Z(72.5), X(114.4), Z(94.4), 2.7, D, name='elevator_shaft', collide='asansör')
t.wall(X(181.5), Z(18), X(181.5), Z(129), t=.25, color=D, doors=[(Z(81.2), 1.4)])   # lobi doğu duvarı + kapı
t.wall(X(15), Z(116), X(104), Z(116), t=.65, color=D)                 # merdiven güney / toplantı kuzey
t.wall(X(104), Z(116.5), X(200), Z(116.5), t=.25, color=D, doors=[(X(149.4), 2.6)])  # lobi güney / resepsiyon kuzey + çift kapı
t.wall(X(117.2), Z(118), X(117.2), Z(205), t=.2, color=D)             # toplantı doğu / resepsiyon batı
t.wall(X(199.2), Z(156), X(199.2), Z(205), t=.25, color=D)            # resepsiyon doğu
# ---- toplantı odası
t.rbox(X(72.9), Z(176.3), 2.3, 8.5, 0.05, 'wood', 0, y0=0.74, name='conf_table_top', collide='masa')
for sx in (-0.8, 0.8):
    for dz in (-3.4, 0, 3.4):
        t.rbox(X(72.9) + sx, Z(176.3) + dz, 0.08, 0.08, 0.74, 'metal', 0, name='conf_leg')
for vv in (149.3, 160.7, 171.4, 182.1, 192.9, 202.9):
    t.chair(X(58.6), Z(vv), PI / 2, 'fabric')
    t.chair(X(87.3), Z(vv), -PI / 2, 'fabric')
t.box(X(28.6), Z(146.4), X(36.4), Z(197.9), 0.8, 'wood', name='credenza', collide='dolap', clip=False)
t.sofa(X(34), Z(141.5), 0.8, 0.7, PI / 4, 'fabric2')
t.sofa(X(34.5), Z(202), 0.8, 0.7, 3 * PI / 4, 'fabric2')
t.box(X(108), Z(156), X(116.3), Z(181), 0.9, 'white', name='RT1_cabinet', collide='dolap')
# ---- resepsiyon
t.sofa(X(126), Z(154), 0.85, 0.8, 0, 'fabric')
t.sofa(X(126), Z(180.6), 0.85, 0.8, PI, 'fabric')
t.round_table(X(124.5), Z(166.9), 0.35, 0.5, 'wood')
t.box(X(170), Z(155.6), X(182), Z(197.5), 1.05, 'wood', name='reception_desk', collide='resepsiyon masası')
t.box(X(182), Z(155.6), X(198.6), Z(167.5), 1.05, 'wood', name='reception_desk', collide='resepsiyon masası')
t.seat(X(188.8), Z(183), -PI / 2, X(176), Z(183), pod='reception')
t.notes += ['Kuzeybatı oda (u20-46,v31-69) etiketsiz; boş çizili.',
 'Lobi giriş kapısı (u154-179,v30) cam çift/üçlü kapı olarak ölçüldü, kanat sayısı belirsiz.',
 'Toplantı odası doğu kapısı v208-220 (t3 karosunda).',
 'RT1 kutusu ve RT3 koltukları/hatchli şerit (dolap/bank) türü belirsiz; tahmini boyut.',
 'Resepsiyon koltuk yönleri ve resepsiyonist sandalye yönü tahmini; resepsiyon güney sınırı bilinmiyor (v205 kullanıldı).',
 'Kuzey dışındaki iki ince çizgi (u28-35,v17-28) çizilmedi.',
 'Merdiven içi basamaklar çizimde yok.']
m = t.save()
print({k: len(m[k]) for k in ('rects','seats','doors','rooms')})
