import sys; sys.path.insert(0, '/tmp/claude-0/-home-user-minikada/2113838d-9e4a-5505-adb8-162777bc54db/scratchpad/tiles')
from planlib import *
t = Tile('t3')
def P(u, v): return X(u), Z(v)
def W(u0, v0, u1, v1, t_=0.25, doors=(), glass=False, color='wall', h=2.7):
    x0, z0 = P(u0, v0); x1, z1 = P(u1, v1)
    t.wall(x0, z0, x1, z1, t=t_, h=h, color=color, doors=doors, glass=glass)
def B(u0, v0, u1, v1, h, color, collide=None, y0=0.0, name='box'):
    x0, z0 = P(u0, v0); x1, z1 = P(u1, v1)
    t.box(x0, z0, x1, z1, h, color, y0=y0, name=name, collide=collide)
def FL(name, tr, u0, v0, u1, v1, c):
    x0, z0 = P(u0, v0); x1, z1 = P(u1, v1); t.room(name, tr, x0, z0, x1, z1, c)
def CH(u, v, ry, color='fabric'): t.chair(X(u), Z(v), ry, color)
def toward(cu, cv, tu, tv): return math.atan2((tu - cu), (tv - cv))
DK = 'wallDark'

# ---------- ZEMİNLER / ODALAR
FL('STAFF LOUNGE', 'Personel Salonu', 29, 233.5, 156, 326, 'carpet')
FL('CORRIDOR', 'Koridor', 158, 205, 200, 410, 'tile')
FL('THINK TANK', 'Düşünce Odası', 29, 328, 76, 372, 'carpet')
FL('STORAGE', 'Depo', 76.5, 328, 119.5, 372, 'tile')
FL('UTILITY AREA', 'Yardımcı Alan', 120, 328, 156, 372, 'tile')
FL('MEETING ROOM', 'Toplantı Odası', 29, 372.5, 88, 440, 'carpet')
FL('PRIVATE OFFICE', 'Çalışma Odası', 89, 372.5, 130, 440, 'carpet')
FL('STORAGE 2', 'Depo 2', 133, 372.5, 156, 440, 'tile')

# ---------- DIŞ BATI DUVAR (kalın; cam parçalar gri pencere)
W(27, 205, 27, 216, 0.4, color=DK)
W(27, 216, 27, 232, 0.4, glass=True)
W(27, 232, 27, 322, 0.4, color=DK)
W(27, 322, 27, 337, 0.4, glass=True)
W(27, 337, 27, 410, 0.4, color=DK)
# kuzey kalın duvar + dönüş
W(27, 223.3, 119, 223.3, 0.5, color=DK)
W(118, 223, 118, 239, 0.3, color=DK)
W(198.5, 205, 198.5, 227, 0.3, color=DK)
W(199.6, 264, 199.6, 284, 0.15)
# kuzey niş: dolap + tezgâh
B(35, 225.5, 49, 234, 2.2, 'wood', 'dolap')
B(49, 227, 116, 233.3, 0.9, 'desk', 'tezgah')
B(60, 227.5, 69, 232.5, 0.1, 'white', None, y0=0.9, name='sink_top')
# ---------- LOUNGE ALKOV (duvar u156, kalın)
W(156.4, 246.5, 156.4, 308, 0.3, color=DK)
W(143.5, 247.5, 157, 247.5, 0.3, color=DK)
W(144.3, 246, 144.3, 251, 0.3, color=DK)
W(144.3, 305, 144.3, 326.5, 0.3, color=DK)
# cam bölme + çift kapı (v264.4)
W(157, 264.4, 166, 264.4, 0.08, glass=True)
W(191.5, 264.4, 200, 264.4, 0.08, glass=True)
x, z = P(178.5, 264.4); t.doors.append({'x': round(x, 3), 'z': round(z, 3), 'w': 2.8, 'axis': 'x'})
# ---------- ORTA YATAY DUVAR v326.7
W(27, 326.7, 157, 326.7, 0.25, doors=[(X(43.3), 1.35)], color=DK)
W(76.2, 326.7, 76.2, 372, 0.25, color=DK)
W(119.8, 326.7, 119.8, 372, 0.25, doors=[(Z(362.5), 1.3)], color=DK)
W(156.5, 326.7, 156.5, 360, 0.3, color=DK)
x, z = P(156.5, 366); t.doors.append({'x': round(x, 3), 'z': round(z, 3), 'w': 1.3, 'axis': 'z'})
# alt duvar v372
W(27, 372, 157, 372, 0.3, doors=[(X(138.5), 1.35)], color=DK)
W(88.5, 372, 88.5, 410, 0.3, color=DK)
W(130.4, 372, 130.4, 410, 0.3, color=DK)
W(156.5, 372, 156.5, 410, 0.3, color=DK)

# ---------- STAFF LOUNGE
t.table(X(81.5), Z(259), 35 * S, 16 * S, h=0.74)
for uc in (64, 99):
    t.cyl(X(uc), Z(259), 0.92, 0.05, 'wood', y0=0.74, name='table_top', collide='masa')
for uc in (67.5, 76.2, 85, 94.4): CH(uc, 271, PI)
for (tu, tv, cv1, cv2) in ((33.8, 267.5, 259, 276), (33.8, 301, 292.5, 309)):
    t.round_table(X(tu), Z(tv), r=0.5, h=0.74)
    CH(34.5, cv1, 0); CH(34.5, cv2, PI)
# RR.20 çalışma alkovu: iki masa, 4 iş koltuğu
for (du, dv, s1, s2, pod) in ((141.2, 267.3, 263, 272, 'lounge-a'), (141.2, 288, 282.5, 292, 'lounge-b')):
    t.desk(X(du), Z(dv), w=2.0, d=1.2, ry=PI / 2)
    for sv in (s1, s2):
        t.seat(X(149.5), Z(sv), -PI / 2, X(du), Z(dv), pod=pod)
for sv in (262.2, 272, 283.5, 293): CH(132.7, sv, PI / 2, 'fabric2')

# RR.18 çift hücreli masalar + puf
for (u0,u1) in ((62.5,75),(97.2,108.7)):
    for (v0,v1) in ((286,297),(297.5,308.5)):
        x0,z0=P(u0,v0); x1,z1=P(u1,v1)
        t.table((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,h=0.74,color='woodDark')
t.round_table(X(82),Z(293),r=0.6,h=0.45,color='fabric2'); t.round_table(X(94),Z(303.5),r=0.3,h=0.45,color='fabric2')
# ---------- THINK TANK
for cv in (335.5, 344.5, 353.5, 362):
    t.sofa(X(69), Z(cv), w=1.0, d=1.2, ry=-PI / 2, color='fabric')
CH(60.5, 340, PI / 2, 'fabric2'); CH(60, 357, PI / 2, 'fabric2')
t.sofa(X(34), Z(350.5), w=0.9, d=0.85, ry=PI / 2, color='fabric2')
t.round_table(X(34), Z(360), r=0.4, h=0.45)

# ---------- STORAGE
B(78.5, 367, 91, 371, 1.0, 'wood', 'dolap'); B(93, 367, 105.5, 371, 1.0, 'wood', 'dolap')
B(107, 368.5, 118, 371, 1.0, 'wood', 'dolap')
# ---------- UTILITY
B(121, 330.5, 130, 337, 1.8, 'white', 'raf'); B(121, 338.5, 130, 344, 1.8, 'white', 'raf')
B(147.5, 329, 155, 341, 1.8, 'white', 'raf'); B(147.5, 343, 155, 359, 1.0, 'black', 'cihaz')

# ---------- TOPLANTI ODASI (RR.6 sandalyeler)
mc = (58.5, 389)
t.round_table(X(mc[0]), Z(mc[1]), r=1.45, h=0.74)
for (cu, cv) in ((40.5, 386), (44.5, 399.5), (58, 407), (75.5, 388.5), (72, 398.5)):
    CH(cu, cv, toward(cu, cv, *mc))
# ---------- ÇALIŞMA ODASI
t.desk(X(115.3), Z(395.3), w=2.8, d=1.2)
CH(116, 386, 0); CH(115.3, 405, PI)
# ---------- DEPO 2
B(133, 392.5, 136.5, 404, 1.0, 'wood', 'dolap'); B(133, 404.5, 136.5, 410, 1.0, 'wood', 'dolap')

t.notes.append('RR.18 siyah çerçeveli 4 hücre (2 kutu x 2) masa olarak yorumlandı; ET.11/12 puf yaklaşık.')
for n in ['Bölüm adları (Çalışma Odası, Depo 2 alt sınırı, Toplantı Odası alt sınırı v440) tahmini; alt sınır karo dışında.',
          'Kuzey niş (v226-233): dolap + tezgâh yorumu belirsiz; çift kapı yayı modellenmedi.',
          'Lounge alkovu RR.20 4 hücre iş koltuğu olarak yorumlandı; gri bloklar masa, soldaki küçük kutular statik sandalye.',
          'Düşünce odası sağ 4 hücre = kanepe/kabin olarak yorumlandı; oval RT sandalyeler yaklaşık.',
          'Toplantı odası kapısı (u88,v~425 yay) karo dışı, modellenmedi. u=104 ve u=50 civarındaki kısa dikey çizgiler okunamadı.',
          'Depo kesikli çizgi (üst dolaplar) ve E-sembolleri modellenmedi. v205-246 u119-157 bölgesi etiketsiz, zemin çizilmedi.',
          'Çalışma Odası (RR.4 sandalyeli) iş koltuğu değil statik sandalye sayıldı.']:
    t.notes.append(n)
m = t.save()
print({k: len(v) for k, v in m.items() if isinstance(v, list)})
print([r['name'] for r in m['rooms']])
