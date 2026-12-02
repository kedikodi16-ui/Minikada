import sys; sys.path.insert(0, '/tmp/claude-0/-home-user-minikada/2113838d-9e4a-5505-adb8-162777bc54db/scratchpad/tiles')
from planlib import *
t = Tile('t4')
D = 'wallDark'
def hw(u0,u1,v,th,doors=(),color='wall',glass=False):  # yatay duvar (u aralığı, v sabit); kapılar u cinsinden (u,genişlik m)
    t.wall(X(u0),Z(v),X(u1),Z(v),t=th,color=color,doors=[(X(u),w) for u,w in doors],glass=glass)
def vw(u,v0,v1,th,doors=(),color='wall'):
    t.wall(X(u),Z(v0),X(u),Z(v1),t=th,color=color,doors=[(Z(v),w) for v,w in doors])

# ---- zeminler / odalar
t.room('CORRIDOR','Koridor',X(200),Z(222.7),X(348),Z(247.4),'#d9dde2')
t.room('ROOM-A','Oda (adı okunamadı)',X(200),Z(247.4),X(229),Z(281),'#cfd6dc')
t.room('STORAGE','Depo',X(229),Z(247.4),X(270),Z(281),'#cfd6dc')
t.room('MAIL ROOM','Posta Odası',X(200),Z(281),X(302),Z(320.5),'#d8d2c4')
t.room('MAIL ROOM (annex)','Posta Odası (üst kısım)',X(270),Z(247.4),X(302),Z(281),'#d8d2c4')
t.room('THINK TANK','Düşünce Odası',X(302),Z(247.4),X(348),Z(294.5),'#c9d3c9')
t.room('SHARED OFFICE','Ortak Ofis',X(302),Z(294.5),X(348),Z(342),'#d6cbb8')
t.room('PHONE ROOM','Telefon Odası',X(261),Z(321),X(302),Z(342),'#cbd2dc')
t.room('OPEN OFFICE','Açık Ofis',X(200),Z(342),X(348),Z(410),'#a89a8c')
t.room('OPEN OFFICE (üst)','Açık Ofis (üst şerit)',X(200),Z(321),X(261),Z(342),'#a89a8c')
t.floor(X(200),Z(205),X(348),Z(222.7),'#d9dde2','floor:toilet-lobby-strip')  # tuvalet bölümü altı (üst kısım t2)
t.notes.append('Tuvalet bölümü (v205-222) ve üstü t2 karosuna ait; burada yalnızca altı duvarlar çizildi.')

# ---- dış duvar (doğu)
vw(348,205,410,0.3,color=D)
# ---- koridor üst duvarı (tuvalet alt duvarı)
hw(197,228,222.7,0.25,color=D)
hw(228,257,222.7,0.25,doors=[(242.5,3.2)],color=D)   # çift kanat kapı (boşluk)
hw(257,322,222.7,0.25,doors=[(314.4,1.3)],color=D)
t.notes.append('Tuvalet (tümü cinsiyet) kapısı u~314 yay var ama duvar çizgisi kesintisiz görünüyor; kapı varsayıldı.')
for u,th in ((199.5,0.3),(228,0.25),(257,0.25),(284,0.15),(321,0.25)):
    vw(u,205,222.7,th,color=D if th>0.2 else 'wall')
# köşe/kolon kutuları
for (a,b,c,d) in ((197,222.7,203,227.5),(338,222.5,345,228),(338,332,345,338)):
    t.box(X(a),Z(b),X(c),Z(d),2.7,D,name='column',collide='kolon')

# ---- koridor alt duvarı / oda üstü
hw(200,275,247.4,0.25,doors=[(220.5,1.5),(237.5,1.4)],color=D)
hw(275,296,247.4,0.12,glass=True)
hw(296,302,247.4,0.25,color=D)
hw(302,348,247.4,0.15,doors=[(310,1.5)])
# ---- dikey duvarlar
vw(200,247.4,320.5,0.25,doors=[(289,1.3)],color=D)
vw(229,247.4,281,0.35,color=D)
vw(270,247.4,281,0.25,color=D)
vw(302,247.4,342,0.3,color=D)
hw(200,270,281,0.25,color=D)
hw(200,302,320.8,0.25,color=D)
hw(302,348,294.5,0.3,color=D)
# ---- telefon odası / ortak ofis alt duvarı
vw(261,321,342,0.15)
hw(261,348,342,0.15,doors=[(294.5,1.4),(309.5,1.4)])

# ---- oda A: raf
t.box(X(203),Z(250),X(207.5),Z(279),1.8,'metal',name='shelf',collide='raf')
# ---- depo rafları / tezgâhlar
t.box(X(241),Z(273.4),X(254),Z(280.4),1.0,'wood',name='cabinet',collide='dolap')
t.box(X(255),Z(273.4),X(268),Z(280.4),1.0,'wood',name='cabinet',collide='dolap')
for a,b in ((222,239),(239,254),(254,268)):
    t.box(X(a),Z(281.5),X(b),Z(287),0.9,'desk',name='counter',collide='tezgah')
t.box(X(294),Z(274),X(300),Z(289),1.8,'woodDark',name='cabinet',collide='dolap')
# ---- posta odası masası + oturak
t.desk(X(214.5),Z(315.5),w=2.6,d=1.0,collide='masa')
t.seat(X(215),Z(306),0.0,X(214.5),Z(315.5),pod='mail')
t.box(X(229),Z(312),X(261),Z(320),0.9,'wood',name='sorter',collide='tezgah')
t.notes.append('Posta odasındaki kesikli çizgi (u261-301, v316) modellenmedi; belirsiz.')
# ---- kabinler (Bodia?)
t.box(X(204),Z(323),X(233),Z(339),0.9,'desk',name='booth',collide='dolap')
t.box(X(233),Z(323),X(260),Z(339),0.9,'desk',name='booth',collide='dolap')
t.notes.append('Ofis altındaki iki gri kutu (etiket "Bodia"/okunamadı) alçak dolap/kabin olarak modellendi.')
# ---- telefon odası
t.chair(X(266),Z(331),ry=PI/2,color='fabric2')
t.table(X(279),Z(328),0.9,0.55,ry=PI/4,color='white')
# ---- ortak ofis
t.desk(X(329),Z(310),w=1.15,d=2.76,collide='masa')
t.seat(X(338),Z(310.6),-PI/2,X(329),Z(310),pod='shared')
t.chair(X(319),Z(310.6),ry=PI/2,color='fabric')
t.notes.append('Ortak ofiste sağdaki koyu koltuk iş koltuğu, soldaki soluk koltuk statik sandalye varsayıldı.')

# ---- açık ofis kabinleri
def pod(name, cols, seatx):
    rows = (375.0, 385.2)
    for cu,w in cols:
        for rv in rows: t.desk(X(cu),Z(rv),w=w*S-0.05,d=1.0,collide='masa')
    for su,cu in seatx:
        t.seat(X(su),Z(365),0.0,X(cu),Z(375),pod=name)
        t.seat(X(su),Z(395),PI,X(cu),Z(385.2),pod=name)
pod('FMP-2G',[(207.3,19.4),(228.1,21)],[(207.6,207.3),(229,228.1)])
pod('FMP-2D',[(268.8,20)],[(268,268.8)])
pod('FMP-2E',[(314.5,19.8),(335,20)],[(313,314.5),(334.4,335)])
t.box(X(297.6),Z(368.4),X(304),Z(392.4),1.2,'metal',name='endcap',collide='dolap')
t.notes.append('Çalışma kabinlerinin bölme çizgileri ve dış duvardaki gri cam şeritler (v217-232, v327-343) modellenmedi.')
m = t.save()
print({k:len(v) for k,v in m.items() if isinstance(v,list)})
