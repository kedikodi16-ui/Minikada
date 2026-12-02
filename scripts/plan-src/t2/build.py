import sys; sys.path.insert(0, '/tmp/claude-0/-home-user-minikada/2113838d-9e4a-5505-adb8-162777bc54db/scratchpad/tiles')
from planlib import *
t = Tile('t2')
x, z = X, Z
TL='#dfe6ec'
# zeminler / odalar
t.room('TOILETS WOMEN','Kadın Tuvaleti', x(201.5),z(100),x(242),z(205), TL)
t.room('TOILETS MEN','Erkek Tuvaleti', x(242),z(100),x(283),z(205), TL)
t.room('TECHNICAL ROOM','Teknik Oda', x(283),z(100),x(348),z(169.3), '#cfcfcf')
t.room('JANITOR','Temizlik Odası', x(283),z(169.3),x(321),z(190.6), '#cfd6dc')
t.room('TOILETS ALL GENDERED','Cinsiyetten Bağımsız Tuvalet', x(283),z(190.6),x(321),z(205), TL)
t.room('CORRIDOR','Koridor', x(321),z(169.3),x(348),z(205), '#c9c2b4')
# dış / taşıyıcı duvarlar
t.wall(x(200),z(99.3),x(390),z(99.3), t=0.3, color='wallDark')      # kuzey dış duvar (doğuda kalın uzantı)
t.wall(x(348),z(99.3),x(348),z(209), t=0.5, color='wallDark')       # doğu dış duvar
t.wall(x(201.5),z(99.3),x(201.5),z(209), t=0.3, color='wallDark')   # kadın WC batı duvarı
# bölme duvarları
t.wall(x(283.3),z(99.3),x(283.3),z(209), t=0.2)                      # erkek WC / teknik oda / temizlik doğu-batı
t.wall(x(283),z(169.3),x(348),z(169.3), t=0.2, doors=[(x(337.5),1.45)])  # teknik oda alt duvarı + kapı
t.wall(x(321),z(169.3),x(321),z(209), t=0.2, doors=[(z(181.5),1.37)])    # temizlik doğu duvarı + kapı
t.wall(x(283),z(190.8),x(321),z(190.8), t=0.3, color='wallDark')    # temizlik / tuvalet arası
# tuvalet blokları
t.wall(x(242),z(100),x(242),z(162), t=0.8, color='wall')            # tesisat şaftı (orta)
t.wall(x(217.5),z(163.2),x(262),z(163.2), t=0.46, color='wallDark')
t.wall(x(242),z(163),x(242),z(193), t=0.5, color='wallDark')
t.wall(x(221),z(193.3),x(262),z(193.3), t=0.5, color='wallDark')
t.wall(x(226.5),z(193),x(226.5),z(209), t=0.3, color='wallDark')
t.wall(x(256.5),z(193),x(256.5),z(209), t=0.3, color='wallDark')
# kuzey şerit çizgisi (v=114) + kabin kapıları
t.wall(x(203),z(114),x(345),z(114), t=0.06, h=2.4, color='metal', doors=[(x(228),0.8),(x(257),0.8)])
for u in (217.5, 267):
    t.wall(x(u),z(100.6),x(u),z(114), t=0.05, h=1.9, color='metal')
# kabin bölmeleri
for v in (123,135,148):
    t.wall(x(217.5),z(v),x(238.5),z(v), t=0.05, h=1.9, color='metal')
    t.wall(x(246),z(v),x(255.6 if v==148 else 267),z(v), t=0.05, h=1.9, color='metal')
# klozetler
for v in (107.5,129.4,142.5,155):
    t.toilet(x(233.5),z(v),-PI/2)
    t.toilet(x(250.5),z(v),PI/2)
# lavabolar
for u in (235,248):
    for v in (172,184.4): t.sink(x(u),z(v),0,w=0.6)
for u in (238.1,245): t.rbox(x(u),z(198.8),0.4,0.35,0.85,'white',0,name='sink',collide='lavabo')
# teknik oda şaftı
t.box(x(284),z(101),x(318),z(110),2.7,'metal',name='saft',collide='şaft')
# temizlik odası
t.box(x(285),z(179),x(292),z(186),0.3,'metal',name='mopsink',collide='paspas lavabosu')
t.box(x(284),z(186),x(297),z(189.5),0.9,'metal',name='tezgah',collide='tezgah')
# cinsiyetsiz tuvalet
t.toilet(x(290.2),z(197.5),0)
t.rbox(x(312.8),z(196),1.65,0.8,0.85,'white',0,name='tezgah',collide='lavabo')
t.notes += ['Kabin ön kapıları plandaki açık çizim nedeniyle modellenmedi; yalnızca 1. sıra kabinlerde v=114 çizgisinde kapı boşluğu varsayıldı.',
 'v=114 çizgisi teknik odada da devam ediyor (ince çizgi); duvar olarak çizildi, gerçekte tavan/şaft kenarı olabilir.',
 'Ayak bölgesindeki iki küçük oval (u238,u245,v199) lavabo/el kurutma olabilir; lavabo varsayıldı.',
 'Dış mekandaki I işaretleri (aks/kolon) modellenmedi; kuzey duvarın doğu uzantısı (u348-390) dışarıda dekor.',
 'Temizlik odasındaki X kutusu kısa gider/lavabo varsayıldı; teknik odadaki X kutusu şaft varsayıldı.',
 'Kuzey şeritte (v100-114) sol dolap kutusu (u203-217) ve sağ kutu (u267-283) boş bırakıldı.']
t.save()
print(len(t.rects),len(t.doors),len(t.rooms))
