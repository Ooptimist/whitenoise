"""Summer lotus pond. The footbridge and deck match the walkable Y-up stage."""
from math import sin, cos, pi, tau
from mathutils import Vector
from .model import WOOD, BARK, METAL, PAINT, STONE, LIGHT, WATER, LEAF, GRASS, SKY, CLOTH
from .props import board, move, kumquat

PAD, PETAL, REED, GRAIN, HILL, WILLOW, TILE, PLASTER, STREAM = 80,81,84,85,86,74,91,92,93
WALNUT, OAK, IRON, ROPE, BRASS = '573526','965936','2c3532','d4ab65','c98c43'
V=Vector


def sheet(m, vertices, faces, col, material, uv=None):
    m.mesh(vertices,faces+[f[::-1] for f in faces],col,material,uv)


def strip(m, edges, col, kind):
    faces=[]
    for i in range(0,len(edges)*2-2,2):
        faces.extend([(i,i+1,i+3),(i,i+3,i+2)])
    uv=[(s,i/(len(edges)-1)) for i in range(len(edges)) for s in (0,1)]
    sheet(m,[p for row in edges for p in row],faces,col,kind,uv)


def lotus(m,x,z,h,r,bud=False):
    # A bent stem and three whorls of cupped petals. Each petal narrows
    # at the receptacle, then curls outwards to a carmine point.
    stem=V((x,-.21,z))
    base=V((x+.12,h,z+.052))
    m.rod(stem,base,.022,'648337',PAINT,.013,6)
    if not bud:
        m.lathe(*base,[(0,.04),(.28*r,.22*r),(.36*r,.19*r),(.36*r,0)],'e9af31',PAINT,12)
        for i in range(11):
            a=i*tau/11
            m.ball(x+.12+.22*r*cos(a),h+.33*r,z+.052+.22*r*sin(a),.019,.045,.019,'ffd548',PAINT,4)
    for layer in range(1 if bud else 3):
        count=7 if bud else 10-layer*2
        for i in range(count):
            a=tau*i/count+1.73*layer+m.rand(-.071,.071)
            u=V((cos(a),0,sin(a)))
            v=V((-sin(a),0,cos(a)))
            span=r*m.rand(.92,1.12)
            height=(1.58 if bud else .51+.292*layer)*m.rand(.8,1.23)
            vertices,uv,faces=[],[],[]
            for j in range(5):
                t=j*.25
                spread=.035+.30*sin(pi*t)**.8
                reach=.081+(.39*sin(t*pi) if bud else t*(.953-.273*layer))
                for k in range(3):
                    side=k-1
                    y=height*t-.155*sin(pi*t)+side*side*spread*.37
                    vertices.append(base+span*(u*(reach-.16*side*side*spread)+v*(side*spread)+V((0,y,0))))
                    uv.append((k*.5,t))
                    idx=j*3+k
                    if k*j:
                        faces.extend([(idx-4,idx-3,idx),(idx-4,idx,idx-1)])
            sheet(m,vertices,faces,m.pick(['ed5387','ff80a2','f25179','e57191']),PETAL,uv)


def pad(m,x,z,r,h):
    tilt=m.rand(-.32,.32)
    phase=m.rand(0,tau)
    center=V((x,h,z))
    if h>0:
        m.rod((x-.081,-.206,z+.083),center,.016,'517330',PAINT,.012,5)
    verts,uv,faces=[center],[(.5,.5)],[]
    for i in range(23):
        a=phase+i*(tau-.18)/22
        reach=1.+.063*cos(a*4)+.027*sin(11*a)
        for t in [.58,1.]:
            dy=t*(.071+.115*t+.057*sin(3*a)+tilt*cos(a)+.031*sin(7*a)*t)
            verts.append((x+r*reach*cos(a)*t,max(-.112,h+r*dy),z-r*reach*sin(a)*t))
            uv.append((.5+.5*t*cos(a),.5+.5*t*sin(a)))
        j=i*2+1
        if i:
            faces.extend([(0,j-2,j),(j-2,j-1,j+1),(j-2,j+1,j)])
    sheet(m,verts,faces,m.pick(['508334','488353','588838','528936','2a7652','76a337']),PAD,uv)


def lotus_beds(m):
    # Clusters leave small channels of uninterrupted water between them.
    used=[]
    for x,z,n in [(-4.9,3.81,11),(-2.21,1.84,10),(-5.97,-2.47,21),(-2.26,-3.81,9),
                  (5.54,-3.69,12),(5.32,.98,9),(4.93,4.1,6),(10.89,2.28,17),
                  (10.85,-3.26,16),(-11,-3.55,13),(14.3,-.28,18),(-15,2,10)]:
        planted=0
        for j in range(n*8):
            u,v=x+m.rand(-1.96,1.96),z+m.rand(-1.33,1.33)
            r=m.rand(.255,.674)
            if abs(u-1.47)<2.14+r or abs(v)>5.32-r or (6.1<u<9.9 and v>-.98):continue
            if ((u+9.55)/5.22)**2+((v-2.613)/4.67)**2<1 or (3.5<u<4.5 and v>2.7):continue
            if any((u-a)**2+(v-b)**2<(.83*(r+s))**2 for a,b,s in used):continue
            used.append((u,v,r))
            pad(m,u,v,r,m.rand(-.081,.021) if j%3 else m.rand(.081,.316))
            if planted in (0,3,9,14) and abs(u)<13:
                lotus(m,u-.16,v-.16,m.rand(.52,.96),m.rand(.278,.444),planted==3)
            planted+=1
            if planted>=n:break
    # Frogs crouch on the larger leaves, eyes just above the leaf rim.
    for x,z in [(-3.72,-.56),(5.82,2.31)]:
        pad(m,x,z,.52,.028)
        first=len(m.rows)
        m.ball(x,.213,z,.162,.111,.212,'7fa43a',PAINT,10)
        m.ball(x,.234,z+.14,.182,.098,.119,'92b83c',PAINT,10)
        for s in [-1,1]:
            m.ball(x+s*.145,.182,z-.046,.082,.069,.156,'59802d',PAINT,8)
            m.ball(x+s*.109,.318,z+.148,.052,.061,.049,'b6c453',PAINT,8)
            m.ball(x+s*.109,.326,z+.182,.035,.041,.032,'1e2622',PAINT,8)
            m.rod((x+s*.106,.211,z+.13),(x+s*.184,.129,z+.22),.027,'73902f',PAINT,n=5)
        move(m,first,(x,.16,z),9)


def tuft(m,x,y,z,h,cattail=False):
    for i in range(7):
        a=i*2.4
        axis=V((cos(a),0,sin(a)))
        across=V((-sin(a),0,cos(a)))
        edges=[]
        length=m.rand(.56,1.18)*h
        for j in range(4):
            t=j/3
            center=V((x,y+length*t*(1.48-.62*t),z))+axis*(.49*t*t*h)
            w=across*(.045*(1.02-t*t)*min(h,1.45))
            edges.append((center-w,center+w))
        strip(m,edges,m.pick(['597324','698835','7f9b33','95a642']),REED)
    if cattail:
        m.rod((x,y,z),(x+.071,y+h,z),.016,'5b762f',PAINT,n=5)
        m.rod((x+.056,y+h-.44,z),(x+.067,y+h-.077,z),.055,'773f20',PAINT,.049,8)


def willow(m):
    # Fluted old trunk, buttress roots, asymmetric crown and hanging whips.
    def limb(points,radii):
        verts,faces=[],[]
        for i,(p,r) in enumerate(zip(points,radii)):
            d=V(points[min(i+1,len(points)-1)])-V(points[max(i-1,0)])
            u=d.cross(V((0,0,1))).normalized()
            v=d.normalized().cross(u)
            for k in range(12):
                a=tau*k/12
                verts.append(V(p)+(u*cos(a)+v*sin(a))*r*(1+.137*cos(a*5+i*.411)))
                if i:
                    l=i*12+k
                    q=i*12+(k+1)%12
                    faces.extend([(l-12,q-12,q),(l-12,q,l)])
        m.mesh(verts,faces,'705138',BARK)
    x,z=-7.88,2.77
    for i in range(9):
        a=tau*i/9
        limb([(x,.98,z),(x+.59*cos(a),.34,z+.59*sin(a)),(x+1.57*cos(a),.114,z+1.49*sin(a))],[.27,.226,.026])
    limb([(x,.022,z),(x,.51,z),(-7.67,1.24,2.67),(-7,2.36,2.62),(-6.81,3.25,2.47),
          (-6.16,4.32,2.54),(-6.24,5.08,2.46)],[.86,.591,.49,.421,.371,.254,.104])
    for i in range(14):
        a=i*2.4
        r=m.rand(1.47,3.32)
        y=m.rand(4.11,6.34)
        root=V((-6.81,3.16,2.47)) if i%3 else V((-6.16,4.23,2.54))
        end=V((-6.66+r*cos(a),y,2.48+r*sin(a)*.66))
        elbow=root.lerp(end,.48)+V((.21,.62,.11))
        limb([root,elbow,end],[.186,.112,.044])
        for j in range(5):
            b=a+j*2.4
            tip=end+V((.69*cos(b),m.rand(-.31,.68),.63*sin(b)))
            m.rod(end,tip,.041,'614f27',BARK,.012,5)
            for k in range(4):
                angle=b+k*1.53
                u=V((cos(angle),0,sin(angle)))
                v=V((-sin(angle),0,cos(angle)))
                reach=m.rand(.41,1.05)
                drop=m.rand(.98,min(4.04,tip.y-.51))
                dye=m.pick(['5b8729','739533','93ab3c','447637','76a443','a3bb45'])
                first=len(m.rows)
                def whip(t):
                    return tip+u*(reach*(1-(1-t)**4))+V((.13*t, .38*sin(4.1*t)*(1-t)-drop*t*t,.05*t))
                strip(m,[(whip(t)-v*.012,whip(t)+v*.012) for t in [j/8 for j in range(9)]],'647735',WILLOW)
                for l in range(25):
                    t=(l+m.rand(.1,.91))/25
                    start=whip(t)
                    axis=v*(1 if l%2 else -1)*m.rand(.052,.207)+u*m.rand(-.16,.18)
                    mid=start+axis*.76+V((0,-.133,0))
                    width=(u*.024+v*.011)*m.rand(.64,1.28)
                    tail=start+axis+V((.048,-m.rand(.23,.413),0))
                    sheet(m,[start,mid-width,tail,mid+width],[(0,1,2),(0,2,3)],dye,WILLOW)
                if k%2:move(m,first,tip,23)
    for x,y,z in [(-7.14,2.04,3.09),(-7.62,1.26,3.15)]:
        first=len(m.rows)
        m.ball(x,y,z,.072,.166,.061,'453022',PAINT,8)
        for s in [-1,1]:
            m.ball(x+s*.061,y-.044,z+.026,.047,.131,.028,'987843',PAINT,8)
        move(m,first,(x,y,z),9)

def wheel(m):
    # The lower paddles enter the pond by 32 cm in scene units.
    x,y,z=7.92,1.61,.06
    for s in [-1,1]:
        v=z+s*.766
        for t in [-1,1]:
            u=x+t*1.24
            m.rod((u,-.51,v),(u,.12,v),.184,WALNUT,WOOD,n=9)
            m.rod((u,-.08,v),(x,y+.132,v),.112,OAK,WOOD,.092,8)
            for h in [0,.097]:
                m.lathe(u,h,v,[(0,.196),(.039,.196)],IRON,METAL)
        m.box(x,.57,v,1.91,.151,.17,WALNUT,WOOD)
        board(m,x,y-.166,v,.69,.22,.342,OAK)
    m.rod((x,y,z-1),(x,y,z+1),.137,IRON,n=16)
    first=len(m.rows)
    m.rod((x,y,z-.921),(x,y,z+.921),.243,OAK,WOOD,n=22)
    for s in [-1,1]:
        m.rod((x,y,z+s*.872),(x,y,z+s*.95),.254,BRASS,n=22)
        m.rod((x,y,z+s*.94),(x,y,z+s*1.026),.138,IRON,n=8)
    def point(a,r,d):
        return (x+r*cos(a),y+r*sin(a),z+d)
    for i in range(24):
        a=i*tau/24
        for s in [-1,1]:
            for radius,w in [(1.727,.088),(1.416,.059)]:
                m.rod(point(a,radius,.434*s),point(a+tau/24,radius,.434*s),w,OAK,WOOD,n=8)
            if i%2==0:
                m.rod(point(a,.16,.423*s),point(a,1.749,.423*s),.082,'98532a',WOOD,.053,7)
            m.rod(point(a,1.716,s*.399),point(a,1.716,s*.546),.046,BRASS,n=6)
        # Scoops span the entire drum and are attached to both rims.
        for r,w,d,col in [(1.795,.476,.087,'a86b3c'),(1.617,.08,.223,WALNUT)]:
            u,v,_=point(a,r,0)
            begin=len(m.rows)
            m.box(0,0,z,w,d,.931,col,WOOD)
            b=a+.23
            for mesh in m.rows[begin:]:
                dx,dy=mesh[:,:,0].copy(),mesh[:,:,1].copy()
                mesh[:,:,0]=u+dx*cos(b)-dy*sin(b)
                mesh[:,:,1]=v+dx*sin(b)+dy*cos(b)
    move(m,first,(x,y,z),11)
    # Spillway feeding the retreating buckets from the far bank.
    # The channel emerges between weathered stones on a planted slope.
    m.ball(12.57,-.28,-11.53,4.486,4.223,4.61,'51682e',89,24)
    m.ball(9.65,.254,-9.381,1.44,3.512,1.97,'746b56',STONE,14)
    for i in range(19):
        t=i/18
        u=9.16+6*t
        h=1.71+1.96*sin(pi*(t+.218))
        m.ball(u,h*.343,-8.239,.862,h*.587,.84,'817962' if i%2 else '6a6b52',STONE,10)
        m.spray(u,h*.72,-7.629,1.82,1.412,'466438',LEAF)
        m.spray(u,h*.86,-8.268,2.753,1.801,'5d7636',LEAF)
    for j in range(4):
        v=-1.02-2.05*j
        for s in [-1,1]:
            m.rod((9.14+s*.357,-.32,v),(9.14+s*.357,3.12+.11*j,v),.086,WALNUT,WOOD,n=8)
        m.box(9.14,2.91+.11*j,v,1.193,.154,.169,OAK,WOOD)
        for side in [-1,1]:
            m.rod((9.14+.357*side,1.94+.11*j,v),(9.14-.357*side,2.81+.11*j,v),.048,OAK,WOOD,n=5)
    for j in range(15):
        v=-.72-.494*j
        h=3.051+j*.026
        m.box(9.14,h,v,.924,.106,.511,OAK,WOOD)
        for s in [-1,1]:
            m.box(9.14+s*.42,h+.185,v,.089,.362,.51,WALNUT,WOOD)
        m.box(9.14,h+.118,v,.753,.052,.514,'a8e0dd',STREAM)
    strip(m,[((8.78,3.19-.65*t*t,-.48+.69*t),(9.49,3.19-.65*t*t,-.48+.69*t))
             for t in [i/9 for i in range(10)]],'b7d9d9',STREAM)


def skiff(m):
    x,z=7.882,3.62
    first=len(m.rows)
    for s in [-1,1]:
        def at(i,t):
            u=i/16-1
            return x+u*1.71,-.215+.469*t+.236*u**4,z+s*(.357+.18*t)*(1-u*u)**.76
        for j in range(4):
            strip(m,[(at(i,j*.25),at(i,(j+1)*.25)) for i in range(33)],['553426','73432b','97572e','633821'][j],WOOD)
        for i in range(32):
            m.rod(at(i,1),at(i+1,1),.037,'bd8050',WOOD,n=5)
    for i in range(21):
        u=(i-10)*.135
        m.box(x+u,.011+u**4*.054,z,.128,.056,.826*(1-(u/1.71)**2)**.76,OAK,WOOD)
    for s in [-1,1]:
        board(m,x+s*.728,.215,z,.299,.087,.884,'af7042')
    m.rod((x-.81,.32,z-.188),(x+1.494,.416,z+.747),.032,'c3884f',WOOD,n=8)
    m.box(x+1.424,.411,z+.718,.56,.046,.189,'a36e3b',WOOD,-.386)
    move(m,first,(x,0,z),2)
    m.cable((x+1.669,.43,z),(8.8,.807,5.74),.374,.023,ROPE)


def lantern(m,x,y,z,s):
    m.lathe(x,y,z,[(h*s,r*s) for h,r in [(0,.26),(.052,.309),(.119,.28),(.15,.232)]],WALNUT,WOOD,8)
    m.lathe(x,y,z,[(.132*s,.191*s),(.53*s,.217*s)],'ffe6a1',LIGHT,8)
    for i in range(8):
        a=tau*i/8
        m.rod((x+.197*s*cos(a),y+.12*s,z+.197*s*sin(a)),(x+.227*s*cos(a),y+.56*s,z+.227*s*sin(a)),.019*s,WALNUT,WOOD,n=4)
    for t in [.143,.304,.511]:
        m.lathe(x,y,z,[(t*s,.225*s),((t+.024)*s,.225*s)],BRASS,METAL,8)
    m.lathe(x,y,z,[(h*s,r*s) for h,r in [(.532,.347),(.582,.356),(.64,.212),(.751,.081),(.784,0)]],IRON,METAL,8)
    m.ball(x,y+.784*s,z,.052*s,.075*s,.052*s,BRASS,METAL,8)


def walkway(m):
    hues=['97603c','925534','a36b48','ac7348','995d36','af754b']
    m.box(0,-.36,8.31,61,.88,5.46,WALNUT,WOOD)
    for j in range(10):
        for i in range(-5,5):
            board(m,(i+.5)*5.67+(j%3)*1.14,.184,5.876+j*.541,5.652,.212,.522,m.pick(hues),b=.016)
    for j in range(27):
        z=-5.44+j*.416
        board(m,1.47,.202,z,3.669,.161,.403,m.pick(hues),b=.014)
        for s in [-1,1]:
            u=1.47+s*1.471
            m.rod((u,.281,z),(u,.293,z),.031,IRON,n=7)
    for s in [-1,1]:
        x=1.47+s*1.72
        m.box(x,.074,0,.188,.263,11.38,WALNUT,WOOD)
        for i in range(5):
            v=-5.4+2.7*i
            board(m,x,.295,v,.211,1.715,.208,WALNUT)
            for y in [.292,1.032,1.145]:
                board(m,x,y,v,.248,.047,.243,BRASS if y==1.032 else OAK,b=.007)
            if i%2==0: lantern(m,x,1.161,v,.721)
            else: board(m,x,1.196,v,.298,.097,.298,OAK)
        for y,w in [(1,.124),(.561,.076)]:
            board(m,x,y,0,w,w,10.91,OAK)
    for xs in [[-12,-9.2,-6.4,-3.5,-.25],[3.19,5.8,8.8,11.8]]:
        for j,x in enumerate(xs):
            if abs(x-1.47)>2:
                m.rod((x,-.346,5.74),(x,1.188,5.74),.122,WALNUT,WOOD,n=10)
                for y in [.614,.949,1.133]:
                    m.lathe(x,y,5.74,[(0,.13),(.049,.13)],ROPE if y<1 else IRON)
            if j:
                for h in [.64,.971]:
                    m.cable((xs[j-1],h,5.74),(x,h,5.74),.127,.022,ROPE)
    # Landing stones join the bridge to the farm lane.
    for i in range(4):
        board(m,1.47,.112-i*.051,-5.817-i*.339,3.34,.224,.352,'978877',STONE)
    x=4.047
    m.lathe(x,.272,5.83,[(0,.216),(.195,.214),(.26,.114),(1.567,.113),(1.621,.19)],WALNUT,WOOD)
    lantern(m,x,1.89,5.83,1.351)
    lantern(m,-8.18,.29,6.325,.964)
    board(m,-7.37,.737,6.67,.871,.103,.557,OAK)
    for s in [-1,1]:
        for t in [-1,1]:
            m.rod((-7.37+.331*s,.283,6.67+.221*t),(-7.37+.264*s,.7,6.67+.142*t),.053,WALNUT,WOOD,n=6)
    # Woven creel, shallow tea tray and flexible bamboo fishing pole.
    for x,z,r,h in [(-6.194,6.551,.448,.631),(7.428,6.831,.784,.177)]:
        for i in range(13):
            radius=r*(.66+.33*i/12)
            m.lathe(x,.287+h*i/13,z,[(0,radius),(.082*h,radius+.02)],'d49952' if i%2 else '965829',WOOD,24)
        for i in range(22):
            a=i*tau/22
            m.rod((x+r*.656*cos(a),.29,z+r*.656*sin(a)),(x+r*cos(a),.29+h,z+r*sin(a)),.015,ROPE,WOOD,n=4)
        m.rod((x,.297,z),(x,.332,z),r*.71,'68401d',WOOD,n=22)
        if h>.4:
            for j in range(20):
                def handle(a):
                    return x+r*cos(a),.287+h+.451*sin(a),z
                m.rod(handle(j*pi/20),handle((j+1)*pi/20),.029,ROPE,WOOD,n=5)
        else:
            for j in range(125):
                a=j*2.4
                p=V((x+.46*cos(a)*j/125,.414+m.rand(0,.066),z+.441*sin(a)*j/125))
                m.leaf(p,p+V((.16*cos(a),.044,.193*sin(a))),.041,m.pick(['506727','819332','55642a']))
    def pole(t):
        return -1.22-1.51*t,.295+2.73*t-.936*t*t,6.67-3.06*t
    for j in range(11):
        m.rod(pole(j/11),pole((j+1)/11),.041-.0025*j,'c89147',WOOD,n=7)
        m.rod(pole(j/11),pole((j+.11)/11),.046-.0025*j,WALNUT,WOOD,n=6)
    m.rod(pole(1),(-2.73,-.14,3.61),.009,'ece1bc',CLOTH,n=4)
    m.lathe(-2.73,-.14,3.61,[(0,.066),(.099,.049),(.175,.019)],'ed3220',PAINT)

def farmhouse(m):
    x,z=3.92,-10.78
    m.box(x,.159,z,3.983,.318,3.168,'938374',STONE)
    m.box(x,1.198,z,3.674,1.88,2.785,'f6e6cb',PLASTER)
    for side in [-1,1]:
        u=x+side*1.836
        sheet(m,[(u,2.106,z-1.39),(u,2.106,z+1.39),(u,3.176,z)],[(0,1,2)],'ebd7b8',PLASTER)
        for j in range(3):
            m.box(u,1.33,z+.544*(j-1),.077,.741,.419,'403d34',WOOD)
        for s in [-1,1]:
            m.box(u,1.197,z+s*1.386,.146,1.89,.148,WALNUT,WOOD)
        # Downturned ceramic tiles with ridge caps, barge boards and rafters.
        for j in range(35):
            u=x+(j-17)*.127
            def roof(t):
                return u,3.262-1.374*t+.225*t*t,z+side*1.774*t
            for k in range(7):
                m.rod(roof(k/7),roof((k+1)/7),.077,m.pick(['a64b32','b8623e','984127','a65637']),TILE,.099,6)
            if not j%3:
                m.rod((u,3.123,z),(u,1.974,z+side*1.757),.066,WALNUT,WOOD,n=5)
        m.box(x,2.052,z+side*1.697,4.412,.149,.145,WALNUT,WOOD)
    # Porch roof, drain, wood shutters and two stone planters.
    for side in [-1,1]:
        for i in range(3):
            m.box(x+side*1.732,1.17+i*.164,z+1.534,.193,.131,.1,OAK,WOOD)
        u=x+side*1.242
        m.lathe(u,.016,z+1.97,[(0,.17),(.33,.261),(.401,.297),(.43,.26)],'ba6840',PAINT)
        for j in range(9):
            a=j*2.4
            m.leaf((u,.366,z+1.97),(u+.34*cos(a),.583+.11*sin(a*3),z+1.97+.328*sin(a)),.081,'597634')
            m.ball(u+.221*cos(a),.68+.093*sin(a*3),z+1.97+.221*sin(a),.061,.058,.061,'f38175',PAINT,6)
    for j in range(14):
        u=x-1.989+j*.306
        m.box(u,2.001,z+1.669,.111,.143,.398,OAK,WOOD)
    m.rod((x-2.28,3.304,z),(x+2.28,3.304,z),.133,'863b2b',TILE,n=10)
    for u in [x-1.211,x+1.211]:
        m.box(u,1.253,z+1.411,.834,.99,.076,WALNUT,WOOD)
        m.box(u,1.253,z+1.463,.712,.873,.032,'59706a',70)
        for j in [-1,0,1]:
            m.box(u+j*.224,1.253,z+1.5,.037,.911,.045,OAK,WOOD)
            m.box(u,1.253+j*.259,z+1.5,.813,.038,.045,OAK,WOOD)
        board(m,u,.747,z+1.519,1.014,.073,.31,'ceb596',STONE)
    for i in range(9):
        m.box(x+(i-4)*.103,1.061,z+1.426,.099,1.662,.084,OAK if i%2 else WALNUT,WOOD)
    m.frame(x,1.099,z+1.485,.986,1.766,WALNUT,.117,WOOD)
    for s in [-1,1]:
        m.ball(x+s*.088,1.089,z+1.538,.047,.047,.042,BRASS,METAL,8)
        m.rod((x+s*1.942,0,z+1.668),(x+s*1.942,2.073,z+1.668),.079,OAK,WOOD,n=8)
    for j in range(3):
        board(m,x,.19-.067*j,z+1.676+j*.248,1.536,.205,.274,'ae927a',STONE)
    for j in range(8):
        m.box(x+.861,2.994+j*.117,z-.294,.421,.107,.435,'925038',TILE)
    m.box(x+.861,3.925,z-.294,.58,.138,.59,'b7a389',STONE)
    for u in [6.15,7.86]:
        m.rod((u,0,-10.34),(u,1.871,-10.34),.053,WALNUT,WOOD,n=6)
    m.cable((6.15,1.793,-10.34),(7.86,1.793,-10.34),.122,.016,ROPE)
    for i in range(3):
        u=6.52+.51*i
        strip(m,[((u-.19,1.721-j*.105,-10.34+.061*sin(j+i)),(u+.19,1.721-j*.105,-10.36+.072*sin(j+i)))
                 for j in range(7)],['eadbbf','718f9c','f2edda'][i],CLOTH)


def scarecrow(m):
    x,z=7.457,-7.236
    m.rod((x,-.171,z),(x,2.359,z),.066,OAK,WOOD,n=8)
    m.rod((x-.994,1.779,z),(x+1,1.779,z),.051,OAK,WOOD,n=7)
    m.lathe(x,.851,z,[(0,.411),(.419,.262),(.767,.381),(.92,.49),(1.085,.142)],'496a81',CLOTH)
    m.ball(x,2.167,z,.311,.344,.285,'d8ab6b',CLOTH,12)
    for s in [-1,1]:
        m.rod((x+s*.204,1.633,z),(x+s*.794,1.755,z),.211,'587d92',CLOTH,.156,9)
        m.ball(x+s*.116,2.211,z+.27,.026,.032,.022,'38352f',PAINT,6)
        for j in range(8):
            m.rod((x+s*.764,1.75,z),(x+s*m.rand(.91,1.146),1.72+m.rand(-.141,.14),z+m.rand(-.12,.12)),.016,ROPE,WOOD,n=4)
    m.lathe(x,1.831,z,[(0,.232),(.083,.265),(.162,.217)],'b63022',CLOTH)
    m.rod((x,1.944,z+.24),(x+.27,1.485,z+.30),.083,'bc3523',CLOTH,.041,6)
    m.lathe(x,2.347,z,[(0,.606),(.044,.614),(.115,.343),(.322,.237),(.361,0)],'d79842',CLOTH,20)
    m.lathe(x,2.463,z,[(0,.352),(.072,.322)],'88542e',CLOTH,20)
    first=len(m.rows)
    m.ball(x+.911,1.928,z,.132,.109,.117,'437587',PAINT,8)
    m.ball(x+.817,2.017,z,.078,.082,.075,'315b70',PAINT,8)
    m.rod((x+.782,2.023,z),(x+.673,2.016,z),.036,BRASS,METAL,.003,5)
    move(m,first,(x+.91,1.831,z),9)


def landscape(m):
    # Sky encloses the ridges on all sides, including oblique close views.
    for side in [-31.9,31.9]:
        for cross in (False,True):
            q=[(side,y,z) if cross else (z,y,side)
               for y,z in [(-2,-31.9),(-2,31.9),(31,31.9),(31,-31.9)]]
            m.quad(*q,'74afd0',SKY,True)
    for layer in range(3):
        prev=None
        for j in range(257):
            x=(j-128)*.248
            z=-29.6+layer*5+.511*cos(x*.57+layer)
            a=x*.321+layer*4.111
            h=7.47-layer*2.18+(1.68-layer*.32)*(.83*sin(a)+.481*cos(a*1.7)+.17*sin(a*4.15))+.13*sin(6*a)+m.rand(-.108,.108)
            row=[(x,h*t-.025,z+(1-t)*4+.494*sin(x*1.361+t*3)) for t in [0,.42,.76,1]]
            if prev:
                for k in range(3):
                    m.quad(prev[k],row[k],row[k+1],prev[k+1],['6697a6','56837d','597947'][layer],HILL)
            prev=row
    m.box(0,-.476,-18.25,62,.959,25.41,'6c843a',89)
    m.box(0,-.54,.05,62,.276,11.86,'253e39',STONE)
    m.quad((-31,-.14,-5.73),(-31,-.14,5.742),(31,-.14,5.742),(31,-.14,-5.73),'196d62',WATER)
    for j in range(25):
        t=j/25
        board(m,1.47+2.451*t*t,.013,-5.641-3.368*t,1.916,.039,.32,'a08758',STONE)
    for j in range(58):
        x=m.rand(-22,22)
        z=m.rand(-18.33,-12.639)
        h=m.rand(2.19,4.86)
        if abs(x-4)<2.8:h*=.56
        m.rod((x,0,z),(x+.14,h*.82,z),.132,'504031',BARK,.051,6)
        for k in range(6):
            a=k*2.4
            tip=V((x+.841*cos(a),h*(.661+.061*k),z+.841*sin(a)))
            m.rod((x,h*.417,z),tip,.053,'53452b',BARK,.021,5)
            for l in range(6):
                b=l*1.62
                c=tip+V((.473*cos(b),m.rand(-.431,.613),.466*sin(b)))
                u=V((cos(b),.1,sin(b)))*m.rand(.649,1.103)
                v=V((.182,.977,.221))
                m.quad(c-u-v,c+u-v,c+u+v,c-u+v,m.pick(['4b702b','587531','457142','547d36','759331']),LEAF,True)
    # Fields of arching stalks with separate heads and irregular borders.
    for j in range(3180):
        x,z=m.rand(-16,16),m.rand(-11.46,-6.23)
        if abs(x-1.47-2.45*((z+5.64)/3.37)**2)<1.12 or (z< -8.52 and 1.7<x<8.21):continue
        h=.727+.092*sin(x*3+z*2)+m.rand(-.123,.173)
        p=V((x,-.006,z))
        for k in range(2):
            a=j*2.4+k*1.741
            d=V((cos(a),0,sin(a)))
            w=V((-sin(a),0,cos(a)))*.039
            tip=p+d*.137+V((.106,h,.041))
            bend=p.lerp(tip,.62)-d*.073
            strip(m,[(p-w,p+w),(bend-w,bend+w),(tip-w*.196,tip+w*.196)],m.pick(['b59835','bc9626','cfb346','8c8a31']),GRAIN)
            if not k:
                end=tip+V((.152,.117,.079))
                strip(m,[(tip-w*.76,tip+w*.76),(end-w,end+w),(end+V((.091,-.037,0)),end+V((.111,-.04,0)))],
                      m.pick(['f5c65b','ffe398','d59427']),GRAIN)
    for j in range(117):
        x=-17+j*.296
        if abs(x-1.47)<1.986:continue
        m.ball(x,-.076,m.rand(-5.84,-5.437),m.rand(.25,.617),m.rand(.145,.321),.411,m.pick(['747058','888264','686951']),STONE,8)
        if j%2:tuft(m,x,-.036,-5.725,m.rand(.327,.776))
    # Willow island meets the near bank. No square edges above the water.
    m.ball(-9.55,-.302,2.613,4.657,.582,4.083,'657a31',89,36)
    for j in range(78):
        a=m.rand(-2.011,.781)
        x,z=-9.55+4.287*cos(a),2.613+3.676*sin(a)
        m.ball(x,-.067,z,.433,m.rand(.19,.333),.36,m.pick(['6e7357','7a704e','8c8566']),STONE,8)
        tuft(m,x,.024,z,m.rand(.364,.851))
    for j in range(22):
        x=m.rand(-5.38,-3.916) if j<11 else m.rand(10.866,12.78)
        tuft(m,x,-.181,m.rand(2.55,4.522),m.rand(.929,1.738),j%3==0)
    for i in range(96):
        a=m.rand(0,tau)
        x,z=-8.244+2.436*cos(a),2.55+2.259*sin(a)
        m.spray(x,.117,z,.66,m.rand(.318,.638),'759443',GRASS)


def shore(m):
    # Understory hides the limit of the paddy and ties the tree trunks together.
    for j in range(481):
        x=m.rand(-28,28)
        z=m.rand(-16.11,-11.391)
        h=m.rand(.97,2.86)
        m.spray(x,-.11,z,h*1.259,h,m.pick(['355e34','54712c','668541','44582a']),LEAF)
    for s in [-1,1]:
        m.ball(23*s,-.761,-.67,8.27,1.51,9.42,'5d753b',89,24)
        for j in range(57):
            x=s*m.rand(15.9,25.6)
            z=m.rand(-16.8,5.9)
            h=m.rand(2.71,6.43)
            m.rod((x,-.25,z),(x,h*.77,z),.111,'4f3725',BARK,.049,5)
            for k in range(4):
                m.spray(x+.786*cos(k*2.4),h*.273,z+.863*sin(k*2.4),3.32,h*.852,'50713b',LEAF)
                m.spray(x,.136,z+.453,2.337,2.61,'668537',LEAF)
    for j in range(123):
        x,z=m.rand(-11.34,-5.986),m.rand(.028,5.47)
        r=((x+9.55)/4.657)**2+((z-2.613)/4.083)**2
        if r>.841:continue
        y=.582*(1-r)**.5-.31
        m.spray(x,y,z,.682,m.rand(.201,.728),'699040',GRASS)
        if j%4==0:
            m.rod((x,y,z),(x,y+.295,z),.009,'648537',PAINT,n=4)
            m.ball(x,y+.295,z,.064,.051,.064,'ffd859',PAINT,6)
    # A continuous field under the individual ears. The dirt lane is clear.
    for j in range(18):
        z=-6.561-.28*j
        u=min(5.18,1.47+2.45*((z+5.64)/3.37)**2)
        for side in [-1,1]:
            edge=u+side*1.137 if z> -8.5 else (-.17 if side<0 else 8.71)
            end=side*16
            m.box((end+edge)/2,.143,z,abs(end-edge),.277,.293,'98822c',85)
    for j in range(72):
        a=tau*j/72
        x,z=10.241+1.781*cos(a),-7.43+.693*sin(a)
        m.spray(x,.096,z,.91,m.rand(.69,2.584),'6d8932',LEAF)


def compose(m):
    m.body=m.body[:0]
    landscape(m)
    farmhouse(m)
    scarecrow(m)
    willow(m)
    walkway(m)
    wheel(m)
    skiff(m)
    lotus_beds(m)
    shore(m)
    kumquat(m,5.64,.29,7.12,.831)
    # Grasses fringe the paddies, softening the transition to the stone edge.
    for i in range(183):
        x=m.rand(-16,16)
        if abs(x-1.47)>1.817:
            m.spray(x,0,m.rand(-6.43,-5.923),1.13,m.rand(.317,.736),'9e9733',GRASS)
    # Small glints of fireflies above the lotus beds, visible after dusk.
    first=len(m.rows)
    for i in range(63):
        x=m.rand(-10.69,10.38)
        if abs(x-1.47)>2.04:
            y,z=m.rand(.21,1.939),m.rand(-5.03,4.09)
            m.quad((x-.088,y-.088,z),(x+.088,y-.088,z),(x+.088,y+.088,z),(x-.088,y+.088,z),'ffee95',94,True)
    for a in m.rows[first:]:
        a[:,:,11]=34

