"""A glazed orangery. The Y-up stage uses a common spring line for every bay."""
from math import sin, cos, pi, tau
from mathutils import Vector as V
import numpy as np
from .model import PAINT, WOOD, METAL, LIGHT, STONE
from .props import board, move
from .pond import sheet

LEAF, PETAL, GLAZE, FLOOR, _, BRASS, PANE, ROOF, WICKER, SOIL = range(78,88)
FRAME, INSET, GOLD, ASH, TEAK, MILK = '184943','447467','d9a456','c18854','86522f','ffe6bd'
UP=V((0,1,0))
X, BACK, FRONT, EAVE, PEAK = 11.6,-10.,10.8,6.7,10.55
BAY = X/5
BAYS = [BACK+i*2.6 for i in range(9)]


def direction(a):
    return V((cos(a),0,sin(a)))


def roof_y(x):
    return PEAK-(PEAK-EAVE)*abs(x)/X


def line(m,points,r,dye,kind=METAL,n=6):
    for a,b in zip(points,points[1:]):
        m.rod(a,b,r,dye,kind,n=n)


def section(m,first,index):
    # Store the wall or roof id in the spare tile column. All parts of a
    # glazing bar, including its trim, leave the camera side together.
    for row in m.rows[first:]:
        row[:,:,8]=index


def paving(m):
    # Sample contact occlusion in metres. A regular grid avoids interpolating
    # a single shadow across a diagonal from one corner of the room to another.
    board(m,0,-.181,.4,X*2+.26,.35,21.08,'a3a38e',STONE,.038)
    xs,zs=np.meshgrid(np.linspace(-11.64,11.64,169),np.linspace(-10.03,10.83,151))
    ao=np.ones_like(xs)
    for x,z,r in m.feet:
        d2=((xs-x)**2+(zs-z)**2)/(r*r)
        ao*=1-.56*np.exp(-d2*1.36)-.245*np.exp(-d2*.323)
    ids=np.arange(xs.size).reshape(xs.shape)[:-1,:-1].ravel()[:,None]
    w=xs.shape[1]
    faces=(ids+np.array([0,w,w+1,0,w+1,1])).reshape(-1,3)
    m.mesh(np.stack([xs,xs*0,zs],axis=-1).reshape(-1,3),faces,'bdb8a3',FLOOR,
           np.stack([ao,ao*0],axis=-1).reshape(-1,2))


def split_leaf(m,p,r):
    for i in range(11):
        a=i*2.4
        radial=direction(a)
        perp=direction(a+pi/2)
        base=p+(UP*m.rand(.98,2.41)+radial*m.rand(.32,1.12))*r
        m.rod(p,base,r*.039,'447538',PAINT,.019*r,5)
        length=r*m.rand(1.21,1.89)
        slope=m.rand(-1.08,.46)
        def spine(t):
            return base+(radial*t+UP*(.69*t*(1-t)+slope*t))*length
        for j in range(6):
            t=j/6
            start=spine(t)
            end=spine(t+1/6)
            m.rod(start,end,.014*r,'93ab55',PAINT,.01*r,4)
            for side in (-1,1):
                w=length*(.13+.32*sin((t+.226)*pi/1.15))
                delta=perp*side*w+radial*.27*length-UP*.113*r
                mid=start.lerp(end,.5)+delta*.63+UP*.126*r
                edge=start+delta
                pts=[start,end,mid,edge-radial*.06*r,edge+(end-start)*.66]
                sheet(m,pts,[(0,1,2),(0,2,3),(2,4,3),(1,4,2)],m.pick(['196047','1a6349','266747']),LEAF,
                      [(.5,0),(.5,1),(.77,.5),(1,.18),(1,.84)])


def architecture(m):
    m.feet=[]
    for side in (-1,1):
        x=side*X
        first=len(m.rows)
        m.box(x,.38,.4,.29,.76,20.8,'b2ad94',STONE)
        for y,w in [(.12,.17),(.78,.13),(3.69,.064),(5.95,.071),(EAVE,.19)]:
            m.box(x,y,.4,w+.16,w,20.88,FRAME,METAL)
        for j,z in enumerate(BAYS):
            r=.18 if j%2==0 else .089
            m.box(x,EAVE/2,z,r,EAVE,r,FRAME,METAL)
            if j%2==0:
                for y,h,w in [(.84,.26,.32),(6.49,.16,.31),(6.34,.055,.25)]:
                    m.box(x,y,z,w,h,w,INSET,METAL)
                m.box(x-side*.099,3.6,z,.025,5.16,.035,GOLD,BRASS)
            if j<8:
                m.quad((x,.79,z),(x,.79,z+2.6),(x,EAVE,z+2.6),(x,EAVE,z),MILK,PANE)
        section(m,first,1 if side<0 else 2)

        z=BACK if side<0 else FRONT
        first=len(m.rows)
        for d in (-1,1):
            m.box(d*3*BAY,.36,z,4*BAY,.72,.26,'a2a795',STONE)
            for y,h in [(.127,.2),(.758,.127),(3.64,.071),(5.59,.106)]:
                m.box(d*3*BAY,y,z,4*BAY,h,.19,FRAME,METAL)
            for j in range(5):
                a,b=d*j*BAY,d*(j+1)*BAY
                low=0 if j==0 else .78
                m.quad((a,low,z),(b,low,z),(b,roof_y(b),z),(a,roof_y(a),z),MILK,PANE)
                w=.165 if j in (1,4) else .081
                if j or d<0:
                    m.box(a,roof_y(a)*.5,z,w,roof_y(a),.178,FRAME,METAL)
                    m.box(a,roof_y(a)*.5,z-side*.094,.026,roof_y(a),.017,INSET,METAL)
                if j>0:
                    m.box((a+b)*.5,3.2,z,.047,4.78,.079,INSET,METAL)
            # French doors and arched radial fanlight above the transom.
            m.box(d*BAY*.5,.29,z,BAY-.09,.58,.146,FRAME,METAL)
            for y in (.59,2.67,5.57):
                m.box(d*BAY*.5,y,z,BAY,.117,.2,FRAME,METAL)
            m.box(d*BAY*.5,3.07,z,.054,4.97,.107,FRAME,METAL)
            for y in (1.68,2.43):
                m.rod((d*.258,y,z),(d*.258,y,z-side*.34),.047,GOLD,BRASS,n=10)
            m.rod((d*.258,1.62,z-side*.34),(d*.258,2.49,z-side*.34),.063,GOLD,BRASS)
        for radius,dye in [(2.32,FRAME),(2.17,GOLD),(.68,FRAME)]:
            line(m,[(radius*cos(i*pi/32),5.59+radius*sin(i*pi/32),z) for i in range(33)],
                 .063 if dye==FRAME else .025,dye,BRASS if dye==GOLD else METAL)
        for j in (1,2,3,5,6,7):
            a=pi*j/8
            m.rod((.68*cos(a),5.59+.68*sin(a),z),(2.3*cos(a),5.59+2.3*sin(a),z),.035,FRAME)
        m.box(0,EAVE,z,X*2,.127,.23,FRAME,METAL)
        for end in (-1,1):
            m.rod((0,PEAK,z),(end*X,EAVE,z),.154,FRAME,METAL,n=8)
        section(m,first,3 if side<0 else 4)

    for side in (-1,1):
        first=len(m.rows)
        for j in range(5):
            a,b=side*j*BAY,side*(j+1)*BAY
            m.quad((a,roof_y(a),BACK),(b,roof_y(b),BACK),(b,roof_y(b),FRONT),(a,roof_y(a),FRONT),MILK,ROOF)
            if j or side<0:
                m.box(a,roof_y(a),.4,.119,.13,20.91,FRAME,METAL)
        for j,z in enumerate(BAYS):
            r=.133 if j%2==0 else .066
            m.rod((0,PEAK,z),(side*X,EAVE,z),r,FRAME,METAL,n=8)
            if j%2:continue
            # Curved cast-iron brackets under the rafters, tied to end posts.
            curve=[]
            for i in range(17):
                a=i*pi/32
                x=(X-.07-3.22*(1-cos(a)))*side
                curve.append((x,4.28+3.38*sin(a),z))
            line(m,curve,.086,FRAME)
            for i in (5,8,11):
                x,y,_=curve[i]
                m.rod((x,y,z),(x,roof_y(x),z),.045,INSET)
                m.ball(x,y,z,.118,.118,.118,GOLD,BRASS,8)
            m.rod((side*3.74,roof_y(3.74),z),(0,8.43,z),.067,FRAME)
            if side<0:
                m.rod((0,8.27,z),(0,PEAK,z),.073,FRAME)
                m.ball(0,8.24,z,.155,.185,.155,GOLD,BRASS)
        section(m,first,5 if side<0 else 6)
        # Retain load-bearing crossbars under the cutaway roof in plan view.
        for z in (-4.8,.4,5.6):
            m.rod((0,PEAK-.19,z),(side*X,EAVE-.19,z),.075,INSET,METAL,n=6)
        m.rod((0,8.41,.4),(0,PEAK,.4),.046,FRAME)



def blade(m,p,axis,across,bow,col,kind=LEAF,segments=4):
    """Folded leaf or cupped petal, with a midrib and tip-to-base UV."""
    normal=across.cross(axis).normalized()
    if normal.y<0:normal=-normal
    v,f,uv=[],[],[]
    for i in range(segments+1):
        t=i/segments
        if kind==LEAF:
            width=sin(pi*t**.82)**.84
        else:
            width=sin(pi*t**1.43)**.54
        center=p+axis*t+bow*(4*t*(1-t))
        for s in (-1,0,1):
            v.append(center+width*(s*across+abs(s)*normal*across.length*.274))
            uv.append((s*.5+.5,t))
            if i and s>-1:
                j=len(v)-1
                f.extend([(j-4,j-3,j),(j-4,j,j-1)])
    sheet(m,v,f,col,kind,uv)


GREENS=['498144','286148','34744b','608f41','345e35','699744']
POTS=['c16a46','e6d8ba','51887d','a84a31','e6e0d2','789e9c','df955b']


def vessel(m,x,y,z,r,style):
    if y==0:m.feet.append((x,z,r))
    kind=GLAZE
    if style==0:
        profile=[(0,.63),(.09,.68),(1.04,.9),(1.06,1),(1.27,1),(1.31,.95),(1.31,.85),(1.18,.84)]
        dye=m.pick(['b8613e','e28555','ad5433'])
    elif style==1:
        profile=[(0,.69),(.12,.71),(.15,.82),(.35,.96),(.82,1),(1.06,.9),(1.09,.94),(1.16,.94),(1.16,.84),(1.05,.84)]
        dye=m.pick(POTS[1:])
    elif style==2:
        profile=[(0,.72),(.08,.79),(.16,.91),(1.32,.99),(1.4,.96),(1.4,.86),(1.26,.84)]
        dye=m.pick(['fff0cf','529091','3f686a'])
    else:
        profile=[(0,.24),(.08,.5),(.26,.77),(.55,.946),(.78,.99),(.83,1.05),(.91,1.05),(.93,.91),(.83,.9)]
        dye,kind='be8044',WICKER
    m.lathe(x,y,z,[(a*r,b*r) for a,b in profile],dye,kind,24)
    top=profile[-1][0]*r+y
    if style in (1,2):
        m.lathe(x,top,z,[(.005*r,.964*r),(.04*r,.963*r)],GOLD,BRASS,24)
    m.rod((x,top-.048*r,z),(x,top,z),.893*r,'452f20',SOIL,n=20)
    return V((x,top,z))


def rosette(m,root,r,count,shape=0):
    for i in range(count):
        t=i/count
        a=i*2.4+root.x
        size=r*m.rand(.84,1.19)
        radial=direction(a)
        axis=size*(radial*(1.69-1.36*t)+UP*(.31+1.99*t))
        width=size*m.rand(.29,.51)
        if shape==1:
            width*=.51
            axis.y*=1.35
        blade(m,root+radial*.12*r,axis,direction(a+pi/2)*width,
              UP*size*(.44-.23*t),m.pick(GREENS))


def daisy(m,p,r,colour,count=11):
    normal=V((m.rand(-.53,.53),m.rand(.32,.94),m.rand(.38,1))).normalized()
    u=normal.orthogonal().normalized()
    v=normal.cross(u)
    for i in range(count):
        a=tau*i/count
        axis=u*cos(a)+v*sin(a)+normal*m.rand(-.14,.38)
        blade(m,p,axis*r*m.rand(.81,1.08),normal.cross(axis)*r*(.224 if count>8 else .374),
              normal*(-.073*r),colour,PETAL,3)
    m.ball(*p,r*.256,r*.254,r*.256,'efa123' if count>8 else 'ffd574',PETAL,8)


def flowers(m,base,r,k):
    rosette(m,base,r*.83,10,int(k==1))
    dye=['ffe9db','ef4242','e26699','ffad24','ae86de','ff7a64'][k]
    if k==1:
        dye=m.pick(['f64050','ff8d35','ffbd59','fc7794'])
    for j in range([6,6,2,5,9,4][k]):
        a=2.4*j+base.z
        p=base+direction(a)*r*.29
        h=r*m.rand(1.78,3.2)*(1.37 if k in (2,4) else 1)
        tip=p+UP*h+direction(a)*r*m.rand(.48,1.26)
        m.rod(p,tip,.041*r,'426731',PAINT,.032*r,5)
        if k in (0,3):
            daisy(m,tip,r*(.56 if k==0 else .724),dye)
        elif k==1:
            for i in range(6):
                b=tau*i/6
                blade(m,tip,(UP*.87+direction(b)*m.rand(.25,.42))*r,
                      direction(b+pi/2)*r*.305,direction(b)*r*.179,dye,PETAL,4)
        elif k==2:
            # Arching moth orchid stems with broad, overlapping lobes.
            for i in range(5):
                b=a+.47*sin(i*2.9)
                q=tip+(direction(b)*(.512+.45*i)+UP*(.42+.39*i-.098*i*i))*r
                m.rod(tip,q,.031*r,'804932',PAINT,n=4)
                daisy(m,q,r*.61,m.pick(['ffe9eb','f688bc','fcadce',dye]),5)
                m.ball(*(q+V((0,-.081,.14))*r),r*.154,r*.18,r*.164,'be2159',PETAL,6)
        elif k==4:
            for i in range(9):
                q=tip+UP*r*i*.157+direction(i*2.4)*r*.096
                m.ball(*q,.14*r,.206*r,.128*r,m.pick(['8562b6','b293eb','6651ad']),PETAL,6)
        else:
            for i in range(14):
                b=i*2.4
                t=i/14
                q=tip+direction(b)*r*.65*(1-t*t)**.5+UP*r*(t-.24)*.66
                daisy(m,q,r*.316,m.pick(['f35452','ffa992','f78481']),5)


def fern(m,p,size,count):
    for i in range(count):
        a=i*2.4+p.x
        along,across=direction(a),direction(a+pi/2)
        h=m.rand(.73,1.63)
        last=p
        for j in range(1,10):
            t=j/9
            q=p+size*(along*t*1.41+UP*(h*t+.611*sin(t*pi)))
            m.rod(last,q,.01*size,'659633',PAINT,n=3)
            for sign in (-1,1):
                axis=size*(across*sign*(.41*sin(t*2.97)+.053)+along*.223+UP*(.171-t*.29))
                mid=q+axis*.54+UP*.061*size
                tip=q+axis
                w=along*.067*size
                m.quad(q,mid-w,tip,mid+w,m.pick(GREENS),PAINT,True)
            last=q


def basket(m,x,y,z,r,index):
    p=vessel(m,x,y,z,r,3)
    hook=(x,roof_y(x)-.05,z)
    for j in range(3):
        d=direction(tau*j/3)
        m.rod(p+d*r,hook,.018,GOLD,BRASS,n=5)
    m.ball(*hook,.096,.096,.096,GOLD,BRASS)
    if index==1:
        fern(m,p,r*1.45,17)
    else:
        rosette(m,p,r*.77,14,1)
    # Trailing pairs of leaves grow from the rim and fall at different rates.
    for j in range(12):
        a=j*2.4
        d=direction(a)
        size=r*m.rand(.75,1.21)
        length=m.rand(1.12,3.8)*size
        last=p
        for i in range(10):
            t=i/9
            q=p+d*r*(.73+.56*sin(2.29*t)+.12*cos(6*t))+UP*(.36*size-length*t**1.38)
            m.rod(last,q,.011,'65843f',PAINT,n=4)
            side=a+(-1 if i%2 else 1)*1.23
            blade(m,q,(direction(side)*.499-UP*.461)*size,direction(side+1.57)*.186*size,
                  UP*.119*size,m.pick(['76a438','3d823a','629646','82af47']),LEAF,3)
            if index==2 and i in (1,4,7):
                daisy(m,q+d*.12,size*.256,m.pick(['f56b8d','fff1ea','dd3976']),5)
            last=q


def bench(m,x,z,width,depth,height,tiers):
    for sx in (-1,1):
        for sz in (-1,1):
            a,b=x+sx*(width*.5-.22),z+sz*(depth*.5-.156)
            m.feet.append((a,b,.247))
            m.box(a,height*.5,b,.123,height,.123,FRAME,METAL)
            m.box(a,.069,b,.155,.138,.155,GOLD,BRASS)
        m.box(x+sx*(width*.5-.22),height-.19,z,.131,.148,depth,FRAME,METAL)
    for y in tiers:
        for j in range(3):
            board(m,x,y-.064,z+(j-1)*depth/3,width,.128,depth/3-.011,[ASH,'b57647','bc8151'][j])
        for d in (-1,1):
            m.box(x,y-.187,z+d*(depth/2-.145),width-.24,.137,.11,TEAK,WOOD)
            for s in (-1,1):
                m.ball(x+s*(width/2-.43),y-.184,z+d*(depth/2-.079),.035,.035,.026,GOLD,BRASS,8)


def fan(m):
    center=V((8.12,4.61,-9.72))
    def at(a,r,d=.0):
        return center+V((cos(a)*r,sin(a)*r,d))
    for r,d in [(.94,.0),(.87,.14),(.59,.16),(.35,.16)]:
        line(m,[at(i*tau/32,r,d) for i in range(33)],.052 if r>.9 else .019,FRAME)
    for i in range(12):
        m.rod(at(i*pi/6,.14,.17),at(i*pi/6,.94,.12),.013,INSET,n=4)
    first=len(m.rows)
    for j in range(5):
        a=tau*j/5
        sheet(m,[at(a-.46,.14),at(a+.32,.17),at(a+.79,.71),at(a+.54,.85),at(a+.08,.78)],
              [(0,1,2),(0,2,3),(0,3,4)],'b1bca7',METAL)
    move(m,first,center,40)
    m.rod(at(0,0,-.11),at(0,0,.24),.174,GOLD,BRASS,n=18)


def accessories(m):
    bench(m,0,-1.39,5.38,1.62,1.42,[.41,1.42])
    for i in range(6):
        x=(i-2.5)*.738
        root=vessel(m,x,.41,-1.33,.27,i%3)
        rosette(m,root,.208,7)
    # Watering can with a rolled seam, curved handle and perforated rose.
    x,y,z=1.36,1.42,-1.13
    m.lathe(x,y,z,[(0,.28),(.023,.361),(.581,.36),(.66,.295),(.66,.21),(.6,.202)],'498685',GLAZE,28)
    for h in (.047,.518):
        m.lathe(x,y+h,z,[(0,.369),(.032,.369)],GOLD,BRASS,24)
    line(m,[(x+.246+.386*sin(j*pi/14),y+.36+.268*cos(j*pi/14),z) for j in range(15)],.041,GOLD,BRASS)
    m.rod((x-.29,y+.13,z),(x-.99,y+.806,z),.122,'397375',METAL,.051,12)
    m.rod((x-.981,y+.79,z),(x-1.091,y+.899,z),.055,GOLD,BRASS,.14,14)
    flowers(m,vessel(m,-1.53,y,-1.61,.523,1),.52,2)
    m.box(-.49,y+.072,-1.03,.75,.137,.524,'814632',WOOD,.15)
    m.box(-.49,y+.081,-1.03,.732,.071,.533,MILK,PAINT,.15)
    # Glazed seed jars and bamboo plant labels.
    for j in range(3):
        a=1.51+.389*j
        m.lathe(a,y,-1.896,[(0,.147),(.33,.148),(.39,.112),(.45,.105)],'946339',GLAZE,14)
        m.rod((a,y+.41,-1.896),(a,y+.5,-1.896),.114,ASH,WOOD,n=12)
    bench(m,6.76,4.11,3.72,1.03,.91,[.91])
    for i in range(2):
        board(m,7.7,.953+.087*i,4.12,.928,.086,.56,['698e75','c69762'][i])
    for x,z in [(-7.83,3.31),(-7.25,3.93),(-6.71,3.29)]:
        vessel(m,x,0,z,.41,0)
    # Rainwater barrel, brass tap and cup chain.
    x,z=-2.94,-7.94
    m.feet.append((x,z,.641))
    m.lathe(x,0,z,[(0,.527),(.7,.6),(1.46,.534),(1.47,.471),(1.33,.46)],TEAK,WOOD,28)
    for h,r in [(.15,.564),(.674,.612),(1.32,.562)]:
        m.lathe(x,h,z,[(0,r),(.09,r)],FRAME,METAL,28)
    m.rod((x,.53,z+.49),(x,.53,z+.88),.067,GOLD,BRASS)
    m.rod((x,.53,z+.84),(x,.382,z+.84),.066,GOLD,BRASS)
    m.rod((x,1.37,z),(x,roof_y(x),z),.021,GOLD,BRASS,n=5)
    for i in range(14):
        m.lathe(x,1.5+i*.538,z,[(0,.03),(.25,.123),(.256,.104),(.03,.026)],GOLD,BRASS,10)


def compose(m):
    m.body=m.body[:0]
    architecture(m)
    first=len(m.rows)
    fan(m)
    section(m,first,3)
    accessories(m)
    for side in (-1,1):
        for j,(h,z) in enumerate([(2.3,-6.24),(1.07,-4.52)]):
            bench(m,6.53*side,z,7.54,1.58,h,[h])
            gallery=([4,1,6,2,0],[0,7,3,1,4]) if side<0 else ([3,2,1,4,7],[4,5,6,0,1])
            for i,k in enumerate(gallery[j]):
                x=(3.62+1.46*i)*side
                r=m.rand(.405,.554)
                p=vessel(m,x,h,z,r,(i+j+(side==1))%3)
                if k==6:fern(m,p,r*1.32,11)
                elif k==7:rosette(m,p,r*1.44,19)
                else:flowers(m,p,r,k)
                if i%2:
                    m.rod(p,p+V((.14,.56,.29)),.019,ASH,WOOD,n=4)
                    board(m,p.x+.14,p.y+.56,p.z+.319,.409,.182,.047,MILK,PAINT,.012)
        for x,y,z,r,k in [(9.35,4.92,-4.8,.691,1),(3.63,5.84,-4.8,.618,2),
                           (8.18,5.5,.4,.574,0),(7.03,5.09,5.6,.587,2)]:
            basket(m,side*x,y+side*.157,z,r,(k+(side>0))%3)
        for x,z,r in [(10.03,-1.74,.943),(10.04,2.04,.695),(9.13,5.64,.69),(9.52,-8.39,.87)]:
            p=vessel(m,x*side,0,z,r,2)
            if z in (-1.74,5.64):split_leaf(m,p,r)
            else:rosette(m,p,r*(1.35 if z>0 else 1.76),18,z<0)
        p=vessel(m,8.31*side,0,-1.31,.764,1)
        fern(m,p,1.065,17)
        flowers(m,vessel(m,6.97*side,0,-1.51,.681,0),.676,5 if side<0 else 3)
        flowers(m,vessel(m,3.83*side,0,-2.51,.59,1),.564,1 if side<0 else 0)
        # Growing lights, irrigation header and fine brass nozzles.
        x=side*5.83
        m.pendant(x,5.47,-4.8,roof_y(x),.827,FRAME)
        m.pendant(x,5.89,5.6,roof_y(x),.584,FRAME)
        m.rod((side*2.44,4.69,-7.2),(side*11.6,4.69,-7.2),.043,INSET)
        m.rod((side*2.44,4.69,-7.2),(side*2.44,4.69,BACK),.043,INSET)
        for j in range(5):
            a=side*(3.31+j*1.69)
            m.rod((a,4.73,-7.2),(a,4.52,-7.2),.051,GOLD,BRASS,.083,8)
        # Low borders outside the side walls. Keep the viewing corridor clear.
        first=len(m.rows)
        for j in range(12):
            a=V((13.09*side,-.4,-9.47+j*1.74))
            rosette(m,a,m.rand(.62,1.09),10)
        section(m,first,1 if side<0 else 2)
    m.pendant(0,6.52,.4,8.41,.587,FRAME)
    paving(m)
    # Potting tools next to the nested clay pots.
    for x,z,size in [(-7.83,3.31,.31),(-6.71,3.29,.36)]:
        rosette(m,V((x,.467,z)),size,11)
    m.sheets=np.concatenate([a for a in m.rows if a[0,0,10] in (PANE,ROOF)])
    m.rows=[a for a in m.rows if a[0,0,10] not in (PANE,ROOF)]
