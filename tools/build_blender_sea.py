"""Blender authoring for the lighthouse cove. Pass -- --photo for textured meshes."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from blender_scenery import *

# 32..35 are moving or switchable surfaces handled by the coast shader.
PAINT, PLASTER, LAMP, SAND = 20,21,22,23
OCEAN, EMBER, LENS, BOAT, BUOY, BALL, CRAB = range(30,37)
FROND = 18  # static in the wallpaper cache
red, white, iron, blue, brass, rope = 'c73728','fff1d4','203040','14788a','e8a84f','dabb8c'
sides=(-1,1)
tx,tz=7.42,6*12.2/68-1.4
fx,fz=-.7,30*12.2/68-1.4

def line(points,r,c,kind=PAINT,n=6):
    for p,q in zip(points,points[1:]):
        rod(p,q,r,c,kind,n=n)

def hoop(p,r,w,c,vertical=True):
    for i in range(32):
        def node(a):
            return V(p)+X*(r*cos(a))+(Y if vertical else Z)*(r*sin(a))
        a=tau*i/32
        rod(node(a),node(a+tau/32),w,white if i%8<2 else c,PAINT,n=9)

def drum(y,h,r,c,end=None,kind=PAINT):
    rod((tx,y,tz),(tx,y+h,tz),r,c,kind,end,n=48 if PHOTO else 32)

def polar(a,r,y):
    return V((tx+r*sin(a),y,tz+r*cos(a)))

# Stone pier and tapering limewashed courses with narrow weathered trim.
drum(-.42,.97,1.79,'64594f',1.69,STONE)
drum(.55,.15,1.74,'958676',1.7,STONE)
drum(.7,.18,1.334,'473934',1.21)
for j in range(6):
    r=1.19-j*.082
    y=.88+j*.912
    col=red if j%2 else white
    drum(y,.912,r,col,r-.082,PLASTER)
    drum(y,.037,r+.017,rgb(col,.89),r+.015)
for j in range(5):
    box((tx,.07*(5-j),tz+1.73+j*.28),(1.32,.14*(5-j),.33),stone[j],STONE)
    box((tx,.14*(5-j),tz+1.73+j*.28),(1.38,.058,.36),'b1a690',STONE)
for i in sides:
    for j in (0,4):
        p=V((tx+i*.63,.14*(5-j),tz+1.73+j*.28))
        rod(p,p+Y*.62,.035,iron,PAINT)
    rod((tx+i*.63,1.34,tz+1.73),(tx+i*.63,.78,tz+2.85),.042,iron,PAINT)
# Arched entrance, fanlight and ironwork.
for w,z,c in ((.467,1.18,white),(.399,1.217,iron),(.352,1.248,blue)):
    box((tx,1.276,tz+z),(2*w,1.152,.08),c,PAINT)
    rod((tx,1.85,tz+z-.04),(tx,1.85,tz+z+.04),w,c,PAINT,n=24)
for i in range(-3,4):
    box((tx+i*.096,1.27,tz+1.298),(.012,1.09,.02),iron,PAINT)
rod((tx,1.859,tz+1.29),(tx,1.859,tz+1.319),.223,brass,LAMP,n=16)
for i in sides:
    box((tx,1.33+i*.352,tz+1.315),(.684,.064,.042),blue,PAINT)
rock((tx+.215,1.277,tz+1.361),.045,.086,.055,brass,PAINT)
for i in range(5):
    a=[0,-1.43,.26,2.62,4.1][i]
    h=[3.22,4.18,5.21,3.,2.31][i]
    d=polar(a,1.222-.09*(h-.88),h)
    v=V((cos(a),0,-sin(a)))
    normal=v.cross(Y)
    for k,w,c,kind in ((0,1.,iron,PAINT),(.065,.76,'ffc375',LAMP)):
        box(d+normal*k,(.397*w,.718*w,.102),c,kind,v,Y)
    for sw,sh in ((.037,.581),(.356,.043)):
        box(d+normal*.131,(sw,sh,.026),iron,PAINT,v,Y)
    box(d-Y*.375,(.527,.083,.265),white,PAINT,v,Y)
hoop((tx+.873,1.44,tz+.912),.293,.081,red)
group('01 • Beacon | 灯塔石基与塔身')

# Brackets, gallery and a ribbed Fresnel lens centred on the runtime searchlight.
for y,h,r,end,c in ((6.352,.16,.777,1.171,white),(6.512,.087,1.217,1.217,iron),
                    (6.599,.092,1.194,1.193,red),(6.691,.176,.739,.717,iron),
                    (7.692,.09,.754,.76,iron),(7.782,.099,.854,.854,red),
                    (7.881,.458,.813,.113,'a42e22'),(8.339,.16,.122,.07,iron),
                    (8.499,.23,.022,.018,brass)):
    drum(y,h,r,c,end)
for i in range(24):
    a=i*tau/24
    rod(polar(a,1.134,6.676),polar(a,1.134,7.23),.023,iron,PAINT)
    for y in (6.921,7.226):
        rod(polar(a,1.134,y),polar(a+tau/24,1.134,y),.026,iron,PAINT)
    if i%2==0:
        rod(polar(a,.696,6.14),polar(a,1.104,6.517),.056,iron,PAINT)
        rod(polar(a,.647,6.865),polar(a,.647,7.72),.037,iron,PAINT)
        rod(polar(a,.806,7.889),polar(a,.112,8.348),.019,'642723',PAINT)
for j in range(12):
    drum(6.868+j*.068,.068,.48+.067*sin(pi*j/12),'ffcd69',.47,LENS)
rod((tx-.439,8.68,tz),(tx+.484,8.68,tz),.021,iron,PAINT)
shape([(tx-.496,8.68,tz),(tx-.241,8.797,tz),(tx-.241,8.56,tz)],[(0,1,2)],brass,PAINT)
group('02 • Gallery | 环廊、灯室和风向标')

# Keeper's house on the rocky headland.
hx,hz=10.36,-2.61
box((hx,.092,hz),(4.46,.717,3.58),'756659',STONE)
box((hx,1.427,hz),(4.21,2.04,3.08),'f6deaf',PLASTER)
for j in range(14):
    box((hx,.51+.14*j,hz+1.548),(4.217,.023,.035),'d5b992',PAINT)
for side in sides:
    shape([(hx+side*2.1,2.43,hz+z) for z in (-1.54,1.54)]+[(hx+side*2.1,3.56,hz)],[(0,1,2)],white,PLASTER)
    for j in range(11):
        z=j*.169
        box((hx,3.564-z*.714,hz+side*z),(4.71,.118,.247),rgb('a83c27',u(.86,1.13)),PAINT,X,(0,.814,.581*side))
    for j in range(28):
        x=hx-2.29+j*.169
        rod((x,3.632,hz),(x,2.37,hz+side*1.805),.046,'bb4b2c',PAINT)
    for x in (hx-1.43,hx,hx+1.43):
        z=hz+side*1.621
        box((x,1.49,z),(.901,1.239,.127),blue,PAINT)
        box((x,1.49,z+side*.084),(.712,.979,.068),'f7b75b',LAMP)
        for w,h in ((.061,1.),(.734,.072)):
            box((x,1.49,z+side*.128),(w,h,.041),white,PAINT)
        box((x,.88,z),(1.02,.116,.437),white,PAINT)
box((11.67,3.412,-2.79),(.493,1.58,.46),brick,PLASTER)
box((11.67,4.18,-2.79),(.607,.141,.58),iron,PAINT)
group('03 • Watch | 守塔人小屋')

# Stitched cotton parasol with scalloped valance, bamboo ribs and woven mat.
px,pz=-7.84,57*12.2/68-1.4
rod((px,0,pz),(px,2.683,pz),.047,oak)
for i in range(12):
    def point(t,k):
        a=(i+t)*tau/12
        r=(.008,.589,1.14,1.61,1.625)[k]
        return V((px+r*cos(a),(2.603,2.49,2.286,1.965,1.92)[k]+sin(pi*t)*(.0,.021,.041,.028,-.16)[k],pz+r*sin(a)))
    for j in range(6):
        for k in range(4):
            shape([point(j/6,k),point(j/6,k+1),point((j+1)/6,k+1),point((j+1)/6,k)],[(0,3,2,1)],'e85032' if i%2 else white,PAINT)
    line([point(0,k) for k in range(4)],.017,rope)
    rod((px,2.115,pz),point(0,2),.017,oak)
for i in range(21):
    box((px+1.06,.017,pz+(i-10)*.082),(2.47,.028,.083),white if i%5==0 else blue,PAINT)
for dx in (-.72,1.08):
    rod((px+dx,.126,pz-.69),(px+dx+.614,.126,pz-.69),.106,white,PAINT,n=12)
# Wind chime and a shaded hurricane lantern.
rod((-3.99,0,2.73),(-3.99,2.62,2.73),.079,timber)
rod((-4.12,2.54,2.73),(-3.05,2.54,2.73),.068,oak)
rod((-3.37,2.49,2.73),(-3.37,2.26,2.73),.013,rope)
rod((-3.37,2.218,2.73),(-3.37,2.36,2.73),.228,blue,PAINT,.034,12)
for j in range(6):
    a=j*tau/6
    q=V((-3.37+.152*cos(a),2.237,2.73+.152*sin(a)))
    rod(q,q-Y*.25,.009,rope,BRASS)
    rod(q-Y*.25,q-Y*(.549+j*.052),.032,brass,BRASS)
for y,r,h,c,kind in ((1.65,.142,.071,iron,PAINT),(1.721,.102,.254,'ffbc54',LAMP),(1.975,.15,.09,iron,PAINT)):
    rod((-3.99,y,2.82),(-3.99,y+h,2.82),r,c,kind,n=12)
group('04 • Canvas | 阳伞、风铃与提灯')

# Ground is flat in the pet walk area, rising to hummocks on the perimeter.
def height(x,z):
    edge=max(0,abs(x)-11.25,z-10.24)
    return min(1,edge*.46)**2*(1.48+.39*sin(x*1.33)+.61*cos(z*.87+x*.51))
nx,nz=156,86
pts=[(x,height(x,z),z) for z in np.linspace(-3.9,24,nz) for x in np.linspace(-26,26,nx)]
shape(pts,[(i,i+nx,i+nx+1,i+1) for i in range(nx*(nz-1)) if i%nx<nx-1],'e6bf86',SAND)
group('05 • Strand | 海滩与沙丘')

# Breakwaters, sea stacks, distant islands and shingle.
for x,z,r,h in [(10,-1.9,3.88,1.17),(7.39,-1.,2.31,.753),(-12.2,-.63,3.62,1.47),
                (-18,-24,3.67,2.93),(-22,-26,4.81,4.21),(-14,-22,1.52,1.63),
                (25,-31,5.4,3.3),(30,-34,7.6,5.01),(-40,-49,12,7),(43,-49,11,6)]:
    for i in range(32):
        a=i*2.399
        d=r*(i/25)**.5
        k=(1.27-i*.027)*u(.62,1.24)
        rock((x+cos(a)*d,h*k*.21-.16,z+sin(a)*d),r*u(.23,.49)*k,h*k,r*u(.27,.5)*k,pick(slates))
for i in range(89):
    x=pick(sides)*u(8.13,13.68)
    z=u(-.32,2.23)
    r=u(.17,.83)
    rock((x,r*.14,z),r,r*u(.78,1.49),r*.79,pick(stone))
for i in range(1030):
    x=u(-13,13)
    z=pick([u(-1.39,.13),u(.3,11.2),u(7.,11.)])
    r=u(.017,.062)*(1 if abs(x)<7 else 1.68)
    rock((x,height(x,z),z),r,r*.59,r*.774,pick(stone+[white,'c08a62']),PAINT,n=5)
# Low maritime fence and rope on the path from the tower.
for x,z,dx,dz,count in [(8.25,2.28,1.38,.357,5),(6.43,2.3,-.41,-1.29,5),(-12.2,5.21,.18,1.46,5)]:
    prev=None
    for i in range(count):
        p=V((x,height(x,z)-.064,z))
        rod(p,p+Y*1.02,.089,oak,n=10)
        for h in (.44,.86):
            rod(p+Y*h,p+Y*(h+.073),.095,rope,PAINT)
            if prev is not None:
                line([prev.lerp(p,k/8)+Y*(h-.171*sin(pi*k/8)) for k in range(9)],.022,rope)
        prev=p
        x+=dx
        z+=dz
group('06 • Headland | 防波堤、缆绳和远礁')

def palm(x,z,h,lean,phase):
    def trunk(t):return V((x+lean*t*t,t*h,z-.48*sin(2.26*t)))
    for i in range(34):
        t=i/34
        r=.206-.097*t+.125*exp(-t*12)
        rod(trunk(t),trunk(t+1/34),r,pick(['745239','82644c','9d7651']),BARK if PHOTO else WOOD,r*.864,10)
        rod(trunk(t),trunk(t+.005),r*1.044,timber,WOOD,r*.99,10)
    crown=trunk(1)
    for i in range(8):
        a=i*2.399
        rock(crown+V((.24*cos(a),u(-.47,-.16),.24*sin(a))),.153,.422,.142,pick(['93641c','867021','6b5921']),PAINT)
    for i in range(19):
        a=phase+i*2.399
        d=V((cos(a),0,sin(a)))
        b=Y.cross(d)
        length=h*u(.399,.637)
        lift=1.23-i*.067
        def spine(t):
            return crown+d*t*length+Y*length*(lift*t-(.44+lift*.44)*t*t)+b*.14*sin(4*t)
        col=pick(['427336','527730','668d38','8b9d42','34643b','5e822d'])
        line([spine(j/12) for j in range(13)],.027,'918038',FROND)
        for side in sides:
            count=32 if PHOTO else 18
            for j in range(count):
                t=(j+.1)/count
                w=(sin(pi*t)**.72+.09)*u(.91,1.1)*length*.205
                p=spine(t)
                m=p+d*w*.29+b*w*side*.52-Y*w*.176
                q=p+d*w*(.5+t*.51)+b*w*side*.83-Y*w*u(.46,.964)
                leaf=rgb(col,u(.74,1.21))
                v=spine(t+1.04/count)-p
                shape([p,p+v,m,m+v*.963,q],[(0,1,3,2),(2,3,4)],leaf,FROND)
palm(-8.54,1.09,5.73,-.582,.03)
palm(-6.58,.035,4.33,1.377,1.57)
palm(-13.41,4.35,6.8,1.24,3.93)
palm(14.1,4.22,6.5,-.821,.48)
# Salt-tolerant grasses and flowers on the edges, leaving an open shoreline.
for i in range(550):
    x,z=pick(sides)*u(8.33,16.),u(-.56,12.)
    if z>2. and abs(x)<10.43:continue
    p=V((x,height(x,z)-.022,z))
    for j in range(14):
        d=V((cos(j*2.4),0,sin(j*2.4)))
        v=Y.cross(d)*u(.017,.051)
        m=p+d*u(.049,.178)+Y*u(.166,.378)
        q=m+d*u(.024,.32)+Y*u(.053,.316)
        shape([p-v,p+v,m-v,m+v,q],[(0,1,3,2),(2,3,4)],pick(leaves+['d6b456','bbb05c']),FROND)
    if i%5==0:
        spray(p+Y*.369,.244,13,pick(['edb947','fff5e6','de8153']),.068,BLOOM)
# Patches of sea oats along the dune crest and behind the camera.
for i in range(180):
    x,z=u(-15,15),u(10.3,17.5)
    if abs(x)<2.57 and z<13: continue
    r=u(.24,.78)
    for j in range(10):
        a=2.4*j
        d=V((cos(a),0,sin(a)))
        px,pz=x+u(-r,r),z+u(-r,r)
        p=V((px,height(px,pz)-.043,pz))
        m=p+d*r*.179+Y*r*.53
        q=m+d*r*.443+Y*u(.117,.413)
        v=d.cross(Y)*.043
        shape([p-v,p+v,m-v,m+v,q],[(0,1,3,2),(2,3,4)],pick(leaves+['b7a148','cebb6a']),FROND)
        if j%4==0:
            q+=Y*.166
            rod(p,q,.011,'768134',FROND,.006,4)
            rod(q,q+Y*.128+d*.045,.022,'d4ad57',FROND,.007,5)
for i in range(38):
    x,z=u(-16,16),u(13.18,18.)
    if abs(x)<3:continue
    h=height(x,z)
    r=u(.66,1.38)
    spray((x,h+r*.31,z),r,106,pick(leaves),.193)
    spray((x,h+r*.74,z),r*.73,19,pick(['f3874c','efb444','f4f2d2']),.104,BLOOM)
# Shallow rock pool and scattered shells.
rock((-9.03,.006,3.98),1.13,.047,.616,'44888a',PAINT,n=27)
for j in range(23):
    a=j*tau/23
    r=u(.084,.183)
    rock((-9.03+1.12*cos(a),.03,3.98+.555*sin(a)),r,.132,r,pick(stone),STONE)
for j in range(48):
    x,z=u(-9,9),u(.14,9.85)
    a=u(0,tau)
    p=V((x,.009,z))
    for k in range(6):
        v=a+k*.218
        rod(p,p+V((sin(v)*.094,.034,cos(v)*.094)),.009,pick(['ffefe1','eea47b','f1d1b1']),PAINT,.015,4)
group('07 • Trade winds | 椰林、野花与海滨草')

def hull(x,y,z,k,moving=False):
    def pt(t,h,s):
        return V((x+k*(2*t-1)*(1.46+.22*h),y+k*(h*.694+t**6*.299+.094*(1-t)**6),
                  z+s*k*(.53+.249*h)*(1.-t**3.05)*(.61+.42*sin(t*pi))))
    tag=BOAT if moving else PAINT
    for side in sides:
        for j in range(6):
            for i in range(18):
                shape([pt(t/18,h/6,side) for t,h in ((i,j),(i,j+1),(i+1,j+1),(i+1,j))],
                      [(0,1,2,3)],(red,red,iron,blue,blue,white)[j],tag)
        line([pt(i/18,1.,side) for i in range(19)],.051,oak,tag)
    shape([pt(0,h,s) for h,s in ((0,1),(1,1),(1,-1),(0,-1))],[(0,1,2,3)],blue,tag)
    for t in (.14,.42,.71):
        a,b=pt(t,.832,-1),pt(t,.832,1)
        box((a+b)*.5,(.269*k,.092*k,(b-a).length),oak,tag)

hull(9.01,.061,6.63,1.073)
for i in range(2):
    p=V((8.65,.104,7.49+i*.177))
    rod(p-X*1.23,p+X*1.198,.041,oak)
    box(p+X*1.37,(.61,.077,.165),trim)
hoop((9.01,.549,7.398),.305,.086,red)
# Surfboard with a rounded nose, two swim rings, sandcastle and driftwood.
for j in range(19):
    t=j/18
    p=V((7.+.67*t,.048+t*2.17,6.51-.56*t))
    box(p,(.684*(.14+sin(pi*t))**.5,.151,.092),white if j in (6,7,9) else 'f6a234',PAINT,X,(.67,2.17,-.56))
for x,z,c in ((-2.38,1.47,blue),(-.7,2.18,red)):
    hoop((x,.152,z),.506,.155,c,False)
for s in sides:
    x=-5.81+s*.48
    rod((x,0,4.52),(x,.706,4.52),.273,'dcac65',PAINT,.211,14)
    for i in range(6):
        box((x+.157*sin(i*tau/6),.745,4.52+.157*cos(i*tau/6)),(.091,.132,.104),'e1b36b',PAINT)
box((-5.81,.253,4.52),(.91,.506,.711),'d7a75d',PAINT)
box((-5.81,.159,4.886),(.226,.321,.037),'88592c',PAINT)
rod((-5.81,.5,4.52),(-5.81,1.24,4.52),.019,oak)
shape([(-5.81,1.24,4.52),(-5.81,.968,4.52),(-5.467,1.129,4.52)],[(0,1,2)],red,PAINT)
rod((-5.32,.223,5.94),(-3.27,.223,5.79),.222,oak,BARK,.193,12)
# Beach grill.
for i in sides:
    for j in sides:
        rod((4.06+i*.642,0,6.14+j*.38),(4.06+i*.56,.712,6.14+j*.31),.048,iron,PAINT)
box((4.06,.743,6.14),(1.565,.303,.842),iron,PAINT)
for i in range(17):
    x=3.34+i*.09
    rod((x,.921,5.698),(x,.921,6.581),.018,'95969a',PAINT)
for j in range(5):
    x=3.52+j*.263
    rod((x,.971,5.782),(x,.971,6.744),.019,trim)
    for i in range(5):
        rock((x,.991,5.886+.128*i),.096,.128,.073,pick(['be6630','bf4334','eebc51','859539']),PAINT)
for i in range(16):
    a=i*tau/16
    rock((fx+.77*cos(a),.143,fz+.73*sin(a)),.208,.29,.182,pick(slates))
for i in range(9):
    p=V((fx,.17,fz))
    d=V((cos(2.4*i),0,sin(2.4*i)))
    rod(p+d*.622,p+Y*u(.33,.57)-d*.093,.097,timber,WOOD,.076)
group('08 • Flotsam | 木船、沙堡、泳圈与篝火')

# Transient objects, excluded from the light bake.
shape([(-62,0,-62),(-62,0,-3.9),(62,0,-3.9),(62,0,-62)],[(0,1,2,3)],'187886',OCEAN)
# A thin swash zone slightly above the beach keeps its wet edge dynamic.
shape([(-26,.004,-3.91),(-26,.004,.072),(26,.004,.072),(26,.004,-3.91)],[(0,1,2,3)],'52b6b9',OCEAN)
boat_first=len(vertices)
hull(0,-.311,0,.943,True)
box((-.349,.764,0),(1.268,.794,1.094),white,BOAT)
for i in (-1,0,1):
    box((-.356+i*.393,.893,0),(.303,.415,1.111),iron,BOAT)
box((-.339,1.191,0),(1.454,.113,1.24),red,BOAT)
rod((.417,.38,0),(.417,2.27,0),.037,iron,BOAT)
rod((-.74,1.2,0),(-.74,1.633,0),.096,iron,BOAT)
shape([(.417,2.213,0),(.417,1.931,0),(-.172,2.09,0)],[(0,1,2)],red,BOAT)
# Local origin on the fishing route. The app rotates the hull about this point.
for i in range(boat_first,len(vertices)):
    x,y,z=vertices[i]
    vertices[i]=(x,y+13,z)
for j in range(8):
    def sphere(s,t):
        a,b=tau*s/8,pi*t/12
        return (-9.8+.373*cos(a)*sin(b),.373+.373*cos(b),7.75+.373*sin(a)*sin(b))
    for k in range(12):
        shape([sphere(j,k),sphere(j+1,k),sphere(j+1,k+1),sphere(j,k+1)],[(0,1,2,3)],
              [red,white,blue,white,brass,white,'39a37e',white][j],BALL)
for y,h,r,end,c in ((-.12,.252,.447,.398,red),(.132,.123,.398,.281,white),(.255,.67,.143,.086,red),(.925,.155,.109,.087,brass)):
    rod((3.58,y,-6.75),(3.58,y+h,-6.75),r,c,BUOY,end,12)
# Hermit crab moves around the pool using the original shoreline simulation.
crab=V((-9.03,.14,3.98))
rock(crab,.184,.221,.129,'db6338',CRAB)
rock(crab+Y*.093-Z*.055,.157,.232,.171,'dcb387',CRAB)
for s in sides:
    for j in range(3):
        d=V((s*.199,-.027,(j-1)*.114))
        rod(crab,crab+d,.023,'f25f37',CRAB)
        rod(crab+d,crab+d*1.24-Y*.109,.018,'f25f37',CRAB)
    rock(crab+X*(s*.189)+Z*.146,.078,.113,.069,red,CRAB)
    rock(crab+X*(s*.063)+Y*.074+Z*.129,.026,.061,.022,iron,CRAB)
for i in range(8 if PHOTO else 28):
    if PHOTO:
        a=i*pi/8
        card(V((fx,.139,fz)),V((cos(a),0,sin(a)))*u(.51,.69),Y*u(1.27,1.72),FLAME,(0,0,1,1),'ff9828')
    else:
        p=V((fx+u(-.34,.34),.178,fz+u(-.27,.27)))
        rod(p,p+Y*u(.351,1.18)+X*u(-.126,.126),u(.106,.218),pick(['ff9419','ff6416','ffcc58']),FIRE,.012,6)
for i in range(22):
    p=V((fx+u(-.315,.315),u(.539,3.04),fz+u(-.26,.26)))
    rod(p,p+Y*u(.026,.068),.012,'ffad36',EMBER,.004,n=4)
group('09 • Tide | 潮水、浮标、渔船与火星')
export('sea-photo' if PHOTO else 'sea','sea','海边灯塔-'+('写实' if PHOTO else '美术')+'.blend')

