"""Bamboo monastery. Y-up courtyard, central clearing and a continuous forest."""
from math import sin, cos, pi, tau, atan2
from mathutils import Vector as V
import numpy as np
from .model import PAINT, WOOD, METAL, LIGHT, CLOTH, STONE, GLASS, WATER
from .props import board, move
from .pond import pad, lotus, sheet

CULM, SPRAY, TWIG, PRINT, MOSS, PAVER, TILE, SILK, STREAM, PLASTER, SMOKE, BLADE, HAZE = 78,79,82,83,84,85,86,87,88,89,90,91,92
RED, LACQUER, WALNUT, GILT, TEAL = '96341f','6e2118','462618','dcab57','276056'
IRON, BRONZE, JADE = '252729','836332','557033'
OAK, MILK = 'a65e31','f5dfac'
UP=V((0,1,0))


def arc(m,points,r,c,tag=WOOD,n=6):
    for a,b in zip(points,points[1:]):
        m.rod(a,b,r,c,tag,n=n)


def plume(m,base,angle,length,fall,roll,dye):
    # The rib starts at (0,.5) on the leaf atlas. A shallow fold keeps a
    # spray readable when the viewer crosses the plane of its branch.
    along=V((cos(angle),fall,sin(angle)))*length
    width=V((-sin(angle)*sin(roll),cos(roll),cos(angle)*sin(roll)))*(.261*length)
    variant=m.rng.randrange(4)
    uv=[(variant+t,v) for t in (0,.5,1) for v in (1,0)]
    v=[base+along*t+width*(side+.18*sin(pi*t)) for t in (0,.5,1) for side in (-1,1)]
    sheet(m,v,[(0,2,3),(0,3,1),(2,4,5),(2,5,3)],dye,SPRAY,uv)


def shoot(m,x,z,h,r,near,frame=False):
    root=V((x,-.06,z))
    slope=V((m.rand(-.041,.041),0,m.rand(-.042,.042)))
    if frame:slope.x=.023 if x>0 else -.021
    bend=V((m.rand(-.51,.51),0,m.rand(-.43,.43)))
    def stem(t):
        return root+(UP+slope)*(t*h)+bend*t*t
    first=len(m.rows)
    dye=m.pick(['637944','576943','8b9356','637e3f','748446','465e3d','97a55e'])
    intervals=round(h/m.rand(.93,1.33))
    # Keep relief at eye height. Far stems use the same continuous node
    # coordinate, with the collars shaded instead of extruded.
    if frame:intervals=18
    n=12 if frame else 8 if near else 5
    v,f,uv=[],[],[]
    knots=[(0,1)]
    for j in range(1,intervals+1):
        if near and j<=11 and j<intervals:
            knots.extend([(j-.053,1),(j-.012,1.076),(j+.028,1.045),(j+.063,1)])
        elif j%4==0 or j==intervals:
            knots.append((j,1))
    for j,(a,bulge) in enumerate(knots):
        t=a/intervals
        radius=r*(1-.23*t-.733*t**6)*bulge
        p=stem(t)
        for i in range(n+1):
            u=i*tau/n
            v.append(p+radius*V((cos(u),0,-sin(u))))
            uv.append((i/n,a))
            if j and i:
                k=j*(n+1)+i
                f.extend([(k-n-2,k-n-1,k),(k-n-2,k,k-1)])
    m.mesh(v,f,dye,CULM,uv)
    phase=m.rand(0,tau)
    # A tall column of clear internodes below the crown, with an occasional
    # juvenile shoot reaching into the understorey.
    bottom=round(m.rand(.50,.69)*intervals)
    if m.rand(0,1)<.092:bottom=round(intervals*.31)
    sprays=['769234','90ab43','518039','638c31','9eb13f','447438']
    for j in range(intervals,bottom-1,-(2 if near else 3)):
        a=j*2.96+phase+m.rand(-.43,.43)
        start=stem(j/intervals)
        along=V((cos(a),0,sin(a)))
        tip=start+along*m.rand(.6,1.25)+UP*m.rand(.53,1.29)
        m.rod(start,tip,.028,dye,TWIG,.012,4 if near else 3)
        length=m.rand(2.32,3.91)*(.73 if j==intervals else 1.)
        plume(m,tip,a,length,m.rand(-.19,.14),m.rand(-.82,.82),m.pick(sprays))
        if near or j==intervals:
            plume(m,tip,a+1.24,length*.74,m.rand(-.26,.33),-.61,m.pick(sprays))
    if near:
        # Hand-placed low branches at the two edges frame the courtyard.
        for j in ([9,10] if frame else [m.rng.randint(5,9)]):
            a=(pi if x>0 else 0) if frame else m.rand(0,tau)
            base=stem(j/intervals)
            elbow=base+V((cos(a)*.46,.61,sin(a)*.46))
            tip=elbow+V((cos(a)*.66,.21,sin(a)*.66))
            m.rod(base,elbow,.035,dye,TWIG,.022,5)
            m.rod(elbow,tip,.022,dye,TWIG,.012,4)
            for k in range(3 if frame else 1):
                plume(m,tip,a+(k-1)*.68,m.rand(3.2,4.5) if frame else m.rand(1.45,2.71),
                      m.rand(-.34,.07),m.rand(-.64,.64),m.pick(sprays))
            for k in range(7):
                b=a+m.rand(-1.36,1.36)
                leaf=V((cos(b),m.rand(-.74,.13),sin(b)))*m.rand(.26,.62)
                p=elbow.lerp(tip,k/6)
                m.leaf(p,p+leaf,.037,m.pick(sprays),BLADE)
    if frame:
        sign=1 if x<0 else -1
        base=stem((9 if r>.23 else 10)/intervals)
        knots=[base,base+V((.81*sign,.87,-.13)),base+V((1.83*sign,1.27,-.24)),
               base+V((3.03*sign,1.4,-.52)),base+V((4.42*sign,1.21,-.88))]
        for j,(a,b) in enumerate(zip(knots,knots[1:])):
            m.rod(a,b,.049-j*.009,dye,TWIG,.04-j*.009,5)
            for side in (-1,1):
                yaw=(0 if x<0 else pi)+side*m.rand(.35,1.07)
                plume(m,b,yaw,m.rand(2.1,3.74),m.rand(-.46,.03),side*.35,m.pick(sprays))
    # Encode the entire clump's azimuth in two free atlas nibbles. The camera
    # opens a viewing corridor by removing whole plants, never just their leaves.
    sector=round(atan2(x,z+1.6)*256/tau)%256
    for row in m.rows[first:]:
        # Compress the outside fringe gently into the signed 1/1024 stage.
        for axis in (0,2):
            coords=row[:,:,axis]
            if abs(x if axis==0 else z)>22:
                excess=np.maximum(abs(coords)-28,0)
                row[:,:,axis]=coords-np.sign(coords)*(excess-3.57*np.tanh(excess/3.57))
        row[:,:,8:10]=[sector%16,sector//16]


def forest(m):
    # Irregular clearings between stands, with a lighter valley behind the path.
    for i,count in enumerate([41,72,101,137,164,191]):
        for j in range(count):
            angle=tau*(j+m.rand(-.45,.45))/count
            d=[14.25,16.9,19.94,22.75,25.8,28.59][i]+m.rand(-1.15,1.16)
            x,z=d*sin(angle),d*cos(angle)-1.6
            if (abs(x)<12.45 and -8.74<z<1.24) or (z>2.2 and z<9.6 and -12.46<x<-4.4):
                continue
            if z<0 and abs(x+.14*d)<1.45+.084*d and m.rand(0,1)<.72:continue
            if sin(7*angle+i*.68)>.708 and j%2:continue
            h=m.rand(15.1,23.3)+i*.51
            shoot(m,x,z,h,m.rand(.127,.243) if i<2 else m.rand(.083,.173),i==0)
    for x,z in [(-11.69,-4),(-11.98,-6),(-11.57,-7.4),(-2.61,-6.47),(-2.1,-6.82),
                (1.17,-8.94),(1.84,-9.34),(2.54,-10.22),(-4.87,-9.93),(7.32,-9.49),
                (10.14,-9.75),(12.17,-6.35),(-12.7,1.2),(12.24,.6),(-13.18,3.6)]:
        shoot(m,x,z,m.rand(16.7,21.4),m.rand(.127,.217),True)
    for x,z,r in [(-11.76,3.24,.27),(-12.38,3.76,.16),(11.56,3.86,.29),(12.31,3.26,.185)]:
        shoot(m,x,z,18.83,r,True,True)
    # The last ridge catches cool, scattered light through gaps in the canopy.
    for j in range(72):
        def point(i,h):
            return (30.22*sin(i*tau/72),h,30.22*cos(i*tau/72)-1.42)
        m.quad(point(j,-.48),point(j+1,-.48),point(j+1,28),point(j,28),'a2bda9',HAZE,True)


def roof(m,x,y,z,w,d,h):
    # Curved hip roof. The tile ribs run down the fall line; the four ridges
    # and fascia follow the same surface all the way to the lifted corners.
    ridge=w-.798*d
    def point(side,u,t):
        a,b=(u,1) if side<2 else (1,u)
        sign=1 if side%2 else -1
        height=y+h*(1-t)**1.77+.868*t**2.3*abs(u)**5+.083*t**3
        return V((x+a*(ridge+(w-ridge)*t)*(sign if side>=2 else 1),height,z+b*d*t*(sign if side<2 else 1)))
    for side in range(4):
        width=w if side<2 else d
        count=round(width*7.5)
        verts,uv,faces=[],[],[]
        for i in range(count*4+1):
            u=2*i/(count*4)-1
            for j in range(10):
                t=j/9
                p=point(side,u,t)
                rib=[.063,.014,0,.014][i%4]
                k=len(verts)
                verts.append(p+UP*rib*(1 if side<2 else t))
                uv.append((i*.25,t*d*3.19))
                if i*j:
                    faces.extend([(k-11,k-1,k),(k-11,k,k-10)])
        # Top winding also selects the underside for the dark timber soffit.
        if side in (1,2):
            faces=[f[::-1] for f in faces]
        m.mesh(verts,faces,'475659',TILE,uv)
        # Follow the curved tile bed. A straight chord through the concave
        # slope would obscure most of the tiles from above.
        m.mesh([p-UP*.091 for p in verts],[f[::-1] for f in faces],WALNUT,WOOD)
        for i in range(count):
            u=i*2/count-1
            p,q=point(side,u,1),point(side,u+2/count,1)
            m.rod(p-UP*.123,q-UP*.123,.106,RED,WOOD,n=5)
            m.rod(p-UP*.026,q-UP*.026,.068,'242e2f',METAL,n=6)
            if i%2==0:
                m.rod(point(side,u,.666)-UP*.18,p-UP*.167,.067,WALNUT,WOOD,n=6)
            out=(p-point(side,u,.96)).normalized()
            m.rod(p-out*.098+UP*.043,p+out*.064+UP*.043,.088,'3b4544',METAL,n=8)
            m.rod(p+out*.063+UP*.043,p+out*.093+UP*.043,.048,'92907a',METAL,n=6)
        if side<2:
            for s in [-1,1]:
                pts=[point(side,s,j/10)+UP*.116 for j in range(11)]
                arc(m,pts,.135,'313d40',METAL,8)
                arc(m,[a+UP*.116 for a in pts],.054,'8a8b75',METAL,6)
                tip=pts[-1]
                sign=1 if side else -1
                m.rod(tip,tip+V((s*.206,.445,sign*.278)),.137,'435050',METAL,.043,9)
                for j in (7,8,9):
                    m.ball(*(pts[j]+UP*.23),.091,.143,.113,'766f58',METAL,7)
                m.rod(tip-UP*.1,tip-UP*.596,.015,'392920',METAL,n=5)
                m.lathe(*(tip-UP*.678),[(0,.122),(.122,.084),(.167,0)],BRONZE,METAL,10)
                m.rod(tip-UP*.636,tip-UP*.914,.014,GILT,METAL,n=4)
    m.box(x,y+h+.093,z,2*ridge+.133,.287,.36,'374448',STONE)
    m.rod((x-ridge-.08,y+h+.268,z),(x+ridge+.08,y+h+.268,z),.137,'59645c',METAL,n=10)
    for s in [-1,1]:
        a=V((x+s*ridge,y+h+.137,z))
        arc(m,[a,a+V((s*.281,.077,0)),a+V((s*.449,.37,0)),a+V((s*.419,.629,0))],.145,'3d4949',METAL,8)
        m.ball(*(a+V((s*.195,.427,0))),.128,.179,.148,'8a826b',METAL,10)


def base(m,x,z,w,d,h,stair,n):
    board(m,x,h*.47,z,w,h*.94,d,'716e61',PAVER,.084)
    board(m,x,h-.089,z,w+.19,.178,d+.155,'a8a394',STONE,.037)
    board(m,x,.138,z,w+.266,.25,d+.185,'666757',STONE,.053)
    for j in range(n):
        y=h*(n-j)/(n+1)
        a=z+d*.5+.231+j*.469
        board(m,x,y*.5,a,stair,y,.493,'8e8a7d',STONE,.039)
        for s in [-1,1]:
            board(m,x+s*(stair*.5+.147),y*.5+.083,a,.314,y+.166,.492,'696c63',STONE)
    for s in [-1,1]:
        for j in range(4):
            a=x+s*(w/2-.48)
            b=z-d*.5+.28+j*(d-.56)/3
            m.lathe(a,h,b,[(0,.155),(.128,.156),(.19,.113),(.717,.112),(.771,.149),(.846,.137),(.952,.03)],'a2a08d',STONE,8)
        m.box(a,h+.57,z,.141,.14,d-.42,'aea693',STONE)
        m.box(a,h+.295,z,.11,.09,d-.44,'848479',STONE)


def column(m,x,z,y,top):
    m.lathe(x,y,z,[(0,.345),(.109,.357),(.16,.29),(.271,.234),(.356,.24),(.379,.172)],'89887c',STONE,16)
    m.rod((x,y+.35,z),(x,top,z),.196,RED,WOOD,.169,18)
    for b in [y+.37,y+.494,top-.486,top-.375]:
        m.lathe(x,b,z,[(0,.203),(.049,.203)],GILT,METAL,16)
    for j,(w,h,c) in enumerate([(.493,.451,WALNUT),(.814,.221,TEAL),(1.276,.206,LACQUER),(1.6,.149,TEAL)]):
        a=top-.184+j*.155
        m.box(x,a,z,w,h,.271,c,WOOD)
        m.box(x,a+.02,z,.27,h,w,c,WOOD)
        for s in [-1,1]:
            m.box(x+s*(w*.5-.082),a+.057,z,.176,h,.365,RED,WOOD)
            m.box(x,a+.057,z+s*(w*.5-.082),.341,h,.176,RED,WOOD)
    for s in [-1,1]:
        m.rod((x,top-.39,z),(x+s*.627,top+.095,z),.067,OAK,WOOD,n=7)


def beams(m,x,z,w,d,top):
    for s in [-1,1]:
        for dy,b,c in [(-.196,.232,LACQUER),(-.061,.051,GILT),(.068,.166,TEAL),(.221,.106,RED),(.376,.192,WALNUT)]:
            m.box(x,top+dy,z+s*d,w*2+.64,b,.296,c,WOOD)
            m.box(x+s*w,top+dy,z,.296,b,d*2+.57,c,WOOD)
        for j in range(13):
            a=x+w*(j/6-1)
            m.box(a,top+.057,z+s*(d+.161),.21,.057,.026,GILT,METAL)
    m.box(x,top+.484,z,2*w+.8,.106,2*d+.87,'54311d',WOOD)


def scroll(m,x,y,z,w,h,i,side=1):
    u,v=(i%2)*.5,.5+(i//2)*.25
    m.mesh([(x+side*a*w,y+b*h,z) for a,b in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],
           [(0,1,2),(0,2,3)],GILT,PRINT,[(u,v+.25),(u+.5,v+.25),(u+.5,v),(u,v)])


def lantern(m,x,y,z):
    m.rod((x,y+.419,z),(x,y+.972,z),.023,IRON,n=6)
    m.lathe(x,y,z,[(-.474,.144),(-.413,.286),(-.332,.357),(-.202,.411),(0,.429),
                   (.202,.411),(.332,.357),(.413,.286),(.474,.144)],'e33914',SILK,32)
    for s in [-1,1]:
        m.lathe(x,y+s*.46,z,[(-.063,.195),(-.028,.24),(.063,.211),(.068,0)],GILT,METAL)
        m.lathe(x,y+s*.351,z,[(-.017,.35),(.017,.35)],GILT,METAL,24)
    m.rod((x,y-.48,z),(x,y-.646,z),.039,GILT)
    m.lathe(x,y-.953,z,[(0,.079),(.289,.037),(.339,0)],'b1260e',CLOTH,10)


def sanctuary(m):
    x,z=6.6,-3.36
    base(m,x,z,9.52,6.71,1.087,4.54,4)
    m.box(x,2.99,z,7.76,3.82,4.586,'a64a30',PLASTER)
    for s in [-1,1]:
        front=z+s*2.346
        for j in range(6):
            a=x+1.211*(j-2.5)
            m.box(a,2.71,front,1.198,3.244,.17,LACQUER,WOOD)
            m.box(a,2.951,front+s*.094,1.017,1.941,.073,'ecc384',GLASS)
            for i in range(5):
                m.box(a+.193*(i-2),2.952,front+s*.155,.042,1.973,.06,WALNUT,WOOD)
            for dy in [-.98,-.803,-.677,0,.677,.803,.98]:
                m.box(a,2.951+dy,front+s*.159,1.093,.043,.056,WALNUT,WOOD)
            for dy in [1.536,4.126]:
                m.box(a,dy,front+s*.128,1.029,.602 if dy<2 else .275,.064,RED,WOOD)
            m.frame(a,1.541,front+s*.178,.864,.448,'bb7540',.043)
            for k in range(3):
                m.ball(a+(k-1)*.358,1.541,front+s*.197,.042,.042,.033,GILT,METAL,6)
            if j in (2,3):
                a=x+(.168 if j==3 else -.168)
                m.rod((a,2.106,front+s*.118),(a,2.106,front+s*.239),.104,GILT,METAL,n=12)
        for u in [-3.67,-1.679,1.679,3.67]:
            column(m,x+u,z+s*2.865,1.087,4.751)
        for u in [-1.22,0,1.22]:
            a=x+s*3.904
            m.box(a,2.95,z+u,.147,2.184,1.038,WALNUT,WOOD)
            m.box(a+s*.091,2.95,z+u,.058,1.86,.916,'e3b889',GLASS)
            for j in range(4):
                m.box(a+s*.14,2.95,z+u+(j-1.5)*.226,.062,1.926,.052,LACQUER,WOOD)
                m.box(a+s*.14,2.95+(j-1.5)*.45,z+u,.06,.052,.977,LACQUER,WOOD)
        a=z+s*3.117
        m.box(x,4.316,a,2.943,.849,.147,WALNUT,WOOD)
        m.frame(x,4.316,a+s*.094,2.86,.776,GILT,.065,METAL)
        scroll(m,x,4.316,a+s*.104,2.764,.7,0,s)
        for k in [-1,1]:
            lantern(m,x+k*2.693,3.563,z+s*3.212)
            b=x+k*1.679
            m.box(b,2.764,a,.352,2.56,.195,'401f16')
            scroll(m,b,2.764,a+s*.111,.349,2.526,1 if k*s>0 else 2,s)
    beams(m,x,z,3.67,2.865,4.751)
    roof(m,x,5.24,z,5.546,4.286,2.366)


def belfry(m):
    x,z=-6.8,-2.2
    base(m,x,z,6.651,5.481,.69,2.79,2)
    for s in [-1,1]:
        for k in [-1,1]:
            column(m,x+s*2.55,z+k*2.05,.69,4.215)
    beams(m,x,z,2.55,2.05,4.215)
    roof(m,x,4.688,z,3.982,3.463,1.847)
    m.box(x,4.141,z,6.134,.287,.357,WALNUT,WOOD)
    first=len(m.rows)
    m.rod((x,3.421,z),(x,4.176,z),.072,IRON)
    for s in [-1,1]:
        arc(m,[(x,3.923,z),(x+s*.239,3.836,z),(x+s*.319,3.679,z),(x+s*.195,3.472,z)],.079,BRONZE,METAL)
    m.lathe(x,0,z,[(1.226,1.006),(1.164,1.12),(1.22,1.168),(1.318,1.142),(1.377,1.046),
                     (1.633,.944),(2.837,.838),(3.136,.791),(3.282,.78),(3.414,.619),(3.464,.282),(3.516,0)],'856c40',METAL,48)
    for y,r in [(1.254,1.173),(1.376,1.078),(1.637,.975),(1.737,.971),(2.41,.914),(2.484,.904),
                (3.014,.842),(3.126,.831),(3.259,.817),(3.439,.481)]:
        m.lathe(x,y,z,[(-.029,r-.045),(-.018,r),(.011,r),(.033,r-.047)],'cea45e',METAL,40)
    for i in range(20):
        a=i*tau/20
        for j in range(3):
            r=.871-.019*j
            m.ball(x+r*cos(a),2.586+.142*j,z+r*sin(a),.066,.067,.066,BRONZE,METAL,7)
        if i%2==0:
            m.rod((x+.954*cos(a),1.756,z+.954*sin(a)),(x+.89*cos(a),2.398,z+.89*sin(a)),.021,GILT,n=5)
    for s in [-1,1]:
        m.rod((x,2.052,z+s*.865),(x,2.052,z+s*.966),.239,'aa8145',METAL,n=24)
        m.rod((x,2.052,z+s*.969),(x,2.052,z+s*.985),.18,'715437',METAL,n=24)
    move(m,first,(x,4.047,z),8)
    first=len(m.rows)
    m.rod((x+1.073,2.071,z),(x+3.281,2.071,z),.202,'683823',WOOD,n=18)
    for dx in [1.14,1.48,2.92,3.23]:
        m.rod((x+dx-.044,2.071,z),(x+dx+.044,2.071,z),.216,BRONZE,n=16)
    for dx in [1.49,2.91]:
        for s in [-1,1]:
            m.rod((x+dx,2.078,z+s*.162),(x+dx,4.1,z+s*.086),.023,'c7985e',CLOTH,n=6)
    move(m,first,(x+2.136,4.1,z),8)
    for s in [-1,1]:
        # Perched birds, each with a contrasting cap, cheek and folded wings.
        a=x+s*.815
        first=len(m.rows)
        y=6.965
        c='36657a' if s<0 else 'a96530'
        m.ball(a,y+.127,z,.197,.146,.145,c,PAINT)
        m.ball(a-s*.128,y+.24,z,.121,.12,.116,'372e27',PAINT)
        m.rod((a-s*.212,y+.232,z),(a-s*.344,y+.204,z),.042,GILT,PAINT,.006,6)
        for k in [-1,1]:
            m.ball(a-s*.157,y+.237,z+k*.102,.038,.037,.02,MILK,PAINT,6)
            m.ball(a-s*.164,y+.246,z+k*.12,.016,.015,.011,IRON,PAINT,6)
            m.ball(a+.042*s,y+.141,z+.102*k,.149,.084,.049,'384340',PAINT,8)
        m.rod((a,y+.115,z),(a+s*.363,y+.167,z),.071,c,PAINT,.019,5)
        move(m,first,(a,y,z),9)


def stone_light(m,x,z,s):
    first=len(m.rows)
    c='928f7e'
    m.lathe(x,0,z,[(0,.59),(.236,.584),(.279,.499),(.392,.346),(.488,.321),(.564,.237),
                   (1.41,.214),(1.478,.295),(1.61,.321),(1.66,.56),(1.79,.651),(1.852,.645),(1.852,0)],c,STONE,8)
    m.box(x,2.138,z,.59,.618,.59,'ffb653',LIGHT)
    for i in [-1,1]:
        for j in [-1,1]:
            m.box(x+i*.353,2.126,z+j*.353,.141,.659,.141,c,STONE)
        for k in [-1,1]:
            m.box(x+.119*k,2.129,z+i*.335,.029,.596,.036,IRON,WOOD)
            m.box(x+i*.335,2.129,z+.119*k,.036,.596,.029,IRON,WOOD)
    m.lathe(x,0,z,[(2.43,0),(2.43,.698),(2.498,.836),(2.593,.813),(2.742,.391),(2.941,.174),
                    (3,.117),(3.09,.154),(3.164,.123),(3.293,0)],c,STONE,8)
    for row in m.rows[first:]:
        row[:,:,:3]=(row[:,:,:3]-(x,0,z))*s+(x,0,z)


def offerings(m):
    for x,z,s in [(-.8,.6,1),(-4.384,5.947,.578),(9.81,2.517,.706),(1.1,-6.04,.658)]:
        stone_light(m,x,z,s)
    x,z=-3.4,2.4
    m.lathe(x,0,z,[(.38,.04),(.429,.49),(.636,.642),(.851,.611),(.947,.532),(.994,.712),
                   (1.098,.709),(1.115,.594),(.98,.541),(.98,0)],'614e30',METAL,32)
    for y,r in [(.534,.588),(.918,.583),(1.041,.729)]:
        m.lathe(x,y,z,[(0,r),(.042,r)],'bc9148',METAL,32)
    for i in range(3):
        a=i*tau/3
        m.rod((x+.51*cos(a),.036,z+.51*sin(a)),(x+.34*cos(a),.548,z+.34*sin(a)),.073,BRONZE,METAL,.103)
    for s in [-1,1]:
        arc(m,[(x+s*u,h,z) for u,h in [(.56,.706),(.862,.808),(.911,1.178),(.761,1.249),(.724,1.111)]],.051,BRONZE,METAL)
    for i in range(15):
        a=tau*i/15
        m.ball(x+.635*cos(a),.724,z+.635*sin(a),.057,.076,.057,GILT,METAL,6)
    for i in [-1,0,1]:
        m.rod((x+i*.122,.986,z),(x+i*.179,1.653,z),.018,'a64422',WOOD,n=5)
        m.ball(x+i*.179,1.66,z,.026,.041,.026,'ff6223',LIGHT,6)
    # Two crossed wisps, rendered in the transparent pass.
    for dx,dz in [(.658,0),(0,.658)]:
        m.quad((x-dx,1.655,z-dz),(x+dx,1.655,z+dz),(x+dx,4.31,z+dz),(x-dx,4.31,z-dz),'d7d6c6',SMOKE)
    # Carved stone marker and a small table with tea set.
    x,z=10.969,2.931
    board(m,x,.128,z,1.273,.256,.898,'817f71',STONE)
    board(m,x,1.061,z,.951,1.673,.433,'7a7869',STONE,.073)
    scroll(m,x,1.057,z+.223,.74,1.367,3)
    x,z=2.651,1.787
    for s in [-1,1]:
        m.box(x+s*.688,.299,z,.157,.569,.672,WALNUT,WOOD)
    board(m,x,.609,z,1.834,.134,.828,OAK,WOOD)
    m.lathe(x,.678,z,[(0,.128),(.065,.203),(.223,.214),(.276,.146),(.315,.157),(.366,.047),(.398,0)],'74311b',PAINT)
    m.rod((x+.127,.801,z),(x+.346,.958,z),.069,'74311b',PAINT,.045,9)
    for s in [-1,1]:
        m.lathe(x+s*.598,.677,z+.089,[(0,.073),(.126,.118),(.127,.103),(.098,.087),(.098,0)],MILK,PAINT,12)


def rock(m,x,y,z,w,h,d,c):
    # Broken planes, flattened tops and a buried skirt.
    vertices,faces=[],[]
    angles=[i*tau/9+m.rand(-.12,.12) for i in range(9)]
    for j,(dy,scale) in enumerate([(-.43,.846),(.21,1),(.887,.71),(1,.396)]):
        for i,a in enumerate(angles):
            r=scale*m.rand(.851,1.144)
            vertices.append((x+w*r*cos(a),y+h*(dy+m.rand(-.071,.07)),z-d*r*sin(a)))
            k,l=j*9+i,j*9+(i+1)%9
            if j:faces.extend([(k-9,l-9,l),(k-9,l,k)])
            if j==3 and i>1:faces.append((27,k-1,k))
    m.mesh(vertices,faces,c,STONE)


def pool(m):
    x,z=-8.04,5.666
    def edge(a):
        size=1+.072*sin(a*4)+.046*sin(7*a)
        return (x+3.859*cos(a)*size,.061,z-3.136*sin(a)*size)
    m.mesh([(x,.061,z)]+[edge(i*tau/64) for i in range(64)],
           [(0,1+i,1+(i+1)%64) for i in range(64)],'22635a',WATER)
    for i in range(31):
        a,b,c=edge(tau*i/31)
        rock(m,a,0,c,m.rand(.427,.843),m.rand(.213,.738),m.rand(.375,.753),m.pick(['696353','706f61','4c5144']))
    for i in range(21):
        a=i*2.4
        r=m.rand(.43,.837)
        b,c=x+3.28*cos(a)*r,z+2.68*sin(a)*r
        pad(m,b,c,m.rand(.276,.552),m.rand(.07,.142))
        if i%5==0:
            lotus(m,b,c,m.rand(.328,.571),.286,i==10)
    m.rod((-10.97,0,3.18),(-10.97,1.809,3.18),.148,JADE,WOOD,n=11)
    m.rod((-11.161,1.594,3.062),(-9.885,1.296,4.08),.109,'899450',WOOD,n=12)
    m.rod((-9.885,1.296,4.08),(-9.885,.056,4.08),.057,'b9e6dd',STREAM,.034,7)



def fern(m,x,y,z,size):
    # Alternating narrow pinnae along arched stems at the wet margins.
    for k in range(7):
        a=k*2.4+m.rand(-.14,.14)
        u=V((cos(a),0,sin(a)))
        v=V((-sin(a),0,cos(a)))
        s=size*m.rand(.61,1.15)
        c=m.pick(['476629','6a8c34','83a63d','365d2c'])
        def point(t):
            return V((x,y,z))+s*(u*t+UP*(t*(1.42+.21*cos(a))-t*t*.993))
        for j in range(6):
            t=(j+1)/6
            p=point(t)
            if j in (0,3):
                prev=point(0 if j==0 else .5)
                nxt=point(.5 if j==0 else 1)
                m.quad(prev-v*.011,prev+v*.011,nxt+v*.008,nxt-v*.008,c,PAINT,True)
            for side in [-1,1]:
                tip=p+s*(u*.165+v*side*(.036+.163*sin(pi*t))+UP*(.133-.183*t))
                mid=p.lerp(tip,.47)+UP*.04
                m.quad(p,mid+u*.046,tip,mid-u*.046,c,PAINT,True)


def understorey(m):
    for x,z,s in [(-5.49,3.022,.72),(-4.51,4.946,.91),(-4.61,6.29,.48),(-11.1,3.61,.64),
                  (-10.486,1.303,.878),(-3.886,.847,.582),(-1.513,.74,.56),(-2.65,2.116,.51),
                  (1.77,.26,.61),(2.273,.554,.39),(9.847,.976,.749),(11.43,3.142,1.041),
                  (9.456,3.043,.515),(-1.74,-4.251,.988),(7.047,6.314,1.153),(8.16,5.87,.66)]:
        fern(m,x,0,z,s)
    for i in range(113):
        a=i*2.4
        r=m.rand(12.3,19.4)
        x,z=r*sin(a),r*cos(a)-1.6
        if abs(x)<12.08 and -8.18<z<9.62:continue
        for j in range(4):
            u=j*2.4+a
            p=V((x+m.rand(-.61,.61),0,z+m.rand(-.51,.53)))
            d=V((cos(u),m.rand(.4,1.4),sin(u)))*m.rand(.7,1.46)
            w=V((-sin(u),.25,cos(u)))*.83
            sheet(m,[p-w,p+w,p+d+w,p+d-w],[(0,1,2),(0,2,3)],m.pick(['6a8734','467531','49642c']),93,
                  [(j,1),(j+1,1),(j+1,0),(j,0)])



def garden(m):
    m.box(0,-.37,0,63,.738,63,'5b7536',MOSS)
    # A forked, weathered approach with irregular dressed flagstones.
    for j in range(28):
        z=11.8-j*.827
        x=1.104+1.142*sin(z*.346)-.595
        if z<-4:x=-.41
        for s in [-1,1]:
            a=x+s*.635
            if (a>1.45 and z<1.42) or (z<.91 and abs(a+.8)<.68):continue
            board(m,a,.006,z,1.243,m.rand(.068,.112),.797,m.pick(['898881','797c71','9b9687','73766c']),PAVER,.037,.124)
    for j in range(6):
        for k in range(2):
            board(m,2.849+j*1.012,.007,2.389+k*.918, .993,.11,.879,m.pick(['737970','969283']),PAVER,.033,.116)
    for i in range(8):
        rock(m,-6.792+i*.692,.009,1.779+.157*sin(i),.461,.096,.444,'89877b')
    for i in range(480):
        x,z=m.rand(-12.5,12.5),m.rand(-9,10)
        if -10.42<x<-3.34 and -5.12<z<.792 or 1.64<x<11.53 and -6.91<z<2.08:continue
        if ((x+8.04)/4.41)**2+((z-5.666)/3.62)**2<1:continue
        if abs(x-(1.104+1.142*sin(z*.346)-.595))<1.55 or (2<x<8.76 and 1.8<z<4):
            a=m.rand(0,tau)
            m.leaf((x,.07,z),(x+.284*cos(a),.077,z+.284*sin(a)),.033,m.pick(['cda64c','967537','697432']))
        elif (z>4 and x>4.31) or abs(x)>10.96 or z<-3 or (x<-1.17 and z<2.3):
            r=m.rand(.17,.654)
            if i%4==0:
                rock(m,x,0,z,r,m.rand(.41,1.36)*r,r*.77,'656854')
                continue
            for j in range(8):
                a=j*2.4
                m.leaf((x,0,z),(x+r*cos(a),r*m.rand(.47,1.64),z+r*sin(a)),r*.117,m.pick(['56772c','75933e','31562c','688335']))
    for i in range(138):
        a=i*2.4
        d=m.rand(12.8,20.37)
        x,z=d*sin(a),d*cos(a)-1.6
        if abs(x)<12.7 and z<9.62 and z>-8.61:continue
        r=m.rand(.209,1.228)
        rock(m,x,0,z,r,.646*r,r*.81,m.pick(['50664b','4f5845','445541']))


def compose(m):
    m.body=m.body[:0]
    forest(m)
    sanctuary(m)
    belfry(m)
    offerings(m)
    garden(m)
    pool(m)
    understorey(m)
    # Shafts of light pick out young bamboo along the path and water.
    for x,z,size in [(-11.91,2.14,1.7),(-10.39,1.27,.79),(-11.91,6.67,1.39),
                     (11.97,1.25,1.8),(12.19,4.57,1.42),(10.42,5.77,.93),
                     (-2.36,-4.16,1.34),(-2.84,-1.84,.86),(1.03,-6.21,.93),
                     (-4.31,3.97,.69),(-5.19,7.32,.54),(7.31,5.8,.58),(9.78,6.12,.67)]:
        for i in range(7):
            a=i*2.4
            base=V((x+.24*cos(a),.01,z+.28*sin(a)))
            end=base+size*V((.39*cos(a),m.rand(.47,.92),.39*sin(a)))
            m.rod(base,end,.018,'48612e',PAINT,.009,4)
            for j in range(2):
                u=a+1.82*j
                p=base.lerp(end,1-.39*j)
                w=size*V((-.12*sin(u),.27,.12*cos(u)))
                tip=p+size*V((cos(u),.06+.27*j,sin(u)))*m.rand(.73,1.02)
                k=m.rng.randrange(4)
                sheet(m,[p-w,tip-w,tip+w,p+w],[(0,1,2),(0,2,3)],m.pick(['7ea838','99b844','7eab54','638634']),93,
                      [(k,1),(k+1,1),(k+1,0),(k,0)])
    m.sheets=np.concatenate([row for row in m.rows if row[0,0,10]==SMOKE])
    m.rows=[row for row in m.rows if row[0,0,10]!=SMOKE]

