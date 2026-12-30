"""Cloud clipper. Y up, walking surface at zero. Keep the original helm interactions."""
from .model import (pi, tau, sin, cos, sqrt, np, METAL, LIGHT, WOOD, PAINT, GLASS,
                    BRASS, IRON, NUT, OAK, IVORY)

DECK, ENVELOPE, ENGINE, HULL, CANVAS, COPPER = range(80,86)
TEAL, GILT, WINE, EBONY = '175057','e4af62','a4392d','31201e'
Z = 2.4
CY = 12.85


def torus(m, center, r, tube, col, axis='z', kind=METAL, n=36):
    pts, faces = [], []
    for i in range(n):
        a = tau*i/n
        for j in range(6):
            b = tau*j/6
            u, v, w = (r+tube*cos(b))*cos(a), (r+tube*cos(b))*sin(a), tube*sin(b)
            offset = (u,v,w) if axis=='z' else (w,u,v) if axis=='x' else (v,w,u)
            pts.append(tuple(a+b for a,b in zip(center,offset)))
            k, l = 6*i+j, 6*i+(j+1)%6
            h = n*6
            faces.extend([(k,(k+6)%h,l), (l,(k+6)%h,(l+6)%h)])
    m.mesh(pts,faces,col,kind)


def rim(i,scale=1.,y=0.):
    def curve(t):
        return (1 if t>0 else -1)*abs(t)**.41
    a = tau*i/128
    return (13.44*scale*curve(cos(a)), y, Z+8.61*scale*curve(sin(a)))


def gondola(m):
    # Closed hull, broad deck with rounded ends. The raised brass rubbing rails
    # project beyond the planking instead of being painted on the gunwale.
    for i in range(128):
        m.mesh([(0,0,Z),rim(i+1),rim(i)],[(0,1,2)],'a06032',DECK)
    prev = [rim(i) for i in range(128)]
    for y,s,dye,finish in [
        (-.09,1.002,'dab065',METAL),(-.18,1.001,NUT,WOOD),(-.27,1.004,BRASS,METAL),
        (-.38,1.,EBONY,WOOD),(-1.04,.983,TEAL,HULL),(-1.11,.984,GILT,METAL),
        (-1.21,.979,WINE,PAINT),(-1.29,.972,BRASS,METAL),(-1.76,.929,NUT,WOOD),
        (-2.24,.832,'733621',WOOD),(-2.31,.81,BRASS,METAL),(-2.75,.627,'582d21',WOOD),
        (-3.03,.457,'44261c',WOOD),(-3.17,.22,TEAL,HULL),(-3.19,0.,IRON,METAL)]:
        row = [rim(i,s,y) for i in range(128)]
        for i in range(128):
            m.quad(prev[i-1],prev[i],row[i],row[i-1],dye,finish)
        prev = row
    for side in (-1,1):
        for i in range(-5,6):
            x=2.04*i
            # Clear the sloped planking around the entire porthole rim.
            z=Z+side*8.651*(1-(max(0,abs(x)-.25)/13.4)**4.88)**.205
            m.rod((x,-.696,z-side*.43),(x,-.696,z),.256,GILT,n=18)
            m.rod((x,-.696,z),(x,-.696,z+side*.03),.182,'163345',GLASS,n=18)
    # Removable cargo gate in the foreground. Keep the centre open for the pets.
    for side in (-1,1):
        nodes=[(side*6.1,10.82),(side*8.63,10.64),(side*10.93,10.06),
               (side*12.26,8.84),(side*12.98,6.73),(side*13.18,4.4),(side*13.18,1.88),
               (side*13.15,-.54),(side*12.83,-2.82),(side*11.84,-4.56),
               (side*10.04,-5.56),(side*8.04,-5.94),(side*5.48,-6.04),
               (side*2.74,-6.04),(0,-6.04)]
        def top(i):
            return .87 if i<=3 else 1.36 if i<=9 else 1.87
        for i,(x,z) in enumerate(nodes):
            h=top(i)
            if i<len(nodes)-1 or side==1:
                m.lathe(x,0,z,[(0,.16),(.13,.16),(.2,.103),(h-.15,.072),(h-.09,.12),(h,.1),(h+.04,0)],BRASS,METAL,10)
            if i:
                a,b=nodes[i-1]
                for f in [1.,.5]:
                    if i<5:
                        m.cable((a,f*top(i-1),b),(x,h*f,z),.186,.031,'ae7940')
                    else:
                        m.rod((a,f*top(i-1),b),(x,h*f,z),.073 if f==1 else .032,NUT if f==1 else BRASS,n=7)
    # Inlaid navigational rose.
    for i in range(96):
        def pt(k,r):
            return r*cos(tau*k/96),.013,4.36+r*sin(tau*k/96)
        for r,w in [(2.23,.038),(2.41,.061),(1.76,.025)]:
            m.quad(pt(i,r),pt(i+1,r),pt(i+1,r+w),pt(i,r+w),GILT,METAL)
        m.quad(pt(i,2.24),pt(i+.44,2.24),pt(i+.44,2.33),pt(i,2.33),IVORY if i%4 else EBONY)
        if not i%6:
            for s in [-1,1]:
                m.mesh([pt(i,.03),pt(i+3*s,.54),pt(i,2.18 if i%12==0 else 1.53)],[(0,1,2),(2,1,0)],GILT if s>0 else '193337',METAL)


def airbag(m):
    def point(x,a,bias=0):
        radius=(max(0.,1-(abs(x)/16.85)**2.52))**.53
        return x,CY+(5.17*radius+bias)*sin(a),Z+(5.92*radius+bias)*cos(a)
    # Segmented sailcloth gores, rolled ends and transverse leather straps.
    rings=[16.85*sin((i/72-.5)*pi) for i in range(73)]
    def skin(section,dye,tag,div=72):
        verts=[point(x,tau*j/div,off) for x,off in section for j in range(div)]
        idx=[]
        for k in range(len(section)-1):
            for j in range(div):
                a,b=k*div+j,k*div+(j+1)%div
                idx.extend([(a,a+div,b),(b,a+div,b+div)])
        m.mesh(verts,idx,dye,tag)
    skin([(x,0) for x in rings],'f6ddab',ENVELOPE)
    for side in [-1,1]:
        for x in [4.92,10.55,14.32]:
            x*=side
            skin([(x-.165,.025),(x-.135,.091),(x+.135,.091),(x+.165,.025)],'5c3121',WOOD)
            skin([(x-.031,.097),(x+.031,.097)],GILT,METAL)
            for i in range(12):
                m.ball(*point(x,i*tau/12,.101),.087,.083,.083,GILT,METAL,6)
        m.rod((side*16.43,CY,Z),(side*17.17,CY,Z),1.34,BRASS,METAL,.16,32)
        for s in [-1,1]:
            # Suspension frames carry loads to both sides of each strap.
            for x,z,tx in [(10.04,7.66,10.55),(12.95,4.52,10.55),(12.94,2.94,4.92)]:
                start=(side*x,1.87 if z>7 else 1.36,Z+s*z)
                end=point(side*tx,-pi/2+s*.78,.08)
                m.rod(start,end,.054,'3d231a',WOOD,n=8)
                m.rod((start[0],0,start[2]),start,.128,EBONY,WOOD,n=8)
                for t in [0.,.91]:
                    def pos(f):
                        return tuple((1-f)*a+f*b for a,b in zip(start,end))
                    m.rod(pos(t),pos(t+.088),.098,BRASS,n=8)
                m.ball(*end,.173,.18,.181,BRASS,METAL,8)
        # Fairings around the keel, tether points for the strings of bulbs.
        m.rod((side*11,0,-5.2),(side*11,1.57,-5.2),.102,NUT,WOOD)
        m.rod((side*11,1.48,-5.2),(side*10.55,9.9,-.55),.07,NUT,WOOD)
        m.cable((side*10.79,5.28,-3.11),(0,4.22,-5.98),1.36,.027,EBONY,11,.13)
    m.rod((0,0,-5.98),(0,4.33,-5.98),.067,BRASS)
    m.ball(0,4.36,-5.98,.132,.18,.132,GILT,METAL)
    m.rod((-9.5,8.4,Z),(9.5,8.4,Z),.32,IRON,METAL,n=16)
    # Rudders and stabilisers.
    for dy,dz in [(0,1),(0,-1),(1,0),(-1,0)]:
        def at(x,r):
            return x,CY+dy*r,Z+dz*r
        pts=[at(10.66,2.51),at(16.55,.72),at(18.6,5.5),at(17.4,5.62)]
        m.quad(*pts,WINE,CANVAS,True)
        for i in range(4):
            m.rod(pts[i-1],pts[i],.097,BRASS,n=8)
        m.rod(at(15.03,4.55),at(18.06,4.18),.074,GILT)

def cabin(m):
    # Enamel panels and stained timber framing wrap the wheelhouse.
    for sign in (-1,1):
        z=-2.16+sign*2.25
        for i in range(19):
            x=-11.2+i*.377
            if sign>0 and x>-6.21:
                continue
            m.box(x,1.88,z,.367,2.90,.064,m.pick(['854123','96522c','ab6539','985029']),WOOD)
        for y in [.47,1.216,2.9,3.39]:
            m.box(-7.8,y,z+sign*.045,7.4,.053,.078,GILT if y==.47 else NUT,METAL if y==.47 else WOOD)
        for x in [-11.3,-9.4,-7.8,-6.25,-4.31]:
            m.box(x,1.945,z+sign*.065,.142,3.03,.139,NUT,WOOD)
            for y in [.54,3.27]:
                m.box(x,y,z+sign*.077,.163,.14,.17,BRASS,METAL)
        # Ribbed copper canopy, including the fascia on the aft side.
        for i in range(32):
            def arch(j):
                a=j*pi/32
                return -7.8+3.974*cos(a),3.52+1.17*sin(a),z+sign*.26
            m.rod(arch(i),arch(i+1),.074,BRASS,n=8)
        for i in range(7):
            x=-7.8+(i-3)*.44
            m.box(x,3.86,z+sign*.25,.215,.094,.06,BRASS,METAL)
        for wx in [-10.2,-8.6,-7.0]:
            torus(m,(wx,2.05,z+sign*.144),.502,.084,GILT)
            m.rod((wx,2.05,z),(wx,2.05,z+sign*.154),.433,'457981',GLASS,n=28)
            for j in range(8):
                a=j*pi/4
                m.ball(wx+.499*cos(a),2.05+.499*sin(a),z+sign*.225,.036,.036,.03,IRON,METAL,6)
        for i in range(2):
            x=-7.8+sign*3.65
            z=-3.03+i*1.77
            torus(m,(x,2.06,z),.498,.078,BRASS,'x')
            m.rod((x-sign*.13,2.06,z),(x+sign*.04,2.06,z),.459,'395567',GLASS,n=24)
        for i in range(9):
            x=-7.8+sign*3.63
            m.box(x,.658+i*.326,-2.16,.04,.047,4.4,NUT,WOOD)
    m.box(-5.35,1.723,.235,1.485,2.946,.16,TEAL)
    m.frame(-5.35,1.73,.34,1.411,2.892,BRASS,.066,METAL)
    m.frame(-5.35,.911,.325,1.084,.868,'36736b',.083)
    torus(m,(-5.35,2.33,.34),.389,.055,BRASS)
    m.rod((-5.35,2.33,.315),(-5.35,2.33,.352),.343,'33536a',GLASS,n=28)
    m.rod((-5.79,1.51,.332),(-5.79,1.51,.496),.065,BRASS)
    m.rod((-5.79,1.51,.496),(-5.58,1.51,.496),.048,GILT)
    for x in [-10.9,-6.38]:
        for y in [1.72,2.98]:
            m.rod((x,y,.202),(x,y,.524),.047,BRASS)
        m.lathe(x,2.24,.515,[(0,.112),(.086,.16),(.405,.16),(.57,0)],IRON)
        m.rod((x,2.325,.515),(x,2.66,.515),.174,'ffc471',LIGHT)
        m.rod((x,2.63,.515),(x,2.81,.515),.245,GILT,METAL,.049)
    for x in [-10.24,-8.69,-7.14]:
        m.box(x,1.065,.38,1.39,.356,.528,TEAL)
        m.box(x,1.241,.38,1.44,.047,.57,BRASS,METAL)
        for i in range(3):
            m.plant(x-.42+i*.428,1.071,.42,.39,'613c28',True)
    for x,z,h,r in [(-10,-2.16,5.76,.35),(8,-2.27,4.91,.42)]:
        for y in [h-.776,h-.633,h-.235]:
            torus(m,(x,y,z),r,.051,BRASS,'y',n=20)
        m.lathe(x,h,z,[(-.13,r+.08),(.06,r+.08),(.07,r-.083),(-.12,r-.08)],IRON,METAL)
        for v in [-1,1]:
            m.rod((x+v*r, h,z),(x+v*r,h+.28,z),.033,BRASS)
        m.lathe(x,h+.28,z,[(0,r*1.38),(.187,r*.65),(.226,0)],TEAL,METAL,20)


def fittings(m):
    # Boiler feed pipes, fittings, pressure dial and a copper condenser.
    for side in [-1,1]:
        x=8+side*1.421
        for z in [-.805,-3.63]:
            m.rod((x,.353,z),(x,2.823,z),.107,'bc6330',COPPER)
            for y in [.42,.67,1.867,2.23,2.71]:
                m.rod((x,y,z),(x,y+.081,z),.148,GILT)
            m.rod((x,2.822,z),(x-side*.68,3.27,z),.12,'bc6330',COPPER)
        for y in [.365,2.63]:
            m.rod((x,y,-.81),(x,y,-3.648),.109,BRASS)
    m.lathe(5.827,.04,-2.363,[(0,.392),(.176,.51),(1.763,.51),(1.96,.314),(2.011,0)],'a95228',COPPER,24)
    for h in [.22,.44,1.615,1.793]:
        torus(m,(5.827,h,-2.363),.503,.06,BRASS,'y',n=24)
    m.rod((5.827,1.973,-2.363),(5.827,2.433,-2.363),.11,BRASS)
    m.rod((5.827,2.433,-2.363),(6.42,2.433,-2.363),.11,BRASS)
    torus(m,(8,2.42,-.89),.325,.061,GILT)
    m.rod((8,2.42,-1.),(8,2.42,-.86),.298,IVORY,PAINT,n=32)
    for j in range(15):
        a=-.56+j*.305
        def needle(r):
            return 8+cos(a)*r,2.42+sin(a)*r,-.847
        m.rod(needle(.196 if j%2 else .249),needle(.279),.015,IRON,n=5)
    m.rod((8,2.42,-.829),(8.138,2.582,-.829),.029,WINE)
    # Ship wheel and brass bearings, mounted on the helm aft of the table.
    cx,cy,cz=-.12,1.654,-2.52
    m.lathe(cx,0,cz-.238,[(0,.361),(.13,.351),(.262,.163),(1.669,.12),(1.754,0)],NUT,WOOD)
    torus(m,(cx,cy,cz),.641,.069,'8a4124',kind=WOOD)
    torus(m,(cx,cy,cz+.052),.642,.022,GILT)
    m.rod((cx,cy,cz-.35),(cx,cy,cz+.15),.14,GILT)
    for i in range(8):
        a=i*pi/4
        def spoke(r):
            return cx+r*cos(a),cy+r*sin(a),cz
        m.rod(spoke(.12),spoke(.855),.035,BRASS,n=7)
        m.rod(spoke(.736),spoke(.91),.055,NUT,WOOD,n=7)
        m.ball(*spoke(.926),.052,.052,.052,GILT,METAL,6)
    # A caged observation lamp and the optical tube.
    for x in [2.559,3.14,3.59,3.844]:
        def lens(t):
            return x+t,1.06+(x+t-2.45)*.44,-3.4
        m.rod(lens(0),lens(.061),.147,IRON)
    for side in [-1,1]:
        x=side*9.334
        for j in range(2):
            bx=x-side*j*1.719
            m.lathe(bx,0,5.78,[(0,.611),(.811,.719),(1.632,.607),(1.632,0)],OAK,WOOD,20)
            for h,r in [(.15,.64),(.47,.696),(1.15,.696),(1.495,.64)]:
                m.lathe(bx,h,5.78,[(0,r),(.089,r)],IRON,METAL,20)
            torus(m,(bx,1.632,5.78),.568,.034,GILT,'y',n=20)
        # Lifebuoy on the forward handrail.
        x=side*7.344
        torus(m,(x,.597,10.924),.545,.129,WINE)
        for j in range(4):
            a=j*pi/2
            def wrap(t):
                return x+.545*cos(a+t),.597+.545*sin(a+t),10.924
            m.rod(wrap(-.171),wrap(.171),.14,IVORY,PAINT,n=10)
        m.box(side*10.63,.456,3.737,1.42,.881,1.31,NUT,WOOD)
        for dx in [-.482,.482]:
            m.box(side*10.63+dx,.46,3.737,.089,.924,1.378,BRASS,METAL)


def engines(m):
    # Twin pusher propellers. Each blade is a twisted, tapered ribbon, with a
    # painted tip. Its pivot is shared by all triangles in that propeller.
    for side in [-1,1]:
        z=Z+side*5.73
        for x in [11.1,12.42]:
            m.rod((x,-1.36,z),(x+.7,.38,z),.111,BRASS)
        for a,b,r,tint in [(11.67,13.24,.546,TEAL),(13.2,13.48,.432,BRASS),
                           (13.49,14.16,.15,IRON),(14.03,14.52,.238,GILT)]:
            m.rod((a,.36,z),(b,.36,z),r,tint,n=24)
        m.ball(11.68,.36,z,.45,.538,.538,BRASS,METAL,20)
        for k in range(6):
            torus(m,(11.83+k*.229,.36,z),.547,.044,BRASS if k in [0,5] else IRON,'x',n=16)
        for blade in range(3):
            a=blade*tau/3
            prev=None
            for r,w,x,d in [(.123,.056,.095,0),(.68,.138,.083,0),
                            (1.396,.212,.048,.078),(1.616,.164,.042,.156),(1.692,.05,.031,.19)]:
                edge=[(14.21+s*x,.36+cos(a)*r+sin(a)*(d+s*w),z+sin(a)*r-cos(a)*(d+s*w))
                      for s in [-1,1]]
                if prev:
                    m.quad(*prev,edge[1],edge[0],GILT if r>1.55 else NUT,ENGINE,True)
                    m.rows[-1][:,:,11]=39
                prev=edge
        # Motor cradle and gearbox.
        m.box(11.54,.141,z,1.26,.282,1.32,IRON)
    m.rod((6.15,1.84,-5.85),(6.15,3.23,-5.85),.047,BRASS)
    m.ball(6.15,3.23,-5.85,.096,.096,.096,GILT,METAL)
    m.rod((6.15,1.84,-5.85),(6.15,1.84,-6.04),.078,NUT,WOOD)
    for x in [-3.1,-2.2]:
        m.rod((x,1.88,-6.04),(x,1.91,-5.81),.074,NUT,WOOD)
    for s in [-1,1]:
        for y in [1.021,1.18,1.34,1.5,1.66,1.82]:
            m.box(8+s*1.703,y,-2.31,.08,.082,1.594,BRASS,METAL)


def compose(m):
    # Discard the small tabletop base, painted clouds, miniature balloon and
    # backdrop of the cuboid version. Keep interactive fittings and their pivots.
    m.remove(lambda x,y,z,t,k,p: (y<0) | ((z < -5.57) & (p!=9) & (p!=8)) |
             np.isin(p,[2,6,7,19,20]) | (t==97) | (t==161))
    gondola(m)
    airbag(m)
    cabin(m)
    fittings(m)
    engines(m)
