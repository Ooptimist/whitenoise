"""Build the cutaway Alpine reading room in Blender. Add -- --photo for scanned surfaces."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from blender_scenery import *

# The first four collections receive per-face Cycles lighting, the fifth uses floor UVs.
FABRIC, PAINT, BULB, RUG, GOLD = range(20,25)
HOUR, MINUTE, SPARK = 25,26,31
CHAIR, PENDULUM, KETTLE, DIAL, CURTAIN, CINDER = range(37,43)
SNOW, SIDE, CEILING = 15,17,18
sides=(-1,1)
dark,wood,honey='422316','94512c','bf7843'
red,teal,linen,gold,iron='9f3428','296463','f4dfb6','e8b054','2c2726'
books=['74352b','b68b48','385454','90552a','59613e','513445','375574','c29a68','8e2e27']
wx,wz=-5.6,-8.61
fx,fz=5.96,-6.21
def line(ps,r,c,k=PAINT,n=6):
    for p,q in zip(ps,ps[1:]):rod(p,q,r,c,k,n=n)

def oval(p,rx,ry,rz,c,k=PAINT,n=12,m=7):
    # Latitude rings with single pole vertices.
    pts=[V(p)-ry*Y]+[V(p)+V((rx*cos(a*tau/n)*sin(b*pi/m),-ry*cos(b*pi/m),rz*sin(a*tau/n)*sin(b*pi/m)))
                     for b in range(1,m) for a in range(n)]+[V(p)+ry*Y]
    fs=[]
    for i in range(n):
        a,b=1+i,1+(i+1)%n
        fs.append((0,a,b))
        for j in range(m-2):
            fs.append((a,a+n,b+n,b))
            a+=n;b+=n
        fs.append((a,len(pts)-1,b))
    shape(pts,fs,c,k)

def disc(x,y,z,r,d,c,k=PAINT,n=28):
    rod((x,y,z),(x,y,z+d),r,c,k,n=n)

def candle(x,y,z,s=1):
    rod((x,y,z),(x,y+.071,z),s*.198,gold,GOLD,n=14)
    rod((x,y+.071,z),(x,y+s*.49,z),s*.133,linen,PAINT,n=14)
    oval((x,y+s*.59,z),.051*s,.112*s,.053*s,'ffe18a',BULB,8,5)

def pendant(x,z,y):
    rod((x,9.43,z),(x,y+.37,z),.024,iron,PAINT)
    for h,r,r1,d,c,k in ((.37,.118,.067,.17,iron,PAINT),(.18,.393,.113,.21,'a36730',GOLD),
                           (.12,.427,.419,.072,gold,GOLD),(-.233,.266,.237,.36,'ffcb6a',BULB),
                           (-.307,.261,.288,.074,iron,PAINT),(-.397,.077,.182,.091,gold,GOLD)):
        rod((x,y+h,z),(x,y+h+d,z),r,c,k,r1,14)
    for j in range(6):
        p=V((x+.261*sin(j*tau/6),y,z+.261*cos(j*tau/6)))
        rod(p-Y*.246,p+Y*.129,.024,iron,PAINT)

def shelf(x,y,z,w,h,count):
    for j in range(count):
        a=x+w*((j+.5)/count-.5)
        l=u(.61,1.)*h
        box((a,y+l*.5,z),(w/count*.94,l,.44),pick(books),PAINT)
        for t in (.153,.854):
            box((a,y+l*t,z+.226),(w/count*.86,.022,.015),gold,GOLD)

# Hewn wall, structural posts, mullions and brass curtain pole.
for j in range(21):
    y=.251+j*.512
    intervals=[(-12.36,12.36)] if j<3 or j>=14 else [(-12.36,-9.36),(-1.84,12.36)]
    for l,r in intervals:
        rod((l,y,wz),(r,y,wz),.351,rgb(wood,u(.86,1.16)),WOOD,n=12)
for x in (-11.92,-9.43,-1.79,3.203,9.107,11.92):
    box((x,5.28,-8.18),(.337,10.56,.44),dark)
    box((x,.39,-8.18),(.46,.78,.52),honey)
for y in (.28,8.76,9.63):
    box((0,y,-8.064),(24.2,.434,.493),dark)
    box((0,y+.243,-8.054),(24.2,.061,.546),honey)
for s in sides:
    x=wx+s*3.74
    box((x,4.36,-8.24),(.265,5.98,.798),dark)
    box((x-s*.166,4.36,-8.08),(.073,5.76,.611),honey)
    for y in (1.47,7.238):
        box((wx,y+(.05 if s>0 else -.08),-8.1),(8.14,.139,.89 if s>0 else 1.026),wood if s>0 else dark)
for dx in (-1.207,1.207):
    box((wx+dx,4.36,-8.29),(.117,5.71,.259),dark)
    box((wx+dx,4.36,-8.145),(.058,5.71,.053),honey)
box((wx,5.733,-8.353),(7.51,.119,.298),dark)
box((wx,1.6,-8.534),(7.55,.11,.538),'deeaff',SNOW)
# Finned cast iron heater.
for i in range(17):
    x=wx+(i-8)*.283
    box((x,.747,-7.906),(.166,1.037,.381),'544c40',PAINT)
    for h in (.265,1.216):oval((x,h,-7.906),.091,.127,.201,'756957',PAINT,8,4)
for y in (.29,1.18):rod((wx-2.62,y,-7.888),(wx+2.72,y,-7.888),.075,iron,PAINT)
for s in sides:rod((wx+s*2.54,0,-7.888),(wx+s*2.54,1.289,-7.888),.07,gold,GOLD)
rod((wx-4.43,7.61,-7.53),(wx+4.43,7.61,-7.53),.055,gold,GOLD)
for s in sides:
    oval((wx+s*4.47,7.61,-7.53),.147,.098,.098,gold,GOLD)
    pendant(wx+2.92*s,-6.571,5.94)
# A loose string of warm bulbs secured to the lintel.
def festoon(t):return V((wx+8.67*(t-.5),8.285-.956*sin(t*pi)+.104*cos(t*4*pi),-7.31))
line([festoon(j/42) for j in range(43)],.015,iron)
for i in range(21):
    p=festoon((i+.5)/21)
    rod(p,p-Y*.095,.037,iron,PAINT)
    oval(p-Y*.127,.064,.083,.064,'ffe6a4',BULB,7,4)
tag_tree(0,0,-16)
group('01 • Alpine light | 原木墙与雪景窗')

# True recessed arched hearth. Each stone keys into the next.
stones=['9d9081','857971','766860','a29280','71635d','a6998a','80776e']
def masonry(x,y,z,w,h,d):
    # Individually chamfered edges catch the firelight.
    v=[]
    for depth,bevel in ((-d*.5,.029),(d*.5-.061,0),(d*.5,.047)):
        a,b=w*.5-bevel,h*.5-bevel
        for i,j in ((-a,-b+.067),(-a+.076,-b),(a-.069,-b),(a,-b+.075),(a,b-.057),(a-.079,b),(-a+.067,b),(-a,b-.061)):
            v.append((x+i,y+j,z+depth))
    fs=[tuple(reversed(range(8))),tuple(range(16,24))]
    fs.extend((o+i,o+(i+1)%8,o+(i+1)%8+8,o+i+8) for o in (0,8) for i in range(8))
    shape(v,fs,pick(stones),STONE)

box((fx,2.153,-7.717),(5.306,4.263,.599),'2d2724',PAINT)
box((fx,1.469,-7.354),(3.43,2.74,.123),'140e0b',PAINT)
for k in range(5):
    for j in range(6):
        box((fx+(j-2.5)*.563,.583+k*.393,-7.278),(.549,.371,.064),pick(['3b2119','321914','281814']),PAINT)
for j in range(6):
    masonry(fx+(j-2.5)*1.02,.206,-6.29,1.01,.399,3.384)
for s in sides:
    box((fx+s*2.144,2.127,-6.921),(1.106,3.784,2.1),'594f47',PAINT)
    for j in range(8):
        masonry(fx+s*2.142,.637+j*.483,-6.645,1.135,.476,2.139)
    for j in range(5):
        masonry(fx+s*1.649,.576+j*.313,-5.932,.392,.305,.918)
for j in range(15):
    pts=[]
    for z in (-6.656,-5.459):
        for r,a in ((1.46,j+.02),(1.97,j+.02),(1.97,j+.98),(1.46,j+.98)):
            pts.append((fx+r*cos(pi*a/15),1.964+.767*r*sin(pi*a/15),z))
    shape(pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],pick(stones),STONE)
for j in range(2):
    for i in range(4):masonry(fx+(i-1.5)*.828,3.575+j*.39,-6.691,.814,.37,1.981)
for y,w,h,d,c in ((4.196,5.62,.29,2.36,dark),(4.399,5.976,.164,2.601,honey),(4.528,5.942,.105,2.59,wood)):
    box((fx,y,-6.686),(w,h,d),c)
for j in range(12):
    w=max(3.12,4.31-.186*j)
    count=3+j%2
    for i in range(count):
        masonry(fx+w*((i+.5)/count-.5),4.854+j*.577,-7.332,w/count-.024,.558,1.572)
# Hand-forged fire grate and split birch logs.
for i in range(11):
    x=fx+(i-5)*.214
    rod((x,.546,-6.84),(x,.546,-5.753),.038,iron,PAINT)
for s in sides:
    rod((fx+s*1.083,.387,-5.67),(fx+s*1.083,.99,-5.67),.067,iron,PAINT)
    oval((fx+s*1.083,.991,-5.67),.104,.109,.104,gold,GOLD)
for j in range(3):rod((fx-1.113,.496+j*.107,-5.739),(fx+1.113,.496+j*.107,-5.739),.037,iron,PAINT)
for j in range(7):
    p=V((fx+u(-1.,1.),.728+u(0,.181),-5.826))
    q=V((fx+u(-.642,.642),.748+u(.08,.552),-6.61))
    rod(p,q,.149,'542f1c',BARK,.125,10)
    d=(p-q).normalized()
    rod(p,p+d*.023,.127,'ac7043',PAINT)
# Vintage radio with grille, trim, dial and knobs.
box((7.05,5.029,-5.983),(1.389,.87,.622),dark)
box((7.05,5.029,-5.658),(1.246,.736,.073),'b77537',PAINT)
for i in range(11):box((6.495+i*.064,5.032,-5.61),(.037,.598,.026),iron,PAINT)
for x in (7.335,7.624):disc(x,4.883,-5.604,.105,.061,iron)
for j,x in enumerate((3.846,4.195,8.127)):candle(x,4.59,-5.737,[1.08,.65,.91][j])
tag_tree(0,0,-16)
group('02 • Hearth | 拱券壁炉、烟囱与收音机')

# Clock in a walnut case. Hands and pendulum use separate pivot points.
# A square snow-peak print on the log wall, between curtain and clock.
px,py=-.444,6.122
for w,z,d,c,k in ((1.434,-8.198,.166,dark,WOOD),(1.318,-8.095,.047,gold,GOLD),
                  (1.249,-8.056,.038,linen,PAINT),(1.116,-8.028,.026,'7397ac',PAINT)):
    box((px,py,z),(w,w,d),c,k)
disc(px+.257,py+.339,-8.01,.117,.019,'ffcb73')
for i,c in enumerate(('dfedf1','638092','28474a')):
    for j,peak in enumerate((.148,.296,.193)):
        x=px-.555+j*.37
        z=-7.984+i*.012
        shape([(x,py-.552,z),(x,py-.06-i*.13,z),(x+.18,py+peak-.181*i,z),
               (x+.37,py-.06-i*.13,z),(x+.37,py-.552,z)],[(4,3,2,1,0)],c,PAINT)
box((px,py-.406,-7.947),(1.111,.133,.012),'74979b',PAINT)

cx=1.303
box((cx,5.198,-7.792),(1.534,4.226,.514),dark)
box((cx,5.123,-7.519),(1.262,3.85,.09),'261c18',PAINT)
for s in sides:
    x=cx+s*.73
    rod((x,3.12,-7.44),(x,7.34,-7.44),.089,honey)
    for y in (3.37,5.298,6.958):rod((x,y,-7.44),(x,y+.108,-7.44),.108,gold,GOLD)
for y,w,c in ((3.106,1.832,honey),(2.963,1.59,dark),(7.346,1.923,honey),(7.48,1.667,dark)):
    box((cx,y,-7.67),(w,.139,.857),c)
for z,r,c,k in ((-7.494,.908,dark,WOOD),(-7.377,.813,gold,GOLD),(-7.304,.741,linen,PAINT)):
    disc(cx,6.175,z,r,.13,c,k,40)
for i in range(60):
    a=i*tau/60
    d=V((sin(a),cos(a),0))
    box(V((cx,6.175,-7.164))+d*.641,(.044 if i%5==0 else .021,.165 if i%5==0 else .055,.033),iron,PAINT,(cos(a),-sin(a),0),d)
disc(cx,6.175,-7.1,.084,.102,gold,GOLD)
# Wall-hung acoustic guitar with shaped waist, rosewood fingerboard and tuning pins.
gx=2.528
for z,c in ((-7.926,dark),(-7.78,honey)):
    outline=[(.03,2.01),(.35,2.079),(.579,2.351),(.602,2.661),(.452,2.932),(.383,3.097),
             (.451,3.294),(.46,3.517),(.306,3.734),(.038,3.784)]
    pts=[(gx+s*x,y,z) for s in sides for x,y in (outline if s==1 else outline[::-1])]
    shape(pts,[tuple(range(20))],c,PAINT)
    line(pts+[pts[0]],.047,trim)
box((gx,4.424,-7.734),(.187,1.961,.154),dark)
box((gx,5.597,-7.721),(.266,.488,.184),wood)
disc(gx,3.164,-7.743,.237,.051,linen)
disc(gx,3.164,-7.677,.189,.024,iron)
box((gx,2.646,-7.694),(.569,.111,.099),dark)
for j in range(13):
    box((gx,3.66+j*.126,-7.64),(.197,.013,.02),gold,GOLD)
for j in range(6):
    x=gx+(j-2.5)*.028
    rod((x,2.64,-7.603),(x,5.788,-7.603),.005,linen,PAINT,n=4)
    oval((gx+(.177 if j%2 else -.177),5.451+(j//2)*.149,-7.718),.056,.049,.028,gold,GOLD,6,4)
# One short ledge below the guitar. shelf() places books around a center.
box((2.192,1.161,-7.876),(1.858,.135,.82),honey)
for x in (1.514,2.854):
    beam((x,.673,-8.254),(x,1.102,-7.541),.124,.124,dark,X)
shelf(1.923,1.229,-7.843,1.117,.717,6)
for i,c in enumerate((teal,linen,red)):
    box((2.78,1.282+i*.107,-7.866),(.427,.106,.493),c,PAINT)

# Stand clear of the left wall posts and curtain even at its fullest fold.
def bookcase(bx,bz):
    start=len(vertices)
    box((bx,3.037,bz-.517),(2.017,6.061,.132),dark)
    for s in sides:box((bx+s*.95,3.056,bz),(.117,6.112,1.16),wood)
    for j in range(7):
        y=.206+j*.981
        box((bx,y,bz),(1.782,.137,1.112),dark)
        box((bx,y,bz+.592),(2.017,.084,.071),honey)
        if j<6:
            shelf(bx,y+.069,bz+.243,1.727,.872,8+j%3)
    box((bx,6.221,bz),(2.163,.142,1.262),honey)
    for s in sides:oval((bx+.491*s,6.637,bz),.288,.363,.282,teal if s<0 else red)
    assert all(x>-11.46 and -z>-7.06 for x,z,_ in vertices[start:])

bookcase(-10.31,-6.364)
tag_tree(0,0,-16)
group('03 • Library | 书柜、吉他与机械挂钟')

def mug(x,y,z):
    rod((x,y,z),(x,y+.312,z),.143,linen,PAINT,.174,18)
    rod((x,y+.311,z),(x,y+.321,z),.145,'392215',PAINT,n=18)
    line([(x+.144+.108*sin(j*pi/12),y+.168+.107*cos(j*pi/12),z) for j in range(13)],.024,linen)

def legs(x,z,dx,dz,h):
    for i in sides:
        for j in sides:
            a=V((x+i*dx,0,z+j*dz))
            rod(a,a+Y*h,.085,dark,WOOD,.102,9)
            rod(a+Y*(h*.156),a+Y*(h*.223),.105,honey)
# Lamp table and an open book, separated pages curved up from the gutter.
legs(1.62,2.013,.493,.425,1.21)
rod((1.62,1.172,2.013),(1.62,1.319,2.013),.913,wood,n=32)
mug(1.074,1.324,2.137)
for i in sides:
    for j in range(4):
        pts=[]
        for k in range(8):
            t=k/7
            for z in (-.294,.294):
                pts.append((1.774+i*.416*t,1.335+j*.017+.094*sin(t*2.545),2.304+z))
        shape(pts,[(a,a+1,a+3,a+2) for a in range(0,14,2)],linen if j else red,PAINT)
    for j in range(8):
        z=2.104+j*.059
        line([(1.774+i*.416*t,1.392+.094*sin(t*2.545),z) for t in (.19,.4,.61,.857)],.006,'936549',PAINT,4)
for y,y2,r,r2,c,k in ((1.317,1.408,.216,.132,gold,GOLD),(1.408,2.133,.044,.042,iron,PAINT),
                        (1.959,2.392,.343,.224,'ffcb78',BULB),(2.385,2.416,.238,.238,gold,GOLD)):
    rod((1.954,y,1.543),(1.954,y2,1.543),r,c,k,r2,20)
legs(.36,3.47,.459,.38,.681)
box((.36,.643,3.47),(1.221,.136,.96),wood)
oval((.36,.782,3.47),.745,.209,.613,teal,FABRIC,20)
# Grinder, cup, lamps, boots and firewood.
legs(-9.54,1.425,.81,.602,1.586)
box((-9.54,1.568,1.425),(2.042,.164,1.481),wood)
box((-9.994,1.923,1.463),(.677,.571,.638),dark)
box((-9.994,1.883,1.81),(.55,.309,.069),wood)
disc(-9.994,1.883,1.856,.063,.073,gold)
rod((-9.994,2.239,1.463),(-9.994,2.662,1.463),.152,gold,GOLD,.376,20)
line([(-9.994,2.517,1.463),(-9.994,2.831,1.463),(-10.494,2.831,1.463)],.03,iron)
oval((-10.494,2.9,1.463),.059,.117,.071,wood)
mug(-8.941,1.651,1.798)
candle(-9.19,1.651,1.162,1.397)
for s in sides:
    x=-8.1+s*.296
    oval((x,.256,-.993),.27,.235,.581,wood)
    rod((x,.213,-1.24),(x,.944,-1.24),.212,wood,WOOD,.272,14)
    rod((x,.84,-1.24),(x,1.01,-1.24),.292,linen,FABRIC,n=14)
    rod((x,1.01,-1.24),(x,1.018,-1.24),.194,dark,n=14)
for j in range(3):
    for i in range(5-j):
        x=8.482+i*.399+j*.196
        y=.243+j*.353
        z=-.933+u(-.137,.137)
        rod((x,y,z-1.079),(x,y,z+.3),.201,dark,BARK,n=10)
        for m,r in enumerate((.166,.119,.08)):
            disc(x,y,z+.306+.011*m,r,.012,trim if m%2==0 else honey,PAINT,10)
for s in sides:
    box((9.276+s*1.083,.721,-1.439),(.099,1.44,1.322),dark)
    box((9.276+s*1.083,1.442,-1.439),(.108,.066,1.331),gold,GOLD)
group('04 • Rituals | 手磨咖啡、读书灯与柴架')

# Broad planks. The lightmap receiver is 6.8 cm above the bare floor.
box((0,-.393,.99),(24.8,.619,19.872),dark)
for i in range(35):
    z=-8.536+i*.563
    x=-12.28
    while x<12.28:
        end=min(12.28,x+u(3.41,6.79))
        box(((x+end)/2,-.071,z),(max(.01,end-x-.009),.141,.554),rgb('a8673c',u(.82,1.117)))
        x=end
# Wool kilim. The diamond motifs are geometry so they remain sharp up close.
rx,rz=-.11,2.514
for j,(inset,c) in enumerate(((0,red),(.094,linen),(.173,teal),(.399,linen),(.451,'862821'))):
    box((rx,.014+j*.009,rz),(8.442-inset*2,.025,7.92-inset*2),c,RUG)
def diamond(x,z,r,y,col):
    shape([(x-r,y,z),(x,y,z+r),(x+r,y,z),(x,y,z-r)],[(0,1,2,3)],col,RUG)
for i in range(-4,5):
    for j in range(-4,5):
        x,z=rx+i*.797,rz+j*.75
        diamond(x,z,.342,.066,linen if (i+j)%2 else 'c47739')
        diamond(x,z,.273,.071,teal if (i+j)%2 else '652121')
        diamond(x,z,.127,.076,'dda452')
for s in sides:
    for j in range(112):
        z=rz+(j-55.5)*.069
        rod((rx+s*4.21,.027,z),(rx+s*u(4.32,4.445),.012,z+.027),.021,linen,RUG,n=4)
group('05 • Kilim | 宽板地面与编织地毯')

# Side shells use the existing whole-object culling pivots.
for s in sides:
    start=len(vertices)
    for j in range(20):
        rod((s*12.066,.25+j*.52,-8.63),(s*12.066,.25+j*.52,10.73),.362,rgb(wood,u(.85,1.14)),WOOD,n=12)
    for z in (-7.825,-2.25,3.24,9.91):
        box((11.683*s,5.036,z),(.432,10.071,.469),dark)
        for side in sides:
            if z+side*2>10.5 or z+side*2<-8:continue
            beam((s*11.653,7.16,z),(s*11.653,9.566,z+side*2),.335,.34,honey,X)
    for y in (.268,8.999,9.571):
        box((11.66*s,y,1.012),(.36,.476,19.39),dark)
    for z in (-4.48,.38,6.583):
        pendant(s*10.992,z,5.31)
        rod((s*11.776,6.084,z),(s*10.992,6.084,z),.057,gold,GOLD)
    tag_tree(start,s*15.5,0)
# Shallow vaulted ceiling only visible below the rafters.
# The opposite wall only comes into view on a reverse orbit.
start=len(vertices)
for j in range(21):
    for l,r in ([(-12.22,12.22)] if j<5 or j>=14 else [(-12.22,-8.96),(-3.11,3.11),(8.96,12.22)]):
        rod((l,j*.512+.251,10.673),(r,j*.512+.251,10.673),.352,rgb(wood,.96+.086*cos(j*2.3)),WOOD,n=12)
for s in sides:
    for x in (s*9.,s*3.07,s*11.8):
        box((x,5.144,10.231),(.348,10.302,.552),dark)
    for y in (2.565,7.21):
        box((s*6.,y,10.417),(6.43,.228,1.127),honey)
    box((s*6.,4.87,10.527),(.18,4.621,.283),dark)
    box((s*6.,5.472,10.527),(6.1,.149,.283),dark)
    pendant(s*2.513,9.44,5.84)
    for i in range(6):
        x=s*(i+.5)*.488
        box((x,2.82,10.22),(.474,5.64,.14),wood)
    box((s*1.464,4.38,10.11),(2.314,1.309,.134),dark)
    box((s*1.464,4.38,10.024),(2.092,1.147,.061),teal,PAINT)
    disc(s*.427,2.46,9.893,.101,.269,gold,GOLD)
for y in (.232,8.887,9.477):
    box((0,y,10.06),(24.1,.396,.448),dark)
tag_tree(start,0,16)
for j in range(26):
    box((0,10.222,-8.35+j*.749),(24.708,.221,.74),rgb('64351f',u(.79,1.14)),CEILING)
for z in (-8.069,-2.25,3.23,9.9):
    box((0,9.72,z),(24.334,.867,.611),dark,CEILING)
    box((0,9.296,z),(24.402,.089,.673),honey,CEILING)
group('06 • Rafters | 侧墙、承梁与檐灯')

# Valley. The penguin's snowy ledge sits just beyond the window frame.
def snowline(x,z):
    return 1.29+.19*sin(x*.48+z*.63)+.29*cos(x*.35-z*.51)-min(1.5,.27*max(0,-z-11))
nx,nz=115,58
pts=[(x,snowline(x,z),z) for z in np.linspace(-51,-8.91,nz) for x in np.linspace(-38,38,nx)]
shape(pts,[(i,i+nx,i+nx+1,i+1) for i in range(nx*(nz-1)) if i%nx<nx-1],'e1eafb',SNOW)
rock((-6.33,1.368,-10.81),5.31,1.014,2.397,'eaf6ff',SNOW,n=33)
for j,(px,pz,h,w) in enumerate([(-31,-44,15,17),(-22,-39,12,12),(-15,-43,16.83,13),
    (-9.83,-38,13.2,9),(-3.55,-40,14.51,13),(7,-48,16,15),(19,-38,16,18),(33,-46,19,15)]):
    h=h*.396
    n=55
    pts=[]
    for i in range(18):
        t=i/17
        for k in range(n):
            a=tau*k/n
            r=w*(1.-t)**1.18*(.9+.098*sin(7*a)+.08*sin(a*14+.16*i)+u(-.051,.051))
            pts.append((px+r*cos(a)+sin(j)*t*w*.17,h*t+u(-.18,.18),pz+r*sin(a)))
    shape(pts,[(i*n+k,(i+1)*n+k,(i+1)*n+(k+1)%n,i*n+(k+1)%n) for i in range(17) for k in range(n)],'b4cce3',SIDE)
tag_tree(0,0,-16)
group('07 • Glacier | 山脊、积雪和窗台')

for i in range(55):
    x,z=u(-27,19),u(-31.1,-19.7)
    h=u(1.28,2.879) if -16.<x<-3. else u(3.41,7.23)
    fir(x,z,h,False,snowline(x,z))
for i,x in enumerate((-19.8,-17.32,-15.1,-13.049,-10.717,-8.209,-6.49,-4.075,-2.03,.893,3.67,7.9,12.3)):
    z=u(-18.91,-14.226)
    fir(x,z,u(1.976,3.173) if -12.<x<-3. else u(6.33,9.56),True,snowline(x,z))
for x,z,h in ((-10.91,-11.25,7.04),(-2.691,-12.131,5.96),(-9.32,-13.1,4.109)):
    fir(x,z,h,True,snowline(x,z))
# A second snowfield beyond the entry, hidden together with the near wall.
start=len(vertices)
pts=[(x,.17+.21*cos(z*.88+x*.53),z) for z in np.linspace(10.96,41,25) for x in np.linspace(-34,34,42)]
shape(pts,[(i,i+42,i+43,i+1) for i in range(42*24) if i%42<41],'e9f3ff',SNOW)
tag_tree(start,0,16)
for i in range(40):
    x,z=u(-21,21),u(13.44,25)
    fir(x,z,u(4.051,9.337),False,.017)
group('08 • Snow firs | 寒杉林')

# Curved runners and steam-bent rails, rocking as one rigid assembly.
origin=V((-1.617,0,2.494))
across=V((.699,0,-.715))
ahead=across.cross(Y)
def at(x,y,z):return origin+across*x+Y*y+ahead*z
def rail(ps,r,c):line([at(*p) for p in ps],r,c,CHAIR,8)
def pad(p,size,c,tilt=0):
    box(at(*p),size,c,CHAIR,across,Y*cos(tilt)-ahead*sin(tilt))
for s in sides:
    rail([(s*.812,.168+.163*(i/8)**2,i*.172) for i in range(-9,10)],.089,honey)
    for z in (-.55,.618):
        rail([(s*.812,.199,z),(s*.812,1.516,z*.843)],.077,wood)
        oval(at(s*.812,1.517,z*.843),.096,.097,.097,honey,CHAIR)
    rail([(s*.812,.809,-.669),(s*.812,2.916,-1.233)],.099,wood)
    rail([(s*.812,1.543,-.899),(s*.812,1.498,.813)],.117,honey)
    rail([(s*.812,1.484,.784),(s*.812,1.201,.714),(s*.812,1.128,.527)],.059,wood)
for z in (-.527,.527):
    rail([(-.814,.478,z),(.814,.478,z)],.067,honey)
for j in range(9):
    x=(j-4)*.18
    rail([(x,.902,-.712),(x,2.847,-1.207)],.059,wood)
pad((0,2.832,-1.199),(1.832,.255,.193),honey,.233)
pad((0,.806,0),(1.758,.166,1.674),wood)
pad((0,.981,.043),(1.55,.217,1.54),teal)
pad((0,1.942,-.794),(1.424,1.823,.311),teal,.246)
for j in (-1,0,1):
    for i in (-1,0,1):
        oval(at(i*.395,1.928+j*.52,-.61-j*.132),.041,.041,.041,gold,CHAIR,6,4)
# A striped throw follows the curved arm and falls on the outside.
for j in range(17):
    z=-.462+j*.048
    rail([(-.59,1.461,z),(-.74,1.667,z),(-.91,1.646,z),(-.98,.662+.062*sin(8*z),z)],.038,red if j%5 else linen)
    rail([(-.98,.674+.062*sin(8*z),z),(-.988,.545+u(-.06,.06),z)],.012,linen)
rear_details=len(vertices)
for length,z,k,c in ((.409,-7.099,HOUR,iron),(.59,-7.049,MINUTE,red)):
    box((cx,6.175+length*.43,z),(.053,length,.038),c,k)
rod((cx,5.183,-7.384),(cx,3.819,-7.384),.041,gold,PENDULUM)
disc(cx,3.842,-7.384,.284,.102,gold,PENDULUM)
disc(cx,3.842,-7.266,.212,.027,'bc7435',PENDULUM)
box((7.476,5.204,-5.61),(.488,.216,.059),'ffbc48',DIAL)
for i in range(6):box((7.299+i*.07,5.214,-5.571),(.011,.111,.018),iron,PAINT)
# Gathered wool curtains with tied waists.
for s in sides:
    def fabric(i,j):
        t=i/31
        v=j/26
        pinch=exp(-((v-.68)/.193)**2)
        width=1.43-.739*pinch+.136*v
        x=wx+s*(3.605+.314*pinch+(t-.5)*width)
        return (x,7.548-v*6.483+.098*cos(9*pi*t)*v,-7.39+.114*sin(11*pi*t+.754*v)+.151*pinch)
    pts=[fabric(i,j) for i in range(32) for j in range(27)]
    shape(pts,[(i,i+1,i+28,i+27) for i in range(31*27) if i%27!=26],red,CURTAIN)
    for j in (1,17,18,24,25):
        line([V(fabric(i,j))+Z*.025 for i in range(32)],.026,trim,CURTAIN)
    for i in range(8):
        p=V(fabric(4*i,0))
        rod(p,p+Y*.166,.05,gold,CURTAIN)
# Cast iron kettle and spout.
kx,kz=4.667,-5.152
for y,h,r,r1,c in ((.402,.117,.345,.394,iron),(.519,.422,.394,.357,'475251'),
                   (.941,.098,.421,.216,iron),(1.039,.092,.084,.067,gold)):
    rod((kx,y,kz),(kx,y+h,kz),r,c,KETTLE,r1,n=19)
line([(kx+.336*cos(pi*j/16),.954+.539*sin(pi*j/16),kz) for j in range(17)],.038,iron,KETTLE)
rod((kx-.251,.623,kz),(kx-.667,1.087,kz),.119,'374042',KETTLE,.074)
for j in range(18):
    oval((fx+u(-.88,.88),.703+u(0,.148),fz+u(-.27,.312)),.116,.05,.119,'ff5316',CINDER,6,4)
for i in range(14 if PHOTO else 49):
    p=V((fx+u(-.611,.611),.731,fz+u(-.187,.231)))
    h=u(.87,2.026)*(1.-.47*abs(p.x-fx))
    if PHOTO:
        a=i*.96
        card(p,V((cos(a),0,sin(a)))*u(.397,.616),Y*h,FLAME,(0,0,1,1),'ff9b21')
    else:
        rod(p,p+Y*h+X*u(-.19,.19),u(.119,.221),pick(['ff9912','ff7014','ffd971']),FIRE,.01,6)
for j in range(24):
    p=V((fx+u(-.578,.578),u(.767,3.054),fz+u(-.251,.281)))
    rod(p,p+Y*.048,.012,'ffac38',SPARK,.004,n=4)
tag_tree(rear_details,0,-16)
group('09 • Living room | 摇椅、钟摆、帘布、水壶与火光')

export('cabin-photo' if PHOTO else 'cabin','cabin','雪山木屋-'+('写实' if PHOTO else '美术')+'.blend')
