"""High plateau field observatory. Project world coordinates are Y up."""
from .model import *
from .props import board
from .deep import chain, disc, group, label, rim
from .projection import place

TURF, _, ROCK, LIME, ROOF, SOLAR, DOME, WINDOW, SIGN, SOCK = range(78,88)
BLADE, FIELD, GAUGE, PAD, READOUT, SIGNAL, VANE, BLOOM = range(88,96)
RUST, RED, SLATE, BLUE = 'b44925','ed4720','314251','19526a'
STEEL, ALLOY, WHITE, BLACK = '778592','b9c3c7','efe9d6','192431'
CEDAR, GOLD = 'b9662f','f0ae3e'
V=Vector


def terrain_y(x,z):
    r=sqrt(x*x+z*z)
    rise=min(1,max(0,(r-12.8)*.204))
    return rise*rise*(.56*sin(x*.51+z*.37)+.36*cos(z*.69)+.175*sin(x*1.19-z*.31)+.24-.132*max(0,r-20))


def outcrop(m,x,z,r,h):
    sides=7
    seed=m.rand(-pi,pi)
    v=[];idx=[]
    y=terrain_y(x,z)-.143*r
    for j,(sy,w) in enumerate([(-.71,.86),(.25,1),(.81,.723),(1,.34)]):
        for i in range(sides):
            a=tau*i/sides+seed+.134*j
            d=w*r*m.rand(.806,1.23)
            v.append((x+cos(a)*d+.17*r*sy,y+h*(sy+m.rand(-.11,.09)),z-.79*d*sin(a)))
            if j:
                k,l=j*sides+i,j*sides+(i+1)%sides
                idx.extend([[k-sides,l-sides,l],[k-sides,l,k]])
    for i in range(1,sides-1):
        idx.append([21,21+i,22+i])
    m.mesh(v,idx,m.pick(['736757','8a8173','615e59','9d9483']),ROCK)


def plateau(m):
    # Unbroken mesh to the distant ridge, level rock shelf under all footings.
    v=[(0,0,0)];idx=[]
    n=122
    for j in range(1,46):
        r=j*.674
        for i in range(n):
            a=i*tau/n
            x,z=sin(a)*r,cos(a)*r
            v.append((x,terrain_y(x,z),z))
            k,l=1+(j-1)*n+i,1+(j-1)*n+(i+1)%n
            if j==1:
                idx.append([0,k,l])
            else:
                idx.extend([[k-n,k,l],[k-n,l,l-n]])
    m.mesh(v,idx,'909044',TURF)
    for i in range(64):
        a,r=m.rand(0,tau),m.rand(15.2,25.2)
        x,z=sin(a)*r,cos(a)*r
        for _ in range(m.rng.randint(2,6)):
            d=m.rand(.19,1.37)
            outcrop(m,x+m.rand(-1.6,1.6),z+m.rand(-1.6,1.6),d,d*m.rand(.51,1.13))
    for x,z,r in [(-11,-1.2,1.27),(-9.8,5,.671),(10.74,5.38,.94),(9.68,.16,.53),
                  (2,-8.8,.64),(-2,-8.9,.95),(-8.5,8.7,.51),(10.47,-5.2,.94),(-11.17,-6.3,.78)]:
        outcrop(m,x,z,r,r*.78)
        for _ in range(9):
            d=m.rand(.07,.41)
            outcrop(m,x+m.rand(-1.14,1.14),z+m.rand(-.92,.92),d,d*.73)
    # Individual bent grass blades and wildflowers, with denser patches by the rocks.
    for i in range(1180):
        a,r=m.rand(0,tau),m.rand(6.5,22)
        x,z=sin(a)*r,cos(a)*r
        if abs(x)<9.37 and -7.6<z<7.86 or -7<x<-4 and z>0:continue
        y=terrain_y(x,z)-.071
        h=m.rand(.154,.557)
        verts=[];tris=[]
        for j in range(5):
            t=m.rand(0,tau)
            b=V((x+.21*sin(t),y,z+.21*cos(t)))
            offset=V((.137*sin(t),h*m.rand(.65,1.3),.138*cos(t)))
            tip=b+offset+V((.165,0,0))
            mid=b+.71*offset
            w=V((.049*cos(t),0,-.049*sin(t)))
            k=len(verts)
            verts.extend([tuple(p) for p in (b-w,b+w,mid+w*.52,mid-w*.52,tip)])
            for q in [[0,1,2],[0,2,3],[3,2,4]]:
                tri=[k+u for u in q]
                tris.extend([tri,tri[::-1]])
        m.mesh(verts,tris,m.pick(['939733','bca440','818939','c7b461','647931']),BLADE)
        if r<14 and i%4==0:
            dye=m.pick(['ffc027','fff6c8','786bd4','eab6eb'])
            for j in range(3):
                dx,dz=m.rand(-.21,.21),m.rand(-.21,.21)
                p=(x+dx,y+h+.071*j,z+dz)
                m.rod((x,y,z),p,.012,'61722a',BLADE,n=4)
                m.ball(*p,.091,.069,.088,dye,BLOOM,6)
    for j in range(8):
        x,z=-5.51+.11*sin(j),-.54+j*.751
        board(m,x,.012,z,1.94+m.rand(-.065,.07),.097,.709,'ab9d87',STONE,.036)
    for j in range(125):
        x,z=m.rand(-11.7,11.7),m.rand(-9,9)
        if abs(x+5.51)<1.07 and z<5.34:continue
        r=m.rand(.038,.128)
        m.ball(x,.01,z,r,r*.45,r*.78,m.pick(['a99572','796b53','bbb8ad']),STONE,6)


def window(m,x,y,z,w,h):
    m.box(x,y,z,w+.29,h+.24,.14,NUT,WOOD)
    m.box(x,y,z+.071,w+.098,h+.107,.11,WHITE,METAL)
    label(m,x,y,z+.13,w,h,WINDOW)
    m.frame(x,y,z+.142,w+.037,h+.038,SLATE,.047,METAL)
    m.box(x,y+.231,z+.169,w,.047,.076,SLATE,METAL)
    for s in [-1,1]:
        m.box(x+s*w*.199,y,z+.166,.049,h,.076,SLATE,METAL)
        m.box(x+s*.32*w,y+.005,z+.173,w*.205,.028,.021,ALLOY,METAL)
    board(m,x,y-h*.5-.132,z+.066,w+.45,.105,.44,CEDAR)
    m.box(x,y+h*.5+.117,z+.076,w+.38,.134,.31,RUST,METAL)


def house(m):
    # Reinforced dry-stone plinth, continuous shell and a raised threshold.
    cx,cz=-5.53,-4.39
    board(m,cx,.249,cz,8.31,.564,5.609,'746f65',STONE,.055)
    for j in range(3):
        board(m,cx,.088+j*.088,-.79-.267*(2-j),2.39-j*.123,.176*(j+1),.766,'a29a8a',STONE)
    m.box(cx,2.092,cz,7.72,3.17,5.2,'f6e6c9',LIME)
    for j in range(4):
        k=len(m.rows)
        w=7.72 if j%2==0 else 5.2
        m.box(0,.692,.019,w,.371,.101,'847868',STONE)
        for x in [-w*.5+.08,w*.5-.08]:
            m.box(x,2.271,.04,.155,2.92,.116,CEDAR,WOOD)
        for y,h,c in [(.921,.076,SLATE),(3.214,.105,RUST),(3.351,.027,RED),(3.483,.207,NUT)]:
            m.box(0,y,.067,w,h,.089,c,METAL if c!=NUT else WOOD)
        for row in range(2):
            num=9 if j%2==0 else 6
            for i in range(num):
                x=w*((i+.5)/num-.5)
                m.box(x,.142+row*.225,.167,w/num-.023,.208,.123,m.pick(['74675d','938378','aa9f89']),ROCK)
        if j in [0,2]:
            for x in [-2.32,2.32]:
                window(m,x,2.076,.089,1.831,1.328)
        if j==0:
            m.box(0,1.824,.112,1.731,2.647,.244,RUST,METAL)
            m.box(0,1.803,.244,1.481,2.551,.089,SLATE,METAL)
            m.box(0,1.781,.304,1.319,2.428,.085,BLUE,WOOD)
            m.frame(0,2.277,.375,1.019,.846,ALLOY,.053,METAL)
            label(m,0,2.277,.363,.995,.816,WINDOW)
            for i in range(7):
                m.box(-.548+i*.181,1.191,.352,.023,1.101,.019,SLATE)
            m.box(0,.743,.378,1.243,.239,.041,STEEL,METAL)
            m.box(.477,1.581,.39,.14,.399,.069,BLACK)
            m.rod((.238,1.616,.464),(.507,1.616,.464),.032,ALLOY)
            m.box(0,3.179,.38,2.211,.118,.855,SLATE,METAL)
            for x in [-.885,.885]:
                m.rod((x,2.798,.13),(x,3.128,.716),.038,IRON)
            m.box(0,3.081,.679,.729,.064,.116,IVORY,LIGHT)
            m.box(1.054,1.792,.176,.249,.418,.21,SLATE,METAL)
            disc(m,1.054,1.879,.29,.054,.036,'7cffff',LIGHT)
            m.box(0,3.223,.896,2.198,.462,.113,SLATE,METAL)
            label(m,0,3.223,.961,2.152,.402,SIGN)
        elif j==2:
            # Electrical cabinet and compressor with protected fan.
            board(m,0,1.573,.316,1.68,1.119,.602,WHITE,METAL)
            disc(m,-.216,1.578,.624,.46,.061,SLATE)
            for a in range(6):
                rim(m,-.216,1.578,.664,.079+a*.072,.012,ALLOY,n=18)
            for a in range(8):
                m.rod((-.216,1.578,.676),(-.216+.46*cos(a*pi/4),1.578+.46*sin(a*pi/4),.676),.012,ALLOY,n=4)
            for h in range(10):
                m.box(.493,1.297+.069*h,.62,.427,.033,.047,STEEL,METAL)
            chain(m,[(.747,1.56,.23),(1.19,1.56,.23),(1.19,3.6,.23)],.054,ALLOY)
        else:
            window(m,-.857,2.104,.103,1.97,1.31)
            m.box(1.224,1.95,.095,1.077,1.511,.161,SLATE,METAL)
            for i in range(13):
                m.box(1.224,1.314+.106*i,.206,.986,.048,.149,ALLOY,METAL)
        a=j*pi*.5
        place(m,k,(cx+sin(a)*(3.86 if j%2 else 2.6),0,cz+cos(a)*(3.86 if j%2 else 2.6)),
              (cos(a),0,-sin(a)),(0,1,0),(sin(a),0,cos(a)))
    # Two standing-seam roof pitches close on a high ridge. No exposed gap on the gables.
    for s in [-1,1]:
        for dx in [-3.855,3.855]:
            m.mesh([(cx+dx,3.49,cz+s*2.61),(cx+dx,3.49,cz),(cx+dx,4.316,cz)],[[0,1,2],[2,1,0]],CEDAR,WOOD)
        k=len(m.rows)
        m.box(0,0,0,8.562,.206,3.272,SLATE,ROOF)
        for j in range(20):
            m.box(-4.192+j*.441,.123,0,.042,.086,3.284,STEEL,METAL)
        m.box(0,-.027,s*1.63,8.671,.244,.115,IRON,METAL)
        m.box(0,-.084,s*1.701,8.686,.073,.065,RUST,METAL)
        for x in [-4.295,4.295]:
            m.box(x,0,0,.116,.234,3.341,STEEL,METAL)
        for i in range(15):
            m.box(-3.93+.561*i,-.166,s*1.28,.125,.136,.63,CEDAR,WOOD)
        a=.236*s
        place(m,k,(cx,3.99,cz+1.574*s),(1,0,0),(0,cos(a),sin(a)),(0,-sin(a),cos(a)))
        m.rod((cx-4.29,3.52,cz+s*3.246),(cx+4.29,3.52,cz+s*3.246),.086,STEEL)
        dx=cx+3.712*s
        chain(m,[(dx,3.539,cz+s*3.246),(dx,3.19,cz+s*2.83),(dx,.344,cz+s*2.83),
                 (dx,.159,cz+s*3.124)],.078,STEEL,n=10)
        for h in [.906,2.86]:
            m.rod((dx,h,cz+s*2.631),(dx,h,cz+s*2.836),.122,IRON)
    m.rod((cx-4.34,4.413,cz),(cx+4.34,4.413,cz),.135,STEEL)
    for x in [-8.89,-7.034,-5.32]:
        m.rod((x,3.94,-3.012),(x,4.35,-3.012),.062,ALLOY)
    k=len(m.rows)
    for x in [-1.291,0,1.291]:
        m.box(x,0,0,1.27,.112,2.232,ALLOY,METAL)
        m.quad((x-.597,.06,1.068),(x+.597,.06,1.068),(x+.597,.06,-1.068),(x-.597,.06,-1.068),BLUE,SOLAR)
    place(m,k,(-7.041,4.331,-2.993),(1,0,0),(0,.9285,.3714),(0,-.3714,.9285))
    # Segmented optical radome on an annular service flange.
    x,z=-3.527,-4.563
    m.lathe(x,4.447,z,[(-.701,1.256),(.048,1.256),(.102,1.33),(.197,1.33),(.201,0)],SLATE,METAL,36)
    m.lathe(x,4.673,z,[(-.034,1.281),(.118,1.281),(.132,1.206)],WHITE,METAL,36)
    m.lathe(x,4.79,z,[(1.168*sin(i*pi/24),1.21*cos(i*pi/24)) for i in range(13)],'8eabb5',DOME,36)
    for j in range(12):
        a=j*pi/6
        chain(m,[(x+1.222*cos(a)*cos(t*pi/20),4.79+1.182*sin(t*pi/20),
                  z+1.222*sin(a)*cos(t*pi/20)) for t in range(11)],.026,ALLOY,n=5)
    m.rod((x,5.94,z),(x,6.041,z),.192,ALLOY,n=20)
    m.rod((-8.94,3.871,-5.611),(-8.94,6.461,-5.611),.054,STEEL)
    for i in range(4):
        h=5.34+.32*i
        m.rod((-9.821+i*.116,h,-5.611),(-8.059-i*.116,h,-5.611),.034,ALLOY)
    m.cable((-8.94,5.67,-5.611),(-7.719,4.01,-6.021),.443,.019)


def tower(m):
    x,z=7.681,-4.271
    feet=[(-1,-1),(1,-1),(1,1),(-1,1)]
    def foot(j,h):
        a,b=feet[j%4]
        return x+a*(1.429-.097*h),h,z+b*(1.429-.097*h)
    for j in range(4):
        a,_,b=foot(j,.21)
        board(m,a,.169,b,.829,.39,.83,'a39a88',STONE,.056)
        m.box(a,.384,b,.572,.057,.578,SLATE,METAL)
        for dx in [-.196,.196]:
            for dz in [-.196,.196]:
                m.rod((a+dx,.38,b+dz),(a+dx,.462,b+dz),.039,ALLOY,n=6)
        for i in range(5):
            h=.39+i*1.367
            c=RED if i in (1,3) else WHITE
            m.rod(foot(j,h),foot(j,h+1.367),.069,c,n=8)
            m.rod(foot(j,h),foot(j+1,h+1.367),.034,STEEL,n=6)
            m.rod(foot(j+1,h),foot(j,h+1.367),.034,ALLOY,n=6)
            m.rod(foot(j,h+1.367),foot(j+1,h+1.367),.045,c,n=6)
            m.rod(foot(j,h),foot(j,h+.135),.086,SLATE,n=8)
        # Tensioned stays, with a shackle, turnbuckle and anchor clear of the path.
        u,v=feet[j]
        end=V((x+u*4.322,.244,z+v*3.71))
        board(m,end.x,.094,end.z,.654,.268,.63,'9a9181',STONE)
        d=(V(foot(j,5.858))-end).normalized()
        m.rod(end,foot(j,5.858),.019,SLATE,n=5)
        for t,c,r,l in [(0,IRON,.046,.38),(.389,RED,.071,.41),(.849,ALLOY,.049,.16)]:
            m.rod(end+t*d,end+(t+l)*d,r,c,n=7)
    for s in [-1,1]:
        m.rod((x+.319*s,.031,z+1.74),(x+.319*s,7.411,z+1.099),.046,RED,n=8)
        for h in [1.19,3.86,6.52]:
            m.rod((x+.319*s,h,z+1.74-h*.087),(x+.319*s,h,z+1.429-h*.097),.044,STEEL)
    for i in range(20):
        h=.32+.348*i
        m.rod((x-.32,h,z+1.74-h*.087),(x+.32,h,z+1.74-h*.087),.033,ALLOY,n=7)
    m.box(x,7.256,z,2.674,.149,2.263,SLATE,METAL)
    for i in range(22):
        m.box(x-1.285+i*.122,7.35,z,.076,.042,2.237,ALLOY,METAL)
    rails=[(-.401,1.108),(-1.309,1.108),(-1.309,-1.108),(1.309,-1.108),(1.309,1.108),(.401,1.108)]
    for a,b in rails:
        m.rod((x+a,7.281,z+b),(x+a,8.054,z+b),.036,RED)
    for h in [7.632,8.049]:
        chain(m,[(x+a,h,z+b) for a,b in rails],.036,RED if h>8 else WHITE,n=7)
    # Three hollow cup rotors. The back of each cup points along the tangent.
    xc=x-.554
    m.rod((xc,7.355,z),(xc,8.956,z),.067,ALLOY)
    m.rod((xc,8.04,z),(xc,8.49,z),.124,WHITE)
    k=len(m.rows)
    m.lathe(xc,8.92,z,[(-.169,.115),(.089,.144),(.188,.077),(.191,0)],SLATE,METAL)
    for j in range(3):
        a=tau*j/3
        m.rod((xc,8.92,z),(xc+.869*cos(a),8.92,z-.869*sin(a)),.039,SLATE)
        start=len(m.rows)
        for r,c in [(.246,SLATE),(.221,BLACK)]:
            m.lathe(0,0,0,[(r*sin(i*pi/12),r*cos(i*pi/12)) for i in range(7)],c,METAL,16)
            if c==BLACK:
                m.rows[-1]=m.rows[-1][:,::-1].copy()
        lip=len(m.rows)
        rim(m,0,0,0,.236,.019,ALLOY,n=16)
        place(m,lip,(0,0,0),(1,0,0),(0,0,-1),(0,1,0))
        place(m,start,(xc+.965*cos(a),8.92,z-.965*sin(a)),(cos(a),0,-sin(a)),
              (sin(a),0,cos(a)),(0,-1,0))
    group(m,k,50)
    vx=x+.819
    m.rod((vx,7.336,z),(vx,8.519,z),.045,ALLOY)
    k=len(m.rows)
    m.rod((vx-.576,8.471,z),(vx+.743,8.471,z),.028,IRON)
    m.rod((vx-.49,8.471,z),(vx-.813,8.471,z),.118,RED,METAL,.004)
    m.quad((vx+.32,8.33,z),(vx+.887,8.201,z),(vx+.887,8.786,z),(vx+.32,8.589,z),RED,VANE,True)
    group(m,k,51)
    m.rod((x+1.29,8.04,z-1.08),(x+1.29,8.234,z-1.08),.081,SLATE)
    m.ball(x+1.29,8.309,z-1.08,.118,.162,.118,'ff4210',SIGNAL)
    chain(m,[(x-1.378,.187,z+.53),(x-.81,7.119,z+.57),(xc,7.183,z)],.032,BLACK)
    board(m,x-1.24,2.121,z+.235,.764,1.151,.691,WHITE,METAL)
    m.box(x-1.24,2.21,z+.618,.582,.34,.074,BLUE,METAL)
    label(m,x-1.24,2.21,z+.663,.529,.31,READOUT)
    # Louvered instrument shelter on its own feet, away from the mast.
    sx,sz=5.329,-1.681
    for dx in [-.499,.499]:
        for dz in [-.39,.39]:
            m.box(sx+dx,1.14,sz+dz,.067,2.291,.076,WHITE,METAL)
            m.box(sx+dx,.079,sz+dz,.19,.158,.187,STEEL,METAL)
    m.box(sx,1.649,sz,.949,.943,.729,SLATE)
    for i in range(9):
        m.box(sx,1.237+.112*i,sz,1.2,.056,.929,WHITE,METAL)
    for h in [1.128,2.231,2.357]:
        board(m,sx,h,sz,1.451,.089,1.157,WHITE,METAL)
    m.box(sx,1.633,sz+.504,.09,.235,.086,STEEL,METAL)
    # Caged service light on the ladder, below the platform.
    m.rod((x+.78,3.15,z+1.13),(x+.78,3.15,z+1.56),.057,STEEL)
    m.box(x+.78,3.16,z+1.588,.492,.288,.191,SLATE,METAL)
    m.box(x+.78,3.092,z+1.701,.378,.123,.066,IVORY,LIGHT)
    for i in range(4):
        m.box(x+.639+i*.094,3.094,z+1.752,.023,.162,.021,STEEL,METAL)
    # Tipping bucket gauge.
    m.rod((10.295,0,-2.43),(10.295,1.216,-2.43),.059,STEEL)
    m.lathe(10.295,1.123,-2.43,[(-.06,.214),(.071,.319),(.892,.319),(.932,.351),(.934,.3),(.728,.152)],WHITE,METAL,24)
    m.rod((10.295,1.872,-2.43),(10.295,1.907,-2.43),.237,SLATE,n=20)


def windsock(m):
    x,z=1.039,-3.71
    board(m,x,.116,z,.856,.297,.86,'958e81',STONE)
    m.rod((x,.216,z),(x,6.76,z),.082,STEEL,METAL,.054)
    for h in [.268,2.6,5.58,6.51]:
        m.rod((x,h,z),(x,h+.12,z),.11,RED)
    m.ball(x,6.82,z,.117,.13,.117,GOLD,METAL)
    k=len(m.rows)
    for i in range(6):
        t=i*tau/6
        m.rod((x,6.36,z),(x+.52,6.36+.44*cos(t),z+.44*sin(t)),.014,IRON,n=4)
    start=len(m.rows)
    rim(m,0,0,0,.449,.026,ALLOY)
    place(m,start,(x+.52,6.36,z),(0,1,0),(0,0,1),(1,0,0))
    group(m,k,52)
    # Flexible tapered sleeve; the first ring stays fixed to the swivel.
    k=len(m.rows)
    for i in range(30):
        for j in range(18):
            def cloth(q,l):
                t,a=q/30,l*tau/18
                r=(.443-.302*t)*(1+.038*sin(a*5+t*8))
                return (x+.52+3.12*t,6.36+r*cos(a),z+r*sin(a))
            m.quad(cloth(i,j),cloth(i,j+1),cloth(i+1,j+1),cloth(i+1,j),
                   RED if i//6%2==0 else WHITE,SOCK,True)
    group(m,k,53)


def field_office(m):
    # Compact cross-braced cedar worktable and an open waterproof field log.
    x,z=-.88,2.168
    for s in [-1,1]:
        for b in [-1,1]:
            a,v=x+1.386*s,z+.593*b
            m.rod((a+.103*s,.035,v+.119*b),(a,1.273,v),.073,SLATE)
            m.rod((a+.103*s,0,v+.119*b),(a+.103*s,.126,v+.119*b),.104,BLACK)
        m.rod((x+1.43*s,.476,z-.69),(x+1.43*s,.476,z+.69),.057,SLATE)
        m.rod((x+1.43*s,.476,z-.69),(x-1.4*s,1.13,z-.589),.034,SLATE)
        m.box(x,1.103,z+.623*s,3.071,.186,.14,NUT,WOOD)
    for i in range(5):
        board(m,x,1.259,z-.676+i*.338,3.558,.162,.329,CEDAR)
    board(m,x+.244,1.367,z+.146,1.654,.052,1.205,'754123',WOOD)
    for dx in [-.398,.398]:
        board(m,x+.244+dx,1.435,z+.146,.766,.091,1.123,'eadaaf',PAINT)
        a=x+.244+dx
        m.quad((a-.372,1.483,z+.69),(a+.372,1.483,z+.69),(a+.372,1.483,z-.4),(a-.372,1.483,z-.4),WHITE,PAD)
    for i in range(10):
        m.rod((x+.172,1.494,z-.348+.105*i),(x+.319,1.494,z-.348+.105*i),.014,BLACK,n=5)
    m.rod((x+.835,1.511,z+.62),(x+.666,1.511,z-.182),.029,GOLD,n=6)
    m.rod((x+.666,1.511,z-.182),(x+.645,1.511,z-.277),.029,NUT,METAL,.002,n=6)
    # Instrument console, analogue barometer, thermos and cup.
    a=x-1.097
    board(m,a,1.604,z-.181,.929,.524,.635,BLUE,METAL,.051)
    disc(m,a-.184,1.626,z+.161,.197,.076,ALLOY)
    label(m,a-.184,1.626,z+.204,.357,.357,GAUGE)
    label(m,a+.216,1.696,z+.151,.368,.192,READOUT)
    for i in range(3):
        disc(m,a+.084+.132*i,1.474,z+.162,.043,.076,RED if i==0 else WHITE)
    m.rod((a-.33,1.84,z-.28),(a-.39,2.313,z-.281),.022,BLACK)
    a=x+1.344
    for h,r,d,c in [(1.334,.158,.066,STEEL),(1.4,.161,.532,RUST),(1.932,.142,.089,ALLOY),(2.021,.16,.127,BLACK)]:
        m.rod((a,h,z-.447),(a,h+d,z-.447),r,c,n=18)
    m.lathe(a,1.339,z+.31,[(0,.112),(.26,.156),(.268,.16),(.268,.134),(.021,.092)],WHITE,METAL,16)
    rim(m,a+.158,1.482,z+.31,.091,.023,WHITE,n=14)
    m.rod((a,1.56,z+.31),(a,1.573,z+.31),.134,'432311')
    # Goose-neck desk lamp bolted to the far edge of the work surface.
    a,b=x-.488,z-.707
    m.rod((a,1.33,b),(a,1.402,b),.144,SLATE)
    chain(m,[(a,1.394,b),(a,2.182,b),(a+.148,2.356,b+.053),
             (a+.439,2.386,b+.171),(a+.493,2.31,b+.221)],.036,STEEL,n=8)
    m.lathe(a+.493,2.123,b+.221,[(0,.218),(.041,.219),(.187,.109),(.212,0)],'c74817',METAL,20)
    m.rod((a+.493,2.109,b+.221),(a+.493,2.134,b+.221),.209,IVORY,LIGHT,n=16)
    m.ball(a+.493,2.097,b+.221,.088,.063,.088,IVORY,LIGHT)
    # Stool and bench share the original three pet seats.
    for i in range(4):
        a=i*pi/2
        m.rod((1.306+.396*cos(a),0,3.472+.396*sin(a)),(1.306+.274*cos(a),.893,3.472+.274*sin(a)),.049,IRON)
    m.rod((1.306,.789,3.472),(1.306,.932,3.472),.484,CEDAR,WOOD,n=28)
    bx,bz=4.082,3.318
    for s in [-1,1]:
        a=bx+1.583*s
        for t in [-1,1]:
            m.rod((a,.011,bz+.568*t),(a,.841,bz+.416*t),.077,SLATE)
            m.box(a,.048,bz+.568*t,.297,.096,.236,IRON,METAL)
        m.rod((a,.749,bz-.628),(a,.749,bz+.588),.088,SLATE)
        m.rod((a,.701,bz-.565),(a,1.967,bz-.811),.071,SLATE)
        m.rod((a,.792,bz+.391),(a,1.253,bz+.391),.058,SLATE)
        board(m,a,1.293,bz-.048,.167,.112,1.057,CEDAR)
    for i in range(4):
        board(m,bx,.904,bz-.482+.301*i,3.847,.152,.287,'ae5624',WOOD,.036)
        y,h=1.176+i*.247,bz-.544-i*.052
        board(m,bx,y,h,3.84,.217,.132,CEDAR)
        for s in [-1,1]:
            disc(m,bx+1.584*s,y,h+.076,.034,.022,ALLOY,n=8)


def compose(m):
    m.body=m.body[:0]
    m.sheets=m.sheets[:0]
    plateau(m)
    house(m)
    tower(m)
    windsock(m)
    field_office(m)
    chain(m,[(-1.691,.157,-4.757),(-.42,.074,-5.13),(1.216,.074,-5.336),
             (4.688,.074,-5.084),(6.399,.233,-5.569)],.059,BLACK,n=8)

