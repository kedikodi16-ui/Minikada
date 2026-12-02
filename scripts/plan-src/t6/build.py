import sys; sys.path.insert(0, '/tmp/claude-0/-home-user-minikada/2113838d-9e4a-5505-adb8-162777bc54db/scratchpad/tiles')
from planlib import *
t = Tile('t6')
PI2 = PI / 2
def d_(u, v): return X(u), Z(v)
def W(u0, v0, u1, v1, th_m, color='wall', doors_uv=(), glass=False):
    x0, z0 = d_(u0, v0); x1, z1 = d_(u1, v1)
    horiz = v0 == v1
    doors = [((X(a) if horiz else Z(a)), w) for a, w in doors_uv]
    t.wall(x0, z0, x1, z1, t=th_m, color=color, doors=doors, glass=glass)
def UB(u0, v0, u1, v1, h, color, y0=0, name='box', collide=None):
    t.box(X(u0), Z(v0), X(u1), Z(v1), h, color, y0=y0, name=name, collide=collide)
GREY = '#8f939c'

# ---- zeminler / odalar
t.room('OPEN OFFICE', 'Açık Ofis', X(200), Z(410), X(346), Z(537), '#c9c4b8')
t.room('SHARED OFFICE', 'Ortak Ofis', X(200), Z(537), X(346), Z(558), '#cfcabf')
t.room('SMALL OFFICE', 'Küçük Ofis', X(228), Z(558), X(268), Z(605), '#d8d0c0')
t.room('STAIR #1', 'Merdiven 1', X(272), Z(561), X(351.6), Z(604), '#b8bcc4')

# ---- duvarlar
W(347.5, 410, 347.5, 547, 0.5, 'wallDark')              # doğu dış duvar
W(348, 547, 348, 558, 0.3, GREY)
W(268, 558.5, 357, 558.5, 0.5, GREY, doors_uv=[(279, 1.6)])   # merdiven üst (kapı)
W(354.3, 556, 354.3, 609, 0.55, GREY)
W(268, 606.5, 357, 606.5, 0.5, GREY)
W(270, 556, 270, 609, 0.45, GREY)
W(190, 558, 268, 558, 0.12, 'wall', doors_uv=[(218.5, 1.5), (235, 1.6)])   # ince bölme + 2 kapı
W(226.5, 557, 226.5, 625, 0.35, 'wallDark')
W(190, 605, 268, 605, 0.25, 'wallDark')
W(304, 608, 304, 625, 0.25, 'wallDark')
W(306, 610, 345, 610, 0.2, 'wallDark')
W(273.5, 611, 273.5, 625, 0.12, 'wall')
UB(264.4, 607, 273, 611, 2.7, 'black', name='column', collide='kolon')

# ---- açık ofis kabinleri (iki 4'lü pod)
def pod(uL, uR, tag):
    cx_l, cx_r = (uL + uL + 12.1) / 2, (uL + 12.1 + uR) / 2
    wm, dm = 1.4, 2.4
    for (cu, ) in ((cx_l,), (cx_r,)):
        for vc in (434.9, 456.4):
            x, z = d_(cu, vc); t.desk(x, z, wm, dm, 0)
        for vc in (421.4, 469.4):
            x, z = d_(cu, vc); t.desk(x, z, wm, 0.7, 0)
    return cx_l, cx_r
for tag, uL, uR, cl, cr in (('pod1', 237.4, 261.6, 234.4, 264.0), ('pod2', 290.4, 314.6, 287.6, 317.0)):
    cl_, cr_ = pod(uL, uR, tag)
    for v in (434.0, 455.6):
        x, z = d_(cl, v); dx, dz = d_(cl_, 434.9 if v < 445 else 456.4)
        t.seat(x, z, PI2, dx, dz, pod=tag)
        x, z = d_(cr, v); dx, dz = d_(cr_, 434.9 if v < 445 else 456.4)
        t.seat(x, z, -PI2, dx, dz, pod=tag)

# yan dolap / depolar (sol, u197-210)
UB(197.4, 429, 210, 441.4, 1.8, 'wood', name='cab', collide='dolap')
UB(197.4, 447, 210, 472, 1.8, 'wood', name='cab', collide='dolap')
UB(197.4, 441.4, 202.4, 447, 1.0, 'metal', name='panel', collide='pano')
UB(338.4, 441, 345.2, 448, 1.2, 'metal', name='panel', collide='pano')

# ---- alt sıra masalar
def row(name, u0, u1, ucenters, wcell, cap=None):
    wm = wcell
    for (a, b) in ((u0, u1),):
        pass
    cells = [(u0 + (u1 - u0) * i / len(ucenters), u0 + (u1 - u0) * (i + 1) / len(ucenters)) for i in range(len(ucenters))]
    for a, b in cells:
        cu = (a + b) / 2
        for vc in (509.2, 519.4):
            x, z = d_(cu, vc); t.desk(x, z, (b - a) * S, 1.17, 0)
row('A', 196, 239, [0, 1], 0)
row('B', 254.4, 279, [0], 0)
row('C', 304, 345, [0, 1], 0)
x, z = d_(300.7, 514.2); t.desk(x, z, 0.75, 2.8, 0)
for pod_, uc, a, b in (('rowA', [207.4, 229.0], 196, 239), ('rowB', [265.6], 254.4, 279), ('rowC', [313.6, 335.0], 304, 345)):
    n = len(uc); step = (b - a) / n
    for i, u in enumerate(uc):
        cu = a + step * (i + .5)
        x, z = d_(u, 499.8); dx, dz = d_(cu, 509.2); t.seat(x, z, 0, dx, dz, pod=pod_ + str(i))
        x, z = d_(u, 529.3); dx, dz = d_(cu, 519.4); t.seat(x, z, PI, dx, dz, pod=pod_ + str(i))

# ---- küçük ofis
x, z = d_(254.7, 580.6); t.desk(x, z, 2.83, 1.15, 0)
x, z = d_(257, 570); dx, dz = d_(254.7, 580.6); t.seat(x, z, 0, dx, dz, pod='kucukofis')
x, z = d_(254.4, 590); t.seat(x, z, PI, dx, dz, pod='kucukofis')

t.notes += ['Ortak Ofis/Küçük Ofis etiketleri okunaksız: küçük oda adı uydurma (etiketsiz).',
            'Küçük ofisteki iki sandalye (biri masa karşısında) iş koltuğu sayıldı.',
            'Küçük ofis kapıları (u~218 ve u~235) çizimdeki yay/boşluktan tahmin edildi.',
            'v>605 altındaki duvar/kolon parçaları (Staging, düşük karo kenarı) belirsiz.',
            'Merdiven içi basamak çizilmedi (plan boş gösteriyor).']
m = t.save()
print(len(m['rects']), len(m['seats']), len(m['doors']), len(m['rooms']))
