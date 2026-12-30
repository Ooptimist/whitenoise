"""Art deco screening salon. All dimensions use the renderer's Y-up frame."""
from .model import *
from .props import board
from .deep import chain, disc, group, label, rim

FLOOR, SCREEN, WALL, RUG, VELVET, CASE, LENS, BEAM, PAPER, SIGN = range(78,88)
POSTER, VOID = 90, 101
GOLD, DARK, RED, BLACK, SILVER = 'deb16a', '48211b', 'a11a30', '15151b', 'b9b4a7'
TEAL, ENAMEL = '204048', '304047'
CENTER, PUPIL = Vector((-3.2,4.88,-8)), Vector((2.1,3.67,3))
AXIS = (CENTER-PUPIL).normalized()
SIDE = AXIS.cross(Vector((0,1,0))).normalized()
UP = SIDE.cross(AXIS)


def place(m,k,origin,x,y,z):
    basis=np.array([tuple(x),tuple(y),tuple(z)],'f4')
    for t in m.rows[k:]:
        t[:,:,:3]=t[:,:,:3]@basis+tuple(origin)


def frame(m,x,y,z,w,h):
    m.box(x,y,z,w+.29,h+.29,.12,DARK,WOOD)
    m.frame(x,y,z+.075,w+.22,h+.22,BRASS,.085,METAL)
    m.frame(x,y,z+.099,w+.05,h+.05,GOLD,.043,METAL)


def sconce(m,x,y):
    # Ribbed opal glass fan with stepped brass caps.
    disc(m,x,y,.235,.5,.17,BRASS)
    disc(m,x,y,.34,.43,.1,DARK)
    for i in range(-3,4):
        a=.168*i
        tip=(x+1.16*sin(a),y-.49+1.16*cos(a)-.085*abs(i),.58)
        m.rod((x+.45*sin(a),y-.64,.58),tip,.056,'ffe9a6',LIGHT,.103,8)
        m.rod(tip,(tip[0],tip[1]+.042,.58),.103,GOLD,n=8)
    m.lathe(x,y-.825,.57,[(0,0),(.104,.12),(.24,.27),(.273,.27),(.31,0)],BRASS,METAL)
    m.ball(x,y-.859,.57,.069,.13,.069,GOLD,METAL)


def hall(m):
    m.quad((-24,0,24),(24,0,24),(24,0,-24),(-24,0,-24),'905336',FLOOR)
    label(m,0,3,-13,2,2,VOID)
    for wall,(span,pos) in enumerate([(27,(0,0,-9)),(20,( -13.5,0,1)),(27,(0,0,11)),(20,(13.5,0,1))]):
        k=len(m.rows)
        m.box(0,5,0,span,10,.24,TEAL,WALL)
        m.box(0,1.22,.15,span,2.44,.12,DARK,WOOD)
        bays=round(span/1.77)
        for j in range(bays):
            x=span*((j+.5)/bays-.5)
            m.frame(x,1.26,.235,span/bays-.19,1.75,'885133',.081)
            m.frame(x,1.26,.24,span/bays-.36,1.58,'a26c39',.022,METAL)
        for y,h,d,c in [(.16,.32,.33,DARK),(.346,.034,.34,BRASS),(2.29,.12,.32,NUT),
                         (2.4,.032,.34,GOLD),(2.49,.143,.38,DARK),(2.58,.044,.33,GOLD),
                         (8.54,.049,.21,GOLD),(8.78,.36,.3,DARK),(9.01,.09,.4,BRASS),
                         (9.29,.47,.57,NUT),(9.61,.16,.76,BRASS),(9.85,.33,.94,DARK)]:
            m.box(0,y,d/2,span,h,d,c, METAL if c in (GOLD,BRASS) else WOOD)
        for x in ([-12.06,4.64,11.86] if wall==0 else [-11.88,-4,4,11.88] if wall==2 else [-7.981,0,7.981]):
            m.box(x,5.57,.17,1.18,6,.14,'652538',VELVET)
            for dx in [-.61,-.52,.52,.61]:
                m.box(x+dx,5.57,.25,.032,5.98,.08,GOLD,METAL)
            for y in [2.72,8.34]:
                for l in range(3):
                    m.box(x,y+l*(.105 if y>5 else -.105),.23,1.35+l*.119,.07,.29,BRASS,METAL)
            if wall in (0,2) or x==0:
                sconce(m,x,5.7)
        prints=([(6.82,0),(9.65,1)] if wall==0 else [(-7.8,2),(7.8,3)] if wall==2
                else [(-5.74,wall+1),(-2.76,wall+2),(2.76,wall),(5.74,wall-1)])
        for x,j in prints:
            frame(m,x,5.49,.194,2.12,3.24)
            label(m,x,5.49,.288,2.128,3.25,POSTER+j)
            m.rod((x-.96,7.4,.51),(x+.96,7.4,.51),.084,BRASS)
            for dx in [-.64,.64]:
                m.rod((x+dx,7.48,.12),(x+dx,7.4,.51),.034,BRASS)
            m.box(x,7.33,.51,1.84,.034,.093,IVORY,LIGHT)
        if wall==2:
            for x in [-1.24,1.24]:
                m.box(x,3.45,.2,2.45,6.9,.14,NUT,WOOD)
                for y,h in [(1.5,2.43),(4.89,3.48)]:
                    frame(m,x,y,.31,1.91,h)
                    m.box(x,y,.38,1.896,h,.034,'872236',VELVET)
                m.rod((x*.24,2.56,.55),(x*.24,3.77,.55),.069,GOLD)
                for y in [2.59,3.74]:
                    m.rod((x*.24,y,.25),(x*.24,y,.55),.073,GOLD)
            frame(m,0,7.71,.19,2,.66)
            label(m,0,7.71,.284,2,.66,SIGN)
        a=wall*pi*.5
        place(m,k,pos,(cos(a),0,-sin(a)),(0,1,0),(sin(a),0,cos(a)))
        for t in m.rows[k:]:
            t[:,:,8:10]=(wall,13)
    k=len(m.rows)
    m.box(0,10.09,1,27,.2,20,'41262a',WOOD)
    for z in [-6.5,-1.5,3.5,8.5]:
        for x in [-9,-3,3,9]:
            for h,d,w,c in [(9.86,.21,1.01,BRASS),(9.716,.09,.947,DARK),(9.61,.16,.79,IVORY),(9.489,.12,.57,GOLD)]:
                m.rod((x,h+d/2,z),(x,h-d/2,z),w,c,LIGHT if c==IVORY else METAL,n=12)
    for z in [-4,1,6]:
        m.box(0,9.69,z,27,.62,.48,NUT,WOOD)
        m.box(0,9.36,z,27,.046,.29,BRASS,METAL)
    for x in [-12,-6,0,6,12]:
        m.box(x,9.74,1,.34,.51,20,NUT,WOOD)
        m.box(x,9.465,1,.24,.044,20,BRASS,METAL)
    for t in m.rows[k:]:
        t[:,:,8:10]=(4,13)


def screen(m):
    x,y,z=CENTER
    k=len(m.rows)
    # Masking, stage apron, and a flocked surround.
    board(m,x,.181,-7.69,14.74,.362,2.29,DARK,radius=.28)
    board(m,x,.415,-7.74,14.59,.129,2.18,BRASS,METAL)
    board(m,x,.532,-7.8,14.55,.12,2.09,'71162a',CLOTH)
    m.box(x,4.67,-8.48,14.78,8.19,.59,'2e0c19',CLOTH)
    frame(m,x,y,z-.19,12.19,6.27)
    m.box(x,y,z-.055,12.14,6.23,.09,BLACK)
    label(m,x,y,z,11.8,5.9,SCREEN)
    m.box(x,8.686,-7.62,14.967,1.144,.48,'651021',CLOTH)
    for s in [-1,1]:
        # Pinch the folds at the braided tiebacks.
        def fold(i,j):
            t,h=i/54,j/20
            spread=1-.54*(sin(pi*h**.79)**3)
            return (x+s*(7.39-1.57*t*spread),.59+h*8.3,-7.63+.18*sin(12*pi*t+.66*h)+.3*t*spread)
        for i in range(54):
            for j in range(20):
                m.quad(fold(i,j),fold(i+1,j),fold(i+1,j+1),fold(i,j+1),RED,VELVET,both=True)
        for j in [7,7.3,7.6]:
            chain(m,[(x+s*(7.43-.87*i/16),.59+j*.415-.17*sin(i*pi/16),-7.39+.14*sin(i*pi/16)) for i in range(17)],.039,GOLD)
        tx=x+s*6.62
        m.rod((tx,3.61,-7.37),(tx,2.93,-7.23),.044,GOLD)
        m.ball(tx,2.86,-7.23,.119,.14,.119,GOLD,METAL)
        m.rod((tx,2.78,-7.23),(tx,2.26,-7.23),.07,BRASS,METAL,.19,14)
        for dx in [-4.4,-1.58]:
            m.box(x+s*dx,1.046,-8.066,2.46,.661,.19,BLACK,METAL)
            for j in range(6):
                m.box(x+s*dx,.812+j*.09,-7.95,2.36,.024,.09,'594438',METAL)
    for j in range(4):
        def hem(i,v):
            t=i/42
            return (x-7.46+3.73*(j+t),8.62-.575*sin(pi*t)+v*(.67+.575*sin(pi*t)),
                    -7.135+.055*cos(14*pi*t)+.086*sin(5*pi*v)-.11*v)
        for i in range(42):
            for l in range(10):
                m.quad(hem(i,l*.1),hem(i+1,l*.1),hem(i+1,l*.1+.1),hem(i,l*.1+.1),'93132a',VELVET,both=True)
            m.rod(hem(i,0),hem(i+1,0),.03,GOLD,n=5)
    m.box(x,9.24,-7.87,15.21,.28,1.92,DARK,WOOD)
    m.box(x,9.128,-6.89,15.27,.061,.15,BRASS,METAL)
    for t in m.rows[k:]:
        t[:,:,8:10]=(0,13)
    # Beam follows all four edges of the aperture; local U is throw distance.
    for i in range(4):
        def end(j):
            return Vector((1 if j%4 in (1,2) else -1,1 if j%4>=2 else -1,0))
        a,b=end(i),end(i+1)
        def start(q):
            return PUPIL+SIDE*q.x*.123+UP*q.y*.067
        def finish(q):
            return CENTER+Vector((5.9*q.x,2.95*q.y,.003))
        m.quad(start(a),finish(a),finish(b),start(b),IVORY,BEAM)
        m.rows[-1][:,:,8:10]=(0,13)


def chairs(m):
    m.quad((-9,.012,7.2),(2,.012,7.2),(2,.012,-5.1),(-9,.012,-5.1),'812034',RUG)
    for i in range(3):
        z=-2.71+3.31*i
        for j in range(4):
            x=-7.04+2.31*j
            for s in [-1,1]:
                q=x+s*.96
                board(m,q,.067,z,.288,.134,1.26,BLACK,METAL)
                m.box(q,.526,z,.143,.94,.93,DARK,WOOD)
                m.box(q,.901,z,.186,.63,1.16,NUT,WOOD)
                board(m,q,1.24,z-.04,.269,.156,1.586,'773721',WOOD,.052,.121)
                board(m,q,1.336,z-.126,.223,.089,1.22,'801529',CLOTH)
                disc(m,q,1.159,z+.602,.071,.036,GOLD,n=10)
            board(m,x,.738,z-.099,1.86,.158,1.52,NUT,WOOD,.052,.23)
            board(m,x,.909,z-.131,1.8,.292,1.529,RED,VELVET,.108,.29)
            # Bowed, raked velvet chair backs with a welt around the crown.
            def point(t,h,d):
                return (x+t*(.849+.081*sin(h*pi)),.68+h*(1.691-.2*t**4),
                        z+.47+.339*h-.14*t*t+d+.064*sin(h*pi))
            for d,c in [(-.14,RED),(.14,'8f1b30')]:
                for l in range(12):
                    a,b=l/6-1,(l+1)/6-1
                    for h,v in [(0,.32),(.32,.78),(.78,.95),(.95,1)]:
                        u,w=(a,b) if d>0 else (b,a)
                        m.quad(point(u,h,d),point(w,h,d),point(w,v,d),point(u,v,d),c,VELVET)
                    if d>0:
                        m.quad(point(a,1,d),point(b,1,d),point(b,1,-d),point(a,1,-d),RED,VELVET)
                        m.rod(point(a,1,d),point(b,1,d),.026,'bd6240',CLOTH,n=5)
            for t in [-1,1]:
                for h,v in [(0,.32),(.32,.78),(.78,.95),(.95,1)]:
                    m.quad(point(t,h,.14*t),point(t,h,-.14*t),point(t,v,-.14*t),point(t,v,.14*t),DARK,WOOD)
                m.rod((x+t*.81,.61,z+.488),(x+t*.81,1.76,z+.667),.074,BRASS,n=8)
            for t in [-.66,-.33,0,.33,.66]:
                m.ball(*point(t,.53,-.14),.043,.046,.035,'651122',CLOTH,6)
            board(m,x,1.125,z+.8,1.751,.463,.211,NUT,WOOD,.062)
            m.box(x,2.061,z+.963,.328,.139,.032,GOLD,METAL)
            for l in range(j+1):
                m.box(x+.047*(l-j*.5),2.06,z+.988,.021,.077,.024,BLACK)
        for x in [-8.33,1.18]:
            m.box(x,.069,z,.157,.107,1.567,BRASS,METAL)
            m.box(x,.128,z,.092,.022,1.467,BULB,LIGHT)


def reel(m,x,y,z,r,fill,material):
    # Pierced flanges with rounded cut-outs. Build one continuous face per side.
    disc(m,x,y,z,r*fill,.176,'301b18',n=42)
    for s in [-1,1]:
        h=z+s*.103
        rim(m,x,y,h,r,.036,material,n=42)
        def xy(a,b):
            return (x+r*a,y+r*b,h)
        for j in range(6):
            a=j*pi/3
            def holes(i):
                t=i*tau/24
                # Wrap a round window in an annular sector without slits.
                if i<=4 or i>=20:
                    b,rho=a+pi/24*(i if i<=4 else i-24),1
                elif i<=8:
                    b,rho=a+pi/6,1-.175*(i-4)
                elif i<=16:
                    b,rho=a-pi/24*(i-12),.3
                else:
                    b,rho=a-pi/6,.3+.175*(i-16)
                outside=xy(rho*cos(b),rho*sin(b))
                inside=xy(.623*cos(a)+.261*cos(a+t),.623*sin(a)+.261*sin(a+t))
                return outside,inside
            for i in range(24):
                p,q=holes(i)
                v,w=holes(i+1)
                m.quad(p,v,w,q,material,METAL,both=True)
        disc(m,x,y,h,.319*r,.038,material,n=24)
        disc(m,x,y,h+s*.041,.217*r,.064,BLACK,n=24)
        disc(m,x,y,h+s*.092,.147*r,.083,GOLD,n=12)
        disc(m,x,y,h+s*.143,.07*r,.042,SILVER,n=6)


def projector(m):
    k=len(m.rows)
    # Local X points from lamphouse through the gate and lens to the screen.
    board(m,-2.27,-.838,0,3.32,.22,1.444,BLACK,CASE,.055)
    board(m,-2.27,-.709,0,3.21,.064,1.38,BRASS,METAL)
    board(m,-2.98,0,0,1.72,1.393,1.311,ENAMEL,CASE,.126,.218)
    board(m,-2.98,.704,0,1.59,.105,1.21,BLACK,CASE,.041)
    board(m,-1.438,-.01,0,1.366,1.496,1.092,'405356',CASE,.105)
    for a,b,r,c in [(-4.12,-3.74,.431,BLACK),(-3.99,-3.89,.45,BRASS),(-.88,-.66,.447,BLACK),
                    (-.69,-.58,.393,BRASS),(-.58,-.17,.313,ENAMEL),(-.24,-.191,.329,GOLD),
                    (-.151,-.024,.362,BRASS),(-.048,0,.334,BLACK)]:
        m.rod((a,0,0),(b,0,0),r,c,METAL,n=32)
    for j in range(6):
        a=-.55+j*.047
        m.rod((a,0,0),(a+.021,0,0),.334,SILVER,n=32)
    m.ball(-.009,0,0,.045,.277,.277,'78baaf',LENS,22)
    for i in range(11):
        m.box(-4.13,(i-5)*.061,0,.055,.029,.52,ENAMEL,METAL)
    for s in [-1,1]:
        m.box(-2.954,0,.657*s,1.31,.946,.074,BLACK,CASE)
        m.frame(-2.954,0,.699*s,1.299,.929,BRASS,.041,METAL)
        for l in range(8):
            m.box(-2.954,-.357+l*.102,.719*s,1.154,.048,.088,'526467',METAL)
        for x in [-3.653,-2.28]:
            for y in [-.501,.501]:
                disc(m,x,y,.647*s,.048,.054,GOLD,n=8)
        board(m,-1.462,0,s*.553,1.116,1.226,.119,BLACK,CASE,.045)
        for x,y,r in [(-1.651,.409,.117),(-1.12,.29,.11),(-1.48,-.356,.189),(-1.864,-.16,.081)]:
            disc(m,x,y,.626*s,r*1.26,.133,SILVER)
            disc(m,x,y,.707*s,r,.088,BLACK)
            disc(m,x,y,.768*s,r*.49,.038,GOLD,n=8)
        m.box(-1.095,-.149,.68*s,.145,.441,.103,BRASS,METAL)
        m.box(-1.825,.114,.625*s,.097,.054,.066,'f8592e',LIGHT)
    for part,(x,y,r,f) in enumerate([(-1.32,1.894,1.02,.677),(-3.602,1.81,.97,.47)],50):
        m.rod((-2.32,.409,.23),(x,y,.23),.146,BLACK,CASE,.094)
        disc(m,x,y,.09,.082,.614,GOLD)
        k0=len(m.rows)
        reel(m,x,y,-.06,r,f,SILVER if part==50 else 'bd9760')
        group(m,k0,part)
    # Film runs behind the flange, through guides and down to the gate.
    for path in [[(-.63,1.89),(-.635,1.009),(-.841,.872),(-1.04,.798)],
                 [(-4.056,1.81),(-3.94,1.176),(-3.796,.952),(-1.77,.951),(-1.59,.728)]]:
        for (x,y),(xx,yy) in zip(path,path[1:]):
            m.quad((x,y,-.133),(xx,yy,-.133),(xx,yy,.013),(x,y,.013),'261412',PAINT,both=True)
        x,y=path[1]
        disc(m,x,y,-.06,.088,.227,GOLD)
        m.rod((x,y,.12),(max(-3.56,min(x,-1)),.56,.12),.041,SILVER)
    place(m,k,PUPIL,AXIS,UP,SIDE)
    # Independent gravity-level plinth below a tilting cradle.
    x,y,z=PUPIL-AXIS*2.27
    k=len(m.rows)
    board(m,0,.126,0,3.26,.252,2.07,BLACK,CASE,.068,.253)
    for h,w,d in [(.289,3.057,1.957),(2.028,2.882,1.764)]:
        board(m,0,h,0,w,.128,d,BRASS,METAL,.038)
    board(m,0,1.17,0,2.74,1.676,1.733,ENAMEL,CASE,.134,.226)
    board(m,0,2.139,0,3.356,.154,1.956,NUT,WOOD,.056)
    for s in [-1,1]:
        m.frame(0,1.16,s*.873,2.251,1.32,'728080',.057,METAL)
        m.box(.024,1.16,s*.879,2.124,1.208,.038,BLACK,CASE)
        for j in range(7):
            m.box(-.553,.765+j*.122,s*.926,.776,.063,.087,ENAMEL,METAL)
        for j in range(3):
            disc(m,.198+j*.294,.932,s*.963,.092,.14,GOLD,n=12)
        disc(m,.523,1.383,s*.935,.209,.108,BRASS)
        disc(m,.523,1.383,s*.996,.169,.033,IVORY,PAPER)
        m.rod((.523,1.383,s*1.021),(.461,1.509,s*1.021),.011,BLACK,n=6)
    for i in range(9):
        m.box(-1.381,.69+i*.116,0,.061,.067,1.252,BLACK,CASE)
    board(m,0,2.292,0,1.773,.202,1.224,BLACK,CASE)
    disc(m,0,2.5,0,.243,1.227,ENAMEL)
    rim(m,0,2.47,-.821,.316,.039,BRASS)
    for i in range(3):
        a=i*tau/3
        m.rod((0,2.47,-.821),(.312*sin(a),2.47+.312*cos(a),-.821),.027,SILVER)
    disc(m,0,2.47,-.715,.069,.357,GOLD)
    place(m,k,(x,0,z),(SIDE.z,0,-SIDE.x),(0,1,0),SIDE)


def archive(m):
    # Flat files, enamel film tins and gooseneck task lamp.
    for x,z,w in [(8,-7.46,6.22),(-7.91,9.37,5.7),(8.14,9.37,5.7)]:
        k=len(m.rows)
        board(m,0,.157,0,w,.314,2.112,DARK)
        m.box(0,1.272,0,w-.112,2.037,1.96,NUT,WOOD)
        board(m,0,2.325,0,w+.137,.188,2.12,'935339')
        for i in [-1,0,1]:
            for j in range(4):
                xx,h=i*(w-.21)/3,.562+.471*j
                m.box(xx,h,1.011,(w-.41)/3,.422,.134,'89432a' if j%2 else '73361e',WOOD)
                m.box(xx,h,1.103,.593,.244,.055,BRASS,METAL)
                m.box(xx,h+.037,1.14,.482,.097,.029,IVORY,PAPER)
                m.rod((xx-.191,h-.05,1.17),(xx+.191,h-.05,1.17),.039,GOLD)
        for j in [-1,0,1]:
            xx=1.668*j
            if not j and z<0:
                m.rod((0,2.41,0),(0,2.494,0),.368,BRASS,n=24)
                chain(m,[(0,2.494,0),(0,3.43,0),(.181,3.721,0),(.47,3.77,0),(.61,3.571,0)],.045,GOLD)
                m.pendant(.61,3.371,0,3.585,.419,'1f6257')
                continue
            for i in range(m.rng.randint(2,5)):
                h=2.423+i*.218
                q=xx+m.rand(-.095,.095)
                r=.698 if j else .553
                m.lathe(q,h,0,[(0,0),(0,r),(.196,r),(.197,0)],m.pick(['435660','95442a','898478']),METAL,22)
                m.lathe(q,h,0,[(.144,r+.014),(.201,r+.014),(.217,r-.03),(.217,0)],SILVER,METAL,22)
                m.box(q,h+.079,r,.412,.097,.019,IVORY,PAPER)
        place(m,k,(x,0,z),(1,0,0) if z<0 else (-1,0,0),(0,1,0),(0,0,1) if z<0 else (0,0,-1))
        for t in m.rows[k:]:
            t[:,:,8:10]=(0 if z<0 else 2,13)
    # Exhaust fan on the screen wall, above the filing cabinets.
    k=len(m.rows)
    disc(m,8.23,8.01,-8.791,.749,.139,BLACK)
    rim(m,8.23,8.01,-8.656,.693,.055,BRASS)
    a=len(m.rows)
    for i in range(6):
        t=i*tau/6
        def pt(b,r):
            return (8.23+cos(b+t)*r,8.01+sin(b+t)*r,-8.68)
        m.quad(pt(0,.085),pt(.3,.63),pt(.876,.571),pt(.34,.14),SILVER,METAL)
    group(m,a,52)
    for r in [.21,.39,.56]:
        rim(m,8.23,8.01,-8.599,r,.014,BRASS)
    for j in range(8):
        m.rod((8.23,8.01,-8.585),(8.23+.69*cos(j*pi/4),8.01+.69*sin(j*pi/4),-8.585),.014,GOLD,n=5)
    disc(m,8.23,8.01,-8.606,.112,.105,GOLD)
    for t in m.rows[k:]:
        t[:,:,8:10]=(0,13)


def compose(m):
    m.body=m.body[:0]
    hall(m)
    screen(m)
    chairs(m)
    projector(m)
    archive(m)
    m.sheets=np.concatenate([t for t in m.rows if t[0,0,10]==BEAM])
    m.rows=[t for t in m.rows if t[0,0,10]!=BEAM]

