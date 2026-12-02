import sys; sys.path.insert(0, '/tmp/claude-0/-home-user-minikada/2113838d-9e4a-5505-adb8-162777bc54db/scratchpad/tiles')
from planlib import *
t = Tile('t7')
# piksel -> metre kısayolları
def rect(u0, v0, u1, v1): return X(u0), Z(v0), X(u1), Z(v1)
# ---- zeminler / odalar
t.room('OPEN OFFICE', 'Açık Ofis', *rect(43, 661, 200, 776), '#cfd3d6')
t.room('OPEN OFFICE (south strip)', 'Açık Ofis (güney şerit)', *rect(130, 776, 200, 797), '#cfd3d6')
t.room('THINK TANK', 'Düşünce Odası', *rect(43, 617, 86, 661), 'carpet')
t.room('PROJECT ROOM', 'Proje Odası', *rect(86, 617, 150, 661), 'tile')
t.room('CORRIDOR', 'Koridor', *rect(152, 615, 185, 650), '#e3ddd2')
# ---- duvarlar
t.wall(X(41.5), Z(615), X(41.5), Z(776), t=0.3, color='wallDark')            # batı dış duvar
t.wall(X(40), Z(616.2), X(150), Z(616.2), t=0.28, color='wallDark')          # kuzey (üst) duvar
t.wall(X(43), Z(660.6), X(86), Z(660.6), t=0.15, doors=[(X(79), 1.38)])      # think tank alt duvar + kapı
t.wall(X(86), Z(617), X(86), Z(661), t=0.2, color='wallDark')               # think tank / proje arası
t.wall(X(86), Z(660.8), X(150), Z(660.8), t=0.2, color='wallDark', doors=[(X(118), 1.38)])  # proje odası alt + kapı
t.wall(X(149.6), Z(616), X(149.6), Z(661), t=0.25, color='wallDark')        # proje odası doğu
t.wall(X(152.4), Z(623), X(152.4), Z(661), t=0.06, glass=True)              # doğu cam şerit
t.wall(X(185.6), Z(612), X(185.6), Z(649.5), t=0.26, color='wallDark')      # sağdaki dolap sütunu duvarı
t.box(X(177), Z(646), X(187), Z(649.5), 2.7, 'wallDark', name='wall', collide='duvar')  # ayak
t.wall(X(187), Z(648.3), X(200), Z(648.3), t=0.1)                            # ince çizgi (duvar?)
t.wall(X(42), Z(776.5), X(129), Z(776.5), t=0.1, glass=True)                 # güney cam duvar (batı bölüm)
t.wall(X(130.5), Z(773), X(130.5), Z(803), t=0.3, color='metal')            # girinti duvarı
t.box(*rect(129, 796, 141, 803), 2.7, 'metal', name='wall', collide='duvar')
t.box(*rect(141, 797, 153, 799), 2.7, 'metal', name='wall', collide='duvar')
t.box(*rect(133, 789, 140, 796), 2.7, 'wallDark', name='wall', collide='duvar')  # kolon
t.wall(X(153), Z(797.8), X(200), Z(797.8), t=0.12, glass=True)               # güney cam duvar (doğu bölüm)
for (uu, vv) in ((48, 663.6), (48, 772)):                                    # küçük kolonlar
    t.box(X(uu - 1.5), Z(vv - 1.5), X(uu + 1.5), Z(vv + 1.5), 2.7, 'wall', name='column', collide='kolon')
# ---- Think Tank: gri koltuklar + yan sehpalar
t.sofa(X(65.6), Z(624.4), 1.0, 0.9, 0.0, 'fabric2', collide='koltuk')
t.table(X(70), Z(631.6), 0.6, 0.45, 0.2, h=0.45, color='woodDark')
t.sofa(X(50.6), Z(634.4), 1.0, 0.9, PI / 2 - 0.3, 'fabric2', collide='koltuk')
t.table(X(56.6), Z(638), 0.5, 0.7, PI / 2 - 0.4, h=0.45, color='woodDark')
t.sofa(X(56.9), Z(653), 1.0, 0.9, PI / 2 + 0.4, 'fabric2', collide='koltuk')
t.table(X(64.4), Z(648.8), 0.5, 0.6, 0.5, h=0.45, color='woodDark')
t.notes.append('Think Tank: 3 gri koltuk + 3 yan sehpa yaklaşık konum/açıyla; tam ayrıntı okunamadı.')
# ---- Proje odası: duvar boyu masalar + 4 iş koltuğu (RR.6)
for vc in (628.3, 649.3):
    t.desk(X(93), Z(vc), w=2.3, d=1.1, ry=PI / 2)
    t.desk(X(143.8), Z(vc), w=2.3, d=1.1, ry=PI / 2)
for vc in (629.4, 649):
    t.seat(X(103), Z(vc), -PI / 2, X(93), Z(628.3 if vc < 640 else 649.3), pod='proje-sol')
    t.seat(X(133), Z(vc), PI / 2, X(143.8), Z(628.3 if vc < 640 else 649.3), pod='proje-sag')
# ---- Dolap sütunu (sağ üst)
for k in range(5):
    t.box(*rect(178, 613 + k * 6.1, 184.3, 613 + k * 6.1 + 5.7), 1.0, 'woodDark', name='locker', collide='dolap')
t.box(*rect(178, 643.5, 184.3, 647.5), 0.6, 'woodDark', name='locker', collide='dolap')
t.notes.append('Sağ üstteki 5 hücreli sütun (u178-184,v613-643): ne olduğu belirsiz, dolap/basamak olarak modellendi.')
# ---- Pod'lar (FMP-1(6)): 2 adet
def pod(ux, name):
    # ux: sol masa merkezi u
    cl, cr = ux, ux + 10.2          # sol/sağ masa merkez u
    hx = (cl + cr) / 2
    zc = Z(716.1)
    t.desk(X(cl), zc, w=5.5, d=1.15, ry=PI / 2)
    t.desk(X(cr), zc, w=5.5, d=1.15, ry=PI / 2)
    t.desk(X(hx), Z(688.3), w=2.9, d=0.75, ry=0)
    t.desk(X(hx), Z(743.8), w=2.9, d=0.75, ry=0)
    for vc in (702, 728):
        t.seat(X(cl - 10), Z(vc), PI / 2, X(cl), Z(vc), pod=name)
        t.seat(X(cr + 9.6), Z(vc), -PI / 2, X(cr), Z(vc), pod=name)
pod(70.5, 'podA')
pod(123.6, 'podB')
# ---- Orta-sağ masa grubu (EP 1 (6)), sandalyesiz
t.desk(X(184.7), Z(678.5), w=2.83, d=0.8, ry=0)
t.desk(X(181.8), Z(700), w=4.1, d=0.7, ry=PI / 2)
t.desk(X(188), Z(700), w=4.1, d=0.7, ry=PI / 2)
t.box(*rect(178.6, 718, 191, 730.6), 0.9, 'metal', name='cabinet', collide='dolap')
t.notes.append('EP 1 (6) masa grubu (u172-197,v675-731) çevresinde sandalye çizili değil; sadece masa/dolap modellendi.')
# ---- FMP-2 (4) sıra masa
x0, x1 = X(159.3), X(201.8)
z0, z1 = Z(754.3), Z(775)
t.box(x0, z0, x1, z1, 0.05, 'desk', y0=0.72, name='desk_top', collide='masa')
for lx in (x0 + 0.05, X(199.9)):
    for lz in (z0 + 0.05, z1 - 0.05):
        t.box(lx - 0.025, lz - 0.025, lx + 0.025, lz + 0.025, 0.72, 'metal', name='desk_leg')
zm = (z0 + z1) / 2
for uc in (171.3, 192):
    t.seat(X(uc), Z(749.2), 0.0, X(uc), zm, pod='fmp2')
    t.seat(X(uc), Z(779.4), PI, X(uc), zm, pod='fmp2')
t.notes.append('FMP-2 masa u159-202 karo sınırı u200 ile kırpıldı; doğu ucu t8 tarafında kalır.')
t.notes.append('Proje odası (RR.6) sandalyelerinin yönü masaya doğru varsayıldı; Think Tank koltuk yönleri yaklaşık.')
t.notes.append('Doğu ince duvar v648.3 (u187-200) ve gri çizgiler (v622,632) komşu karoya ait olabilir; belirsiz.')
meta = t.save()
print({k: (len(v) if isinstance(v, list) else v) for k, v in meta.items()})
