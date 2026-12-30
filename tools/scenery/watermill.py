"""Valley gristmill. River flows towards -X; waterline is Y=-.46."""
from .model import *
from .props import board
from .deep import disc, group, label, rim
from .projection import place
from .watermill_grove import fir, hardwood, herb, ridges

BANK, VALLEY, ROCK, MASONRY, TILE, LIME, WINDOW, LANTERN = range(78,86)
CASCADE, SPRAY, SMOKE = range(90,93)
BEAM, PINEWOOD, HONEY, COPPER, WHITE = '663c24','93562d','bf8147','a86031','f9e7c1'
X,Y,Z=1.12,2.03,-1.35


def beam(m,a,b,w,d=None,c=BEAM,tag=WOOD):
    v=Vector(b)-Vector(a)
    y=v.normalized()
    x=y.cross(Vector((0,0,1) if abs(y.z)<.96 else (1,0,0))).normalized()
    k=len(m.rows)
    m.box(0,0,0,w,v.length,d or w,c,tag)
    place(m,k,(Vector(a)+Vector(b))*.5,x,y,x.cross(y))


def bank(x,side):
    if side==1:
        return 2.14+.27*sin(x*1.39)+.25*sin(x*.71)+.37*sin(x*.29)
    return -7.53+1.29*sin(x*.46)+.58*sin(x*1.18)


def slope(x,d,side):
    return min(1,max(0,(d-(7 if side>0 else 1))*.234))*(.48+.41*sin(x*.37+d*.56)+.34*cos(d*.89)+.19*cos(x*1.49))


def landscape(m):
    label(m,0,0,-31,2,2,VALLEY)
    ridges(m)
    m.quad((-31,-.46,6),(31,-.46,6),(31,-.46,-13),(-31,-.46,-13),'459289',WATER)
    for s in (-1,1):
        verts=[];idx=[]
        for i in range(125):
            x=i*.5-31
            for j,d in enumerate([-.96,-.19,.24,.73,1.35,2,3,4,5,6,7,8,9,10,11,12,14,16,19,22,25,28]):
                z=bank(x,s)+s*d
                y=[-1.71,-.51,-.18,0][j] if j<4 else slope(x,d,s)
                verts.append((x,y,s*min(30,s*z)))
                if j and i:
                    k=len(verts)-1
                    idx.extend([[k-23,k-22,k],[k-23,k,k-1]] if s==1 else [[k-23,k,k-22],[k-23,k-1,k]])
        m.mesh(verts,idx,'87a949',BANK)
        for i in range(126):
            x=m.rand(-26,26)
            if s>0 and -6.26<x<-3.28:continue
            d=m.rand(-.68,.36)
            r=m.rand(.17,.73)*(1.52 if abs(x)>10 else 1)
            m.ball(x,-.443+.37*d,bank(x,s)+s*d,r,r*m.rand(.47,1.03),r*.77,m.pick(['a9a39b','807865','696861','56544c']),ROCK,7)
        for i in range(183):
            x=m.rand(-24,24)
            if s>0 and -6.35<x<-3.19:continue
            d=m.rand(-.37,1.08)
            h=m.rand(.46,1.57)
            if s>0 and abs(x)<8:h*=.63
            herb(m,x,min(-.055,-.341+d*.468),bank(x,s)+s*d,h,d<.43,i%6==0 and d>.44)
        # Leave a view through the forest towards the central saddle.
        for i in range(41):
            x=-23.45+i*1.166+m.rand(-.42,.42)
            d=m.rand(9.51,17.5) if s>0 else m.rand(5.7,14.5)
            z=bank(x,s)+s*d
            h=m.rand(5.19,10.72)
            if s<0 and -6<x<9:h*=.56
            fir(m,x,slope(x,d,s),z,h,False)
        for i in range(15):
            x=-21+i*3+m.rand(-1.04,1.04)
            d=m.rand(7.5,10.51) if s>0 else m.rand(1.96,5.61)
            if s<0 and -8<x<7:continue
            fir(m,x,slope(x,d,s),bank(x,s)+s*d,m.rand(5.16,9.34),True)
        for i in range(81):
            x=m.rand(-21,21)
            d=m.rand(6.5,11) if s>0 else m.rand(1.08,6)
            herb(m,x,slope(x,d,s)-.09,bank(x,s)+s*d,m.rand(.43,1.43),False,i%4==0)
    for x,z,h in [(-11.84,2.89,8.69),(11.95,3.34,7.78),(7.69,-9.66,5.75)]:
        hardwood(m,x,0,z,h,True)
    for x,z,h in [(-14.2,-10.4,7.35),(-10.14,-10.5,6.19),(-3.12,-11.72,4.66),
                  (2.52,-12.4,4.13),(13.24,-8.07,7.13),(-8.19,11.46,6.03),
                  (5.17,12.26,6.25),(14.76,6.28,7.31)]:
        s=1 if z>0 else -1
        d=(z-bank(x,s))*s
        hardwood(m,x,slope(x,d,s),z,h)
    for s in (-1,1):
        for i in range(12):
            z=m.rand(-9,3)
            x=s*m.rand(23,26.8)
            m.ball(x,-.48,z,2.7,1.31,1.39,'796c58',ROCK,8)
            fir(m,x,.17,z,m.rand(4.18,8.67),False)
    # Loose small stones and earth around the worn footpath.
    for i in range(159):
        x=m.rand(-14,14)
        z=5.68+.34*sin(.414*x)+m.rand(-1.16,1.16)
        r=m.rand(.037,.121)
        if i%8==0:r*=2.72
        m.ball(x,-.016,z,r,.014+r*.181,.77*r,m.pick(['b29e80','a59780','bca98f','867459']),ROCK,6)
    for i in range(161):
        x=m.rand(-15,15)
        z=m.rand(7.51,9.41) if abs(x)<9 else m.rand(3.7,8.49)
        herb(m,x,-.06,z,m.rand(.29,.77),False,i%4==0)


def lamp(m,x,y,z,s=1,kind=LIGHT):
    m.lathe(x,y,z,[(-.39*s,.203*s),(-.307*s,.228*s),(-.273*s,.157*s),(.205*s,.208*s),(.227*s,.301*s),(.414*s,.076*s),(.5*s,.031*s)],IRON,METAL,8)
    m.lathe(x,y,z,[(-.267*s,.197*s),(.209*s,.245*s)],'ffb94c',kind,8)
    for i in range(4):
        a=(i+.5)*pi/2
        m.rod((x+.216*s*cos(a),y-.291*s,z+.216*s*sin(a)),(x+.251*s*cos(a),y+.25*s,z+.251*s*sin(a)),.023*s,IRON,n=5)


def wheel(m):
    # Millrace carried above a stone pier, with a projecting timber lip.
    m.box(X,1.03,-3.55,1.01,3.84,1.24,'96806d',MASONRY)
    board(m,X,2.98,-3.55,1.29,.22,1.51,'af9782',ROCK)
    disc(m,X,Y,-2.049,.247,3.34,IRON)
    for x in (-.69,1.43):
        m.box(x,2.06,-3.65,.247,5.88,.247,BEAM,WOOD)
        beam(m,(x,3.44,-3.65),(x,4.88,-2.059),.196)
        m.box(x,4.822,-2.69,.238,.234,2.34,BEAM,WOOD)
    board(m,.018,4.977,Z,3.63,.134,1.07,PINEWOOD)
    for z in (Z-.574,Z+.574):
        board(m,.018,5.174,z,3.64,.416,.125,HONEY)
        for x in (-1.34,-.11,1.54):
            m.box(x,5.163,z,.088,.452,.164,IRON,METAL)
    m.box(.12,5.134,Z,3.44,.041,.957,'a5e4e3',CASCADE)
    for i in range(14):
        def point(t,v):
            return (1.834+.67*t,5.153-1.68*t*t,Z+v*(.476+.064*t))
        a,b=i/14,(i+1)/14
        m.quad(point(b,1),point(b,-1),point(a,-1),point(a,1),'cae6e4',CASCADE,True)
    # Water returning off the descending buckets.
    for j in range(12):
        x=X+2.195+j*.032
        z=Z+m.rand(-.511,.52)
        h=Y+m.rand(-.08,.64)
        d=m.rand(.14,.57)
        m.quad((x+d,-.461,z),(x+d+.036,-.461,z+.062),(x+.034,h,z+.064),(x,h,z),'a6ccc9',CASCADE,True)
    k=len(m.rows)
    for i in range(32):
        a=tau*i/32
        j=len(m.rows)
        for s in (-1,1):
            m.box(2.331,0,s*.597,.256,.463,.162,m.pick([PINEWOOD,HONEY,OAK]),WOOD)
            m.box(2.393,0,s*.688,.049,.471,.023,IRON,METAL)
            if i%4==0:
                m.box(1.32,0,s*.571,2.207,.189,.191,PINEWOOD,WOOD)
                m.box(2.31,0,s*.694,.35,.123,.038,'44352c',METAL)
                disc(m,2.32,0,.743*s,.052,.059,BRASS,n=8)
                beam(m,(1.28,0,s*.57),(2.154,.611,s*.57),.094,c=HONEY)
        m.box(2.421,.02,0,.402,.101,1.109,m.pick([BEAM,PINEWOOD,OAK]),WOOD)
        m.box(2.256,.213,0,.087,.42,1.05,BEAM,WOOD)
        place(m,j,(X,Y,Z),(cos(a),sin(a),0),(-sin(a),cos(a),0),(0,0,1))
    disc(m,X,Y,Z,.466,1.54,BEAM,WOOD,28)
    for s in (-1,1):
        rim(m,X,Y,Z+s*.722,.452,.064,IRON)
        disc(m,X,Y,Z+s*.8,.373,.096,IRON)
        disc(m,X,Y,Z+s*.88,.248,.136,COPPER,n=12)
        for i in range(8):
            disc(m,X+.303*cos(i*pi/4),Y+.303*sin(i*pi/4),Z+.858*s,.03,.041,BRASS,n=6)
    group(m,k,50)
    for i in range(68):
        x=X+m.rand(-1.24,1.84)
        m.ball(x,-.41,Z+m.rand(-.81,1.08),.029,.053,.029,'ddfcff',SPRAY,5)
        # One phase per bead, so vertices stay together as the splash falls.
        m.rows[-1][:,:,12]=i/68


def casement(m,x,y,z,boxes=True):
    m.box(x,y,z,1.252,1.536,.177,'385464',WINDOW)
    m.frame(x,y,z+.113,1.394,1.679,BEAM,.132,WOOD)
    m.frame(x,y,z+.141,1.249,1.52,HONEY,.046,WOOD)
    for i in (-1,1):
        m.box(x,y+.264*i,z+.149,1.253,.049,.05,PINEWOOD,WOOD)
        for j in range(3):
            m.box(x+i*(.795+j*.13),y,z+.047,.124,1.55,.097,'406159',WOOD)
        for j in (-1,1):
            m.box(x+i*.926,y+j*.494,z+.105,.391,.087,.044,'233634',METAL)
    m.box(x,y,z+.161,.068,1.572,.089,BEAM,WOOD)
    board(m,x,y-.936,z+.126,1.69,.165,.486,'d0b492',ROCK)
    if boxes:
        board(m,x,y-.802,z+.344,1.504,.244,.337,PINEWOOD)
        for i in (-1,1):
            m.box(x+.593*i,y-.803,z+.356,.046,.258,.361,IRON,METAL)
        for i in range(6):
            xx=x-.626+.246*i
            herb(m,xx,y-.71,z+.336,.523,False,True)
            for j in range(3):
                m.ball(xx+m.rand(-.105,.105),y-m.rand(.339,.557),z+.479,.083,.073,.078,
                       m.pick(['d33026','ffa22b','fff4dc','e15543']),PAINT,6)


def cottage(m):
    x,z=-5.25,-3.98
    m.box(x,-.324,z+.311,7.61,1.86,6.752,'645647',MASONRY)
    for side in (-1,1):
        for i in range(4):
            for front in (True,False):
                extent=3.835 if front else 3.367
                q=-extent
                while q<extent-.01:
                    b=min(q+m.rand(.521,1.016),extent)
                    if extent-b<.304:b=extent
                    u=(q+b)*.5
                    w=b-q-.021
                    xx,zz=(u,side*3.366) if front else (side*3.795,u)
                    board(m,x+xx,.401-i*.312,z+.311+zz,w if front else .14,.299,.14 if front else w,
                          m.pick(['9a8b73','978676','b4a58c','938474','817464']),MASONRY,.029)
                    q=b
    board(m,x,.581,z+.311,7.746,.194,6.936,'a5917c',ROCK)
    m.box(x,2.518,z,7.16,3.748,5.374,WHITE,LIME)
    for s in (-1,1):
        face=z+s*2.71
        for y in (.811,3.796,4.243):
            m.box(x,y,face,7.367,.217,.189,BEAM,WOOD)
        for dx in (-3.497,-1.168,1.168,3.497):
            m.box(x+dx,2.521,face,.181,3.69,.204,BEAM,WOOD)
            for j in (-1,1):
                if abs(dx+j*.78)<3.51:
                    beam(m,(x+dx,3.164,face),(x+dx+j*.72,3.8,face),.135,.136)
        for dx in (-2.32,2.32):
            k=len(m.rows)
            casement(m,0,2.32,0)
            place(m,k,(x+dx,0,face),(s,0,0),(0,1,0),(0,0,s))
        for i in range(9):
            m.box(x+(i-4)*.178,1.989,face+.094*s,.171,2.622,.123,m.pick([PINEWOOD,OAK,'a56637']),WOOD)
        for y in (1.064,2.676):
            m.box(x,y,face+.183*s,1.581,.119,.06,BEAM,WOOD)
            m.box(x-.479*s,y,face+.222*s,.609,.068,.046,IRON,METAL)
        m.frame(x,2.039,face+.147*s,1.767,2.789,BEAM,.179,WOOD)
        m.ball(x+.563,1.872,face+.26*s,.083,.083,.09,BRASS,METAL)
        board(m,x,.641,face+.254*s,2.18,.165,.63,'c1af94',ROCK)
        # Gable, verges and the half-timbered end wall.
        end=x+3.58*s
        m.mesh([(end,4.32,z-2.69),(end,4.32,z+2.69),(end,7.08,z)],[[0,1,2],[2,1,0]],WHITE,LIME)
        for y in (.811,3.794,4.276):
            m.box(end,y,z,.194,.193,5.49,BEAM,WOOD)
        for i in range(-2,3):
            h=2.68-abs(i)*.911
            m.box(end,4.31+h*.5,z+i*.914,.176,h,.155,BEAM,WOOD)
        m.box(end,2.321,z,.204,3.545,.176,BEAM,WOOD)
        for j in (-1,1):
            k=len(m.rows)
            casement(m,0,2.319,0,False)
            place(m,k,(end,0,z+j*1.29),(0,0,-s),(0,1,0),(s,0,0))
            beam(m,(end,6.953,z),(end,4.24,z+j*2.46),.176,c=PINEWOOD)
        # Staggered tile courses with actual eave relief.
        for i in range(13):
            # Convex clay pans overlap down the slope, including the exposed lip.
            for j in range(27):
                origin=x-4+j*.296
                verts=[];faces=[]
                hue=m.pick(['a35236','af5d3f','89402b','b36a48','a55c41','98422a'])
                for t,lift in ((i/13,0),((i+1.07)/13,.072),((i+1.07)/13,.014)):
                    for k in range(5):
                        u=k/4
                        verts.append((origin+.294*u,7.169-3.012*t+lift+.043*sin(u*pi),z+s*t*3.29))
                for k in range(4):
                    for a in (k,k+5):
                        faces.extend([[a,a+1,a+6],[a,a+6,a+5]])
                m.mesh(verts,faces if s<0 else [f[::-1] for f in faces],hue,TILE)
        m.quad((x-4,4.137,z+s*3.29),(x+4,4.137,z+s*3.29),
               (x+4,7.139,z),(x-4,7.139,z),'643321',TILE,True)
        for i in range(17):
            xx=x+(i-8)*.489
            beam(m,(xx,6.99,z),(xx,4.011,z+3.343*s),.143,c=BEAM)
        m.box(x,4.044,z+s*3.29,8.13,.185,.174,BEAM,WOOD)
        m.rod((x-4.069,4.06,z+s*3.43),(x+4.069,4.06,z+s*3.43),.096,COPPER,n=12)
    for i in range(21):
        a=x-4.04+i*.385
        m.rod((a,7.176,z),(a+.397,7.176,z),.152,m.pick(['91422c','b45e38','ab4b31']),PAINT,.129,12)
    m.box(-7.33,6.72,-4.63,.988,2.98,.92,'b28260',MASONRY)
    for y in (7.853,8.129):
        board(m,-7.33,y,-4.63,1.193,.171,1.19,'9e6347',ROCK)
    for i in (-1,1):
        m.lathe(-7.33+i*.231,8.2,-4.63,[(0,.2),(.38,.16),(.4,.204),(.49,.205)],'af563a',PAINT)
    for i in range(7):
        label(m,-7.33,8.696+i*.42,-4.63,1.49,1.51,SMOKE)
    for i in (-1,1):
        beam(m,(x+i*.989,2.961,-1.16),(x+i*.989,3.414,-.427),.093)
        beam(m,(x+i*.989,3.681,-1.209),(x+i*.989,3.443,-.287),.107,c=PINEWOOD)
    for i in range(11):
        beam(m,(x+(i-5)*.214,3.74,-1.217),(x+(i-5)*.214,3.511,-.26),.213,.099,m.pick([OAK,PINEWOOD,HONEY]))
    lamp(m,x,3.067,-.642,.834)
    m.rod((x,3.334,-.642),(x,3.66,-.642),.024,IRON)
    # Dormer with small circular mullioned attic window.
    m.box(x,5.552,-2.732,1.736,1.284,1.799,WHITE,LIME)
    m.mesh([(x-.867,6.18,-1.822),(x+.867,6.18,-1.822),(x,7.087,-1.822)],[[0,1,2]],WHITE,LIME)
    for s in (-1,1):
        m.box(x+s*.824,5.521,-1.788,.137,1.31,.16,BEAM,WOOD)
        m.quad((x+1.094*s,6.051,-1.44),(x+1.094*s,6.051,-3.987),
               (x,7.123,-3.987),(x,7.123,-1.44),'ad6841',TILE,True)
        m.rows[-1][:,:,6:8]*=(.313,.46)
        beam(m,(x+1.094*s,6.049,-1.424),(x+1.094*s,6.049,-3.98),.137)
        beam(m,(x,7.107,-1.422),(x+1.093*s,6.041,-1.422),.147)
    disc(m,x,5.807,-1.79,.484,.144,'45646a',WINDOW,32)
    rim(m,x,5.807,-1.688,.492,.089,BEAM,WOOD,32)
    m.box(x,5.807,-1.672,.052,.955,.058,HONEY,WOOD)
    m.box(x,5.807,-1.672,.941,.055,.06,HONEY,WOOD)


def footbridge(m):
    def deck(t,dx=0,h=0):
        return (-5.25+1.05*t+dx,.728-.664*t+h,-.941+4.88*t)
    for i in range(20):
        t=(i+.5)/20
        board(m,*deck(t,0,-.082),2.527,.164,.241,m.pick([HONEY,'a96939','b57644','a46f44']))
        for dx in (-.913,.913):
            m.rod(deck(t,dx),deck(t,dx,.014),.029,IRON,n=6)
    for s in (-1,1):
        dx=1.131*s
        beam(m,deck(0,dx,-.204),deck(1,dx,-.204),.229)
        beam(m,deck(0,dx,.936),deck(1,dx,.936),.128,c=PINEWOOD)
        for i in range(5):
            a,b=i*.25,(i+1)*.25
            x,y,z=deck(a,dx)
            m.box(x,y*.5+.069,z,.163,y+1.9,.163,BEAM,WOOD)
            for h in (.134,.846):
                m.box(x,y+h,z,.185,.081,.185,IRON,METAL)
            board(m,x,y+1.018,z,.262,.125,.262,HONEY)
            if i in (0,4):lamp(m,x,y+1.324,z,.642)
            if i<4:
                for lo,hi in ((.161,.891),(.891,.161)):
                    beam(m,deck(a,dx,lo),deck(b,dx,hi),.069,c=PINEWOOD)


def provisions(m):
    for i in range(11):
        board(m,7.183+.237*i,.121,3.434,.232,.231,1.861,m.pick([OAK,PINEWOOD,HONEY]))
    for x,z,s in [(7.716,3.07,1.21),(8.723,3.08,1.13),(9.2,3.94,.86),(8.223,3.923,.92)]:
        m.lathe(x,.237,z,[(h*s,w*s) for h,w in [(0,.28),(.084,.383),(.38,.418),(.793,.358),(.927,.197),(1,.124),(1.136,.192)]],
                m.pick(['e9c985','d8af6f','f0d7a2']),CLOTH,16)
        for h,r,c in [(.29,.418,'a43d2b'),(.394,.422,'a43d2b'),(.989,.153,BEAM)]:
            m.lathe(x,.237,z,[(h*s,r*s),((h+.047)*s,r*s)],c,CLOTH,16)
    for x,y,z,s in [(6.967,.237,3.893,.849),(6.733,0,2.78,1.26),(-8.372,.677,-.496,.885)]:
        m.lathe(x,y,z,[(a*s,b*s) for a,b in [(0,.356),(.457,.417),(.998,.354)]],OAK,WOOD)
        for a,b in [(.088,.384),(.432,.426),(.894,.383)]:
            m.lathe(x,y,z,[(a*s,b*s),((a+.066)*s,b*s)],IRON,METAL)
        m.ball(x,y+.991*s,z,.332*s,.092*s,.322*s,'ffd376',CLOTH)
    for x in (-9.64,6.377):
        z=3.801
        m.lathe(x,0,z,[(0,.263),(.16,.237),(.21,.175),(.62,.124)],'827866',ROCK,8)
        m.box(x,1.643,z,.164,2.495,.179,BEAM,WOOD)
        m.box(x+.216,2.739,z,.786,.134,.162,PINEWOOD,WOOD)
        beam(m,(x,2.271,z),(x+.364,2.739,z),.079)
        lamp(m,x+.49,2.305,z,.886,LANTERN)
    for i in range(4):
        board(m,-7.262,.632,3.697+.211*i,3.281,.117,.198,HONEY)
    for i in range(3):
        board(m,-7.262,1.019+.2*i,3.531,3.281,.187,.091,PINEWOOD)
    for x in (-8.553,-5.963):
        for z in (3.617,4.279):
            m.box(x,.334,z,.16,.67,.153,BEAM,WOOD)
        m.box(x,.82,3.632,.142,1.51,.147,BEAM,WOOD)
        m.box(x,.988,3.982,.157,.116,.902,PINEWOOD,WOOD)
        m.box(x,.791,4.288,.118,.393,.116,BEAM,WOOD)


def sluice(m):
    for x in (4.196,5.622):
        m.box(x,.526,1.947,.164,2.85,.251,BEAM,WOOD)
        board(m,x,1.944,1.947,.266,.153,.35,HONEY)
        board(m,x,-.231,1.947,.503,.924,.646,'948d78',MASONRY)
        beam(m,(x,1.11,1.948),(x,-.191,3.117),.113)
    m.box(4.909,1.676,1.947,1.856,.193,.302,PINEWOOD,WOOD)
    disc(m,4.909,1.657,2.181,.067,.557,IRON)
    k=len(m.rows)
    rim(m,4.909,1.657,2.455,.314,.035,COPPER)
    for i in range(3):
        a=pi*i/3
        beam(m,(4.909-.311*cos(a),1.657-.311*sin(a),2.455),(4.909+.311*cos(a),1.657+.311*sin(a),2.455),.041,c=IRON,tag=METAL)
    group(m,k,52)
    k=len(m.rows)
    for i in range(7):
        m.box(4.909,-.514+i*.19,1.943,1.306,.183,.141,m.pick([OAK,PINEWOOD,HONEY]),WOOD)
    for x in (4.469,5.349):
        m.box(x,.039,2.036,.067,1.33,.068,IRON,METAL)
    m.box(4.909,1.241,1.933,.089,1.56,.09,IRON,METAL)
    group(m,k,51)
    k=len(m.rows)
    disc(m,4.909,1.657,2.447,.093,.148,COPPER)
    disc(m,5.219,1.657,2.558,.044,.212,PINEWOOD,WOOD)
    group(m,k,52)


def compose(m):
    m.body=m.body[:0]
    landscape(m)
    cottage(m)
    wheel(m)
    footbridge(m)
    sluice(m)
    provisions(m)
    m.sheets=np.concatenate([t for t in m.rows if t[0,0,10]==SMOKE])
    m.rows=[t for t in m.rows if t[0,0,10]!=SMOKE]


def editable(scene,mesh,faces):
    """Retain separate editable trees, ridges and machinery in the .blend."""
    from .preview import split_objects
    tag,part=faces[:,10],faces[:,11]
    groups=np.zeros(len(tag),dtype=int)
    groups[np.isin(tag,[78,80,88,89])]=1
    groups[tag==76]=2
    groups[tag==82]=3
    groups[np.isin(tag,[90,91,92])]=4
    groups[tag==79]=5
    for t in (93,94,95):groups[tag==t]=t
    for pid in (50,51,52):groups[part==pid]=pid
    tree=np.isin(tag,[BARK,LEAF,PINE,86,87,96])
    groups[tree]=100+faces[tree,8]+faces[tree,9]*16
    names={0:'Mill and furniture',1:'Riverbanks',2:'Stream',3:'Roof tiles',4:'Spray and vapour',
           5:'Sky proxy',50:'Wheel',51:'Gate',52:'Handle',93:'Foothills',94:'Pass',95:'Peaks'}
    groups[tag==SMOKE]=5
    origins={50:(X,-Z,Y),51:(4.909,-1.943,.039),52:(4.909,-2.455,1.657)}
    split_objects(scene,mesh,tag,groups,names,origins,'Mill')


def preview_materials(scene,models):
    """Pack the shared CC0 scans for portable material preview in Blender."""
    import bpy
    from .preview import pack_scans
    pack_scans(models,'Mill',{WOOD:0,ROCK:2,MASONRY:2,TILE:2,BANK:4,LIME:6,BARK:10,86:10,LEAF:14,PINE:15})
    for tag in (LIGHT,LANTERN):
        lamp=bpy.data.materials[f'Mill finish {tag}'].node_tree.nodes.get('Principled BSDF')
        lamp.inputs['Emission Color'].default_value=(1,.45,.13,1)
        lamp.inputs['Emission Strength'].default_value=2.45
    water=bpy.data.materials[f'Mill finish {WATER}'].node_tree.nodes.get('Principled BSDF')
    water.inputs['Roughness'].default_value=.163
    water.inputs['Metallic'].default_value=.392
    scene.world=bpy.data.worlds.new('Mountain daylight')
    finish_preview(scene)
    scene.camera.location=(3.18,-19.33,7.46)
    scene.camera.rotation_euler=(Vector((0,1.6,2.843))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=26.6
    scene.render.resolution_x=1280
    scene.render.resolution_y=720
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.cycles.use_denoising=True
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='VERTEX'


def finish_preview(scene):
    """Cycles preview for the editable asset, independent of the live WebGL effects."""
    import bpy
    world=scene.world
    world.use_nodes=True
    nodes=world.node_tree.nodes
    link=world.node_tree.links.new
    sky=nodes.new('ShaderNodeTexSky')
    sky.sky_type='HOSEK_WILKIE'
    sky.sun_direction=(-.48,-.57,.67)
    sky.turbidity=3.1
    sky.location=(-460,40)
    background=nodes.get('Background')
    # Bright horizon and cool diffuse skylight under the dense tree canopy.
    tint=nodes.new('ShaderNodeMixRGB')
    tint.location=(-188,260)
    tint.blend_type='ADD'
    tint.inputs[0].default_value=1.
    tint.inputs[2].default_value=(.272,.422,.609,1.)
    link(sky.outputs[0],tint.inputs[1])
    link(tint.outputs[0],background.inputs['Color'])
    background.inputs['Strength'].default_value=1.26
    sun=next(o for o in scene.objects if o.type=='LIGHT' and o.data.type=='SUN')
    sun.rotation_euler=(.74,-.51,0.)
    sun.data.angle=.135
    sun.data.energy=3.19
    sun.data.color=(1.,.866,.723)
    scene.view_settings.exposure=.14
    for index,name in enumerate(('Foothills','Pass','Peaks')):
        ridge=scene.objects[name]
        ridge.scale=(1.32+.24*index,1.32+.24*index,1.)
        ridge.data.polygons.foreach_set('use_smooth',np.ones(len(ridge.data.polygons),dtype=bool))
        modifier=ridge.modifiers.new('Soften ridge creases','SUBSURF')
        modifier.levels=1
        modifier.render_levels=2
        mat=ridge.data.materials[0]
        surface=mat.node_tree.nodes.get('Principled BSDF')
        surface.inputs['Emission Color'].default_value=(.286,.489,.687,1.)
        surface.inputs['Emission Strength'].default_value=(.043,.112,.214)[index]
        surface.inputs['Roughness'].default_value=1.
    for tag in (WATER,BANK,WINDOW,CASCADE):
        mat=bpy.data.materials[f'Mill finish {tag}']
        nodes=mat.node_tree.nodes
        link=mat.node_tree.links.new
        surface=nodes.get('Principled BSDF')
        if tag==WINDOW:
            surface.inputs['Roughness'].default_value=.13
            surface.inputs['Metallic'].default_value=.481
            surface.inputs['Emission Color'].default_value=(.13,.187,.236,1.)
            surface.inputs['Emission Strength'].default_value=.48
            continue
        pos=nodes.new('ShaderNodeNewGeometry')
        pos.location=(-1630,-596)
        if tag==BANK:
            # Use the riverbank's world Y to follow the footpath behind the bridge.
            separate=nodes.new('ShaderNodeSeparateXYZ')
            separate.location=(-1390,-460)
            link(pos.outputs['Position'],separate.inputs[0])
            def math_node(op,a,b,x):
                node=nodes.new('ShaderNodeMath')
                node.operation=op
                node.location=(x,-460)
                link(a,node.inputs[0])
                if isinstance(b,float):node.inputs[1].default_value=b
                else:link(b,node.inputs[1])
                return node.outputs[0]
            curve=math_node('MULTIPLY',separate.outputs['X'],.414,-1180)
            curve=math_node('SINE',curve,0.,-980)
            curve=math_node('MULTIPLY_ADD',curve,.337,-780)
            curve.node.inputs[2].default_value=5.73
            distance=math_node('ADD',curve,separate.outputs['Y'],-580)
            distance=math_node('ABSOLUTE',distance,0.,-360)
            blend=nodes.new('ShaderNodeMixRGB')
            blend.location=(112,-168)
            mask=nodes.new('ShaderNodeMapRange')
            mask.location=(-160,-449)
            mask.inputs['From Min'].default_value=.81
            mask.inputs['From Max'].default_value=1.236
            link(distance,mask.inputs[0])
            link(mask.outputs[0],blend.inputs[0])
            blend.inputs[1].default_value=(.396,.236,.114,1.)
            link(surface.inputs['Base Color'].links[0].from_socket,blend.inputs[2])
            dirt=nodes.new('ShaderNodeTexNoise')
            dirt.location=(-368,-886)
            dirt.inputs['Scale'].default_value=16.
            dirt.inputs['Detail'].default_value=5.
            link(pos.outputs['Position'],dirt.inputs['Vector'])
            texture=nodes.new('ShaderNodeMixRGB')
            texture.location=(340,-190)
            texture.blend_type='MULTIPLY'
            texture.inputs[0].default_value=.636
            link(blend.outputs[0],texture.inputs[1])
            link(dirt.outputs['Fac'],texture.inputs[2])
            link(texture.outputs[0],surface.inputs['Base Color'])
            relief=nodes.new('ShaderNodeBump')
            relief.location=(126,-569)
            relief.inputs['Strength'].default_value=.533
            relief.inputs['Distance'].default_value=.062
            link(dirt.outputs['Fac'],relief.inputs['Height'])
            link(relief.outputs[0],surface.inputs['Normal'])
            surface.location=(605,64)
            continue
        scale=nodes.new('ShaderNodeVectorMath')
        scale.operation='MULTIPLY'
        scale.location=(-1200,-309)
        scale.inputs[1].default_value=(.84,3.41,1.) if tag==WATER else (2.,2.,.45)
        link(pos.outputs['Position'],scale.inputs[0])
        noise=nodes.new('ShaderNodeTexNoise')
        noise.location=(-960,-309)
        link(scale.outputs[0],noise.inputs['Vector'])
        noise.inputs['Scale'].default_value=3.2
        noise.inputs['Detail'].default_value=4.
        bump=nodes.new('ShaderNodeBump')
        bump.location=(-517,-274)
        bump.inputs['Distance'].default_value=.066
        bump.inputs['Strength'].default_value=.414
        link(noise.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs[0],surface.inputs['Normal'])
        surface.inputs['Roughness'].default_value=.141
        surface.inputs['Metallic'].default_value=.533 if tag==WATER else .111
        if tag==WATER:
            mat.node_tree.links.remove(surface.inputs['Base Color'].links[0])
            surface.inputs['Base Color'].default_value=(.045,.21,.227,1.)
        else:
            surface.inputs['Emission Color'].default_value=(.373,.751,.853,1.)
            surface.inputs['Emission Strength'].default_value=.388
