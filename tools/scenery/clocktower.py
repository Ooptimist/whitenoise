"""Old clock loft. Metres in the Y-up runtime, positive Z faces the viewer."""
from .model import *
from .deep import disc, rim, chain, label, group
from .props import board
from .projection import place
from .watermill import beam

FLOOR,SKYBOX,LIME,GOLD,STEEL,ENAMEL,INKED,RUG,TUFT,PLAN,LAMP,SHADE = range(78,90)
HILL,ROOF,WINDOW,PINECONE,SHINGLE,MOTE,HALO,QUILT,WEIGHT,GLAZE = range(90,100)
WALNUT,OAK,EBONY,TEAL='63311c','a55b2d','361e18','22534e'
GILT,HONEY,PATINA,BLUED,IVORY='d49a48','f5c97c','80603b','23303a','f5e0b4'
V=Vector
X=V((1,0,0));Y=V((0,1,0));Z=V((0,0,1))
BIG=(-4.738,5.342,-6.561)
SMALL=(7.214,2.547,3.676)
PIVOT=(4.95,3.851,-5.817)
KEY=(8.319,1.918,3.831)
TEETH=[28,19,15,19,15]
MODULE=.158
SHAFT=-6.47


def tile(m,k,side):
    for t in m.rows[k:]:t[:,:,8:10]=[side,13]


def motion(m,k,part,origin):
    group(m,k,part)
    # The UV channel holds the XY bearing for all parts rotating about Z.
    for t in m.rows[k:]:t[:,:,6:8]=origin[:2]


def circles(m,x,y,z,loops,n=72):
    for r,w,c in loops:
        rim(m,x,y,z,r,w,c,GOLD,n)


def rivet(m,x,y,z,r=.065):
    disc(m,x,y,z,r*1.14,.032,BLUED,STEEL,10)
    disc(m,x,y,z+.031,r,.048,HONEY,GOLD,8)
    m.box(x,y,z+.057,r*1.28,r*.205,.008,PATINA,STEEL)


def annulus(m,x,y,z,profile,n,c,tag=GOLD):
    pts=[];fs=[]
    for j,(r,d) in enumerate(profile):
        for i in range(n):
            a=i*tau/n
            pts.append((x+r*cos(a),y+r*sin(a),z+d))
            if j:
                u,v=j*n+i,j*n+(i+1)%n
                fs.extend([(u-n,v-n,v),(u-n,v,u)])
    m.mesh(pts,fs,c,tag)


def cog(m,x,y,z,count,phase,step=MODULE,paint=GILT):
    # Common pitch and a relieved root. The bevel follows the entire tooth outline.
    radius=step*count*.5
    outline=[(-.5,-.99),(-.338,-.99),(-.293,-.844),(-.228,.083),(-.154,.719),
             (-.12,.792),(.12,.792),(.154,.719),(.228,.083),(.293,-.844),(.338,-.99)]
    pts=[];fs=[]
    n=count*len(outline)
    for j,(offset,depth) in enumerate([(-2.61,-.59),(-.108,-.59),(0,-.49),(0,.49),(-.108,.59),(-2.61,.59),(-2.61,-.59)]):
        for i in range(count):
            for a,h in outline:
                theta=phase+(a+i)*tau/count
                r=radius+step*(offset if offset<-2 else offset+h)
                u=len(pts);v=j*n+(u+1)%n
                pts.append((x+r*cos(theta),y+r*sin(theta),z+depth*step))
                if j:
                    fs.extend([(u-n,v-n,v),(u-n,v,u)])
    m.mesh(pts,fs,paint,GOLD)
    r=radius-2.24*step
    rim(m,x,y,z+.596*step,r,.083*step,HONEY,GOLD,count*3)
    rim(m,x,y,z+.598*step,r+.75*step,.074*step,PATINA,GOLD,count*3)
    for j in range(8 if count>20 else 6):
        a=phase+j*tau/(8 if count>20 else 6)
        u=V((cos(a),sin(a),0))
        v=V((-sin(a),cos(a),0))
        ctr=V((x,y,z))
        k=len(m.rows)
        board(m,0,0,0,1.24*step,r-.81*step,.87*step,paint,GOLD,step*.132)
        place(m,k,ctr+u*(r*.5+.531*step),-v,u,Z)
        m.rod(ctr+u*(1.32*step)+Z*(.436*step),ctr+u*(r-.169*step)+Z*(.436*step),
              step*.087,HONEY,GOLD,n=5)
        if step>.1:
            q=ctr+u*(r+.11*step)
            rivet(m,q.x,q.y,z+.544*step,.294*step)
    for size,dye,d in [(2.26,PATINA,.67),(1.96,paint,.877),(1.52,BLUED,.937),(1.05,HONEY,1.076)]:
        disc(m,x,y,z,size*step,d*step*2,dye,GOLD if dye!=BLUED else STEEL,24)
    disc(m,x,y,z+1.09*step,.683*step,.45*step,BLUED,STEEL,6)


def train():
    # Calculate mating phases so a tooth on either wheel faces a gap on its neighbour.
    wheels=[(2.04,5.91,.089)]
    for i,(parent,a) in enumerate([(0,0),(1,-.879),(2,.972),(0,-1.329)],1):
        x,y,theta=wheels[parent]
        d=(TEETH[i]+TEETH[parent])*MODULE/2
        phase=a+pi-(pi-TEETH[parent]*(a-theta))/TEETH[i]
        wheels.append((x+d*cos(a),y+d*sin(a),phase))
    return wheels


def mechanism(m):
    x,y=5.061,4.684
    board(m,x,y,-7.372,11.944,8.83,.342,EBONY,WOOD,.064)
    m.box(x,y,-7.149,11.53,8.52,.135,'213d3d',STEEL)
    for w,h,z,dye,width in [(11.77,8.716,-7.027,WALNUT,.303),(11.482,8.382,-6.923,BLUED,.221),
                           (11.292,8.228,-6.79,GILT,.058),(10.991,7.971,-6.964,PATINA,.043)]:
        m.frame(x,y,z,w,h,dye,width,WOOD if dye==WALNUT else GOLD)
    for i in range(21):
        for yy in (.504,8.864):rivet(m,-.339+i*.538,yy,-6.806,.058)
    wheels=train()
    # Cast iron cradle bracing each pair of bearings against the frame.
    for start,stop in [(0,1),(1,2),(2,3),(0,4),(1,3),(2,4)]:
        a,b=[V((*wheels[i][:2],-6.943)) for i in (start,stop)]
        beam(m,a,b,.235,.132,'364849',STEEL)
        beam(m,a+.069*Z,b+.069*Z,.061,.027,PATINA,GOLD)
    for i,(xx,yy,a) in enumerate(wheels):
        rim(m,xx,yy,-6.93,.617,.067,'48615d',STEEL,36)
        # Fixed iron bearing supports behind the wheels.
        for b in (0,pi*.5):
            u=V((cos(b),sin(b),0))*.593
            ctr=V((xx,yy,-6.974))
            beam(m,ctr-u,ctr+u,.235,.103,BLUED,STEEL)
            for sign in (-1,1):
                q=ctr+sign*.503*u
                rivet(m,q.x,q.y,-6.817,.061)
        disc(m,xx,yy,-6.923,.351,.263,PATINA,GOLD)
        disc(m,xx,yy,-6.674,.121,.714,BLUED,STEEL)
        k=len(m.rows)
        cog(m,xx,yy,SHAFT,TEETH[i],a,paint=GILT if i in (0,2,4) else 'c78241')
        motion(m,k,50+i,(xx,yy,SHAFT))
    for xx,h in [(-.244,2.093),(10.469,1.786)]:
        disc(m,xx,4.673,-6.584,.204,.214,PATINA,GOLD)
        for sign in (-1,1):
            m.rod((xx+.153*sign,4.669,-6.413),(xx+.153*sign,h,-6.413),.025,GILT,GOLD,n=7)
        m.lathe(xx,h-1.176,-6.412,[(0,0),(.056,.207),(.103,.273),(.19,.233),(1.06,.233),(1.119,.261),(1.21,0)],GILT,WEIGHT,24)
        for yy in (h-.966,h-.896,h-.214,h-.144):m.lathe(xx,yy,-6.412,[(0,.247),(.024,.247)],HONEY,GOLD,24)
    xx,yy,z=PIVOT
    disc(m,xx,yy,-6.48,.144,1.297,BLUED,STEEL)
    board(m,xx,yy,-6.098,.996,.451,.339,TEAL,STEEL)
    k=len(m.rows)
    for d in (-.068,0,.068):
        m.rod((xx+d,yy,z),(xx+d,.923,z),.032,HONEY if not d else PATINA,GOLD,n=8)
    for r,d,w,c in [(.596,0,.192,PATINA),(.541,.113,.153,HONEY),(.46,.161,.074,GILT),(.128,.204,.076,BLUED)]:
        disc(m,xx,.993,z+d,r,w,c,GOLD,48)
    rim(m,xx,.993,z+.201,.383,.026,HONEY,GOLD,42)
    rivet(m,xx,.993,z+.243,.092)
    m.lathe(xx,.264,z,[(0,.064),(.064,.129),(.106,.087),(.218,.087)],HONEY,GOLD)
    motion(m,k,55,PIVOT)
    disc(m,xx,yy,z+.073,.189,.139,GILT,GOLD)
    rivet(m,xx,yy,z+.149,.089)


def dial(m,center,r,big):
    x,y,z=center
    # Stepped walnut casing, ebonised bezel and a rolled brass chapter ring.
    for radius,depth,d,c,tag in [(1.139,-.137,.192,EBONY,WOOD),(1.087,-.061,.092,GILT,GOLD),
                                (1.039,-.028,.064,BLUED,STEEL),(.989,0,.019,IVORY,ENAMEL)]:
        disc(m,x,y,z+depth*r,r*radius,d*r,c,tag,96 if big else 48)
    for radius,w,dye in [(1.117,.023,PATINA),(1.067,.018,HONEY),(.982,.014,GILT),
                         (.831,.005,PATINA),(.556,.007,GILT),(.529,.003,PATINA)]:
        rim(m,x,y,z+.013*r,r*radius,w*r,dye,GOLD,96 if big else 48)
    def point(a,u,v,d=.023):
        return (x+r*(cos(a)*u+sin(a)*v),y+r*(cos(a)*v-sin(a)*u),z+r*d)
    def stroke(a,u,v,s,t,w=.008):
        beam(m,point(a,u,v),point(a,s,t),w*r,.008*r,BLUED,INKED)
    for j in range(60):
        a=j*pi/30
        stroke(a,0,.848 if j%5==0 else .896,0,.947,.025 if j%5==0 else .009)
        if j%5==0 and big:
            rivet(m,*point(a,0,1.031,.016),.012*r)
    for j,number in enumerate(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']):
        a=j*tau/12
        u=-sum(.07 if f=='I' else .128 for f in number)/2
        for letter in number:
            w=.035 if letter=='I' else .064
            u+=w
            for side in ([0] if letter=='I' else [-1,1]):
                lo=0 if letter=='V' else -.049*side
                hi=.049*side
                stroke(a,u+lo,.606,u+hi,.789,.023 if side>=0 else .012)
                stroke(a,u+hi-.025,.789,u+hi+.025,.789,.009)
                stroke(a,u+lo-.025,.606,u+lo+.025,.606,.009)
            u+=w
    if big:
        # A small brass compass rose in the enamel centre.
        for j in range(32):
            a=tau*j/32
            m.rod(point(a,0,.121),point(a,0,.426 if j%4==0 else .321),.012,GILT,GOLD,end=.002,n=4)
    for i,length in enumerate([.539,.816] if big else [.539,.816,.911]):
        k=len(m.rows)
        d=.047+i*.038
        hue=BLUED if i!=2 else '973c24'
        w=.031 if i==0 else .019 if i==1 else .01
        m.rod(point(0,0,-.163,d),point(0,0,length,d),r*w,hue,INKED,end=r*w*.394,n=9)
        if i!=2:
            for sign in (-1,1):
                chain(m,[point(0,0,length*.541,d),point(0,sign*w*1.8,length*.758,d),
                         point(0,0,length,d)],.481*r*w,hue,INKED,6)
            rim(m,x,y-.124*r,z+d*r,.053*r,.012*r,hue,INKED,16)
        motion(m,k,(56 if big else 58)+i,center)
    disc(m,x,y,z+.086*r,r*.073,r*.158,PATINA,GOLD)
    disc(m,x,y,z+.17*r,r*.048,r*.026,HONEY,GOLD)


def lamp(m,x,y,z):
    board(m,x,y,z-.326,.36,.797,.15,EBONY)
    m.rod((x,y-.287,z-.347),(x,y-.287,z+.179),.054,GILT,GOLD)
    z+=.167
    m.lathe(x,y,z,[(-.481,.098),(-.32,.151),(-.287,.226),(-.211,.246),(-.181,.186)],GILT,GOLD,20)
    m.lathe(x,y,z,[(-.212,.137),(-.124,.194),(.236,.149),(.428,.093)],'ffce78',LAMP,24)
    m.lathe(x,y,z,[(.241,.168),(.276,.226),(.389,.082),(.442,.083),(.527,0)],TEAL,SHADE,20)
    for i in range(5):
        a=tau*i/5
        m.rod((x+.193*cos(a),y-.263,z+.193*sin(a)),(x+.191*cos(a),y+.263,z+.191*sin(a)),.012,PATINA,GOLD,n=5)


def furnishings(m):
    # Upholstered bench with turned legs, piping, tacks and recessed buttons.
    x,z=-3.204,3.123
    for s in (-1,1):
        for d in (-1,1):
            m.lathe(x+1.627*s,0,z+.561*d,[(0,.101),(.071,.124),(.124,.098),(.279,.071),(.403,.126),
                (.463,.086),(.574,.091),(.613,.139),(.783,.132)],WALNUT,WOOD,14)
        board(m,x+s*1.82,.928,z,.112,.536,1.426,WALNUT)
        m.rod((x+s*1.823,1.177,z-.763),(x+s*1.823,1.177,z+.763),.146,TEAL,QUILT,n=22)
        disc(m,x+s*1.823,1.177,z+.76,.128,.047,GILT,GOLD)
    board(m,x,.697,z,3.724,.216,1.463,WALNUT,WOOD,.033)
    board(m,x,.829,z,3.639,.063,1.474,GILT,GOLD)
    board(m,x,.975,z,3.597,.291,1.532,'317369',QUILT,.111)
    for i in range(24):disc(m,x+(i-11.5)*.14,.958,z+.768,.021,.018,HONEY,GOLD,8)
    for i in range(7):
        for d in (-1,1):m.ball(x+(i-3)*.474,1.117,z+d*.322,.039,.012,.039,EBONY,QUILT,6)
    # Heritage runner with a woven edge and separate knotted fringe.
    board(m,1.534,.018,4.1,5.228,.026,3.497,'8d2c23',RUG,.006)
    for i in range(92):
        for side in (-1,1):
            b=1.534+(i-45.5)*.056
            m.rod((b,.019,4.1+side*1.712),(b+.021,.012,4.1+side*m.rand(1.81,1.869)),.013,'dcb777',TUFT,n=4)
    # Repair chest with brass corners and a fitted tray of spare gears.
    x,z=-9.45,1.498
    for h,t in [(.493,.942),(1.106,.241)]:
        board(m,x,h,z,2.382,t,1.543,OAK,WOOD,.046)
    for sign in (-1,1):
        board(m,x+.79*sign,.645,z,.153,1.24,1.588,EBONY)
        for yy in (.158,1.08):rivet(m,x+.79*sign,yy,z+.803,.038)
        board(m,x+1.127*sign,.606,z+.768,.116,1.18,.073,GILT,GOLD)
    board(m,x,.928,z+.79,.344,.286,.074,GILT,GOLD)
    disc(m,x,.896,z+.842,.048,.027,EBONY,STEEL,10)
    for i in range(7):
        m.rod((x-1.023,1.224,z+(i-3)*.198),(x+1.023,1.224,z+(i-3)*.198),.012,EBONY,WOOD,n=5)
    x,z=-6.923,2.621
    board(m,x,.242,z,1.877,.443,1.461,WALNUT)
    board(m,x,.466,z,1.772,.03,1.387,TEAL,QUILT)
    for s in (-1,1):
        board(m,x+s*.891,.567,z,.111,.263,1.489,OAK)
        board(m,x,.567,z+s*.694,1.813,.263,.114,OAK)
    for u,v,t in [(-.364,-.099,19),(.339,.229,15),(.491,-.352,13)]:
        k=len(m.rows)
        cog(m,0,0,0,t,.1,.042)
        place(m,k,(x+u,.543,z+v),X,-Z,Y)
    # Watchmaker's table, drawer, domed mantel clock and winding key.
    x,z=7.134,2.991
    for s in (-1,1):
        for d in (-1,1):
            m.lathe(x+1.573*s,0,z+.647*d,[(0,.142),(.104,.159),(.191,.105),(.419,.082),(.63,.142),
               (.735,.121),(1.061,.092),(1.162,.146),(1.348,.146)],WALNUT,WOOD,16)
        board(m,x+1.52*s,1.208,z,.22,.29,1.398,OAK)
    board(m,x,1.249,z,3.365,.356,1.517,WALNUT)
    board(m,x,1.225,z+.776,1.834,.297,.097,OAK)
    rivet(m,x,1.225,z+.863,.086)
    board(m,x,1.552,z,3.901,.227,1.876,OAK,WOOD,.074)
    board(m,x,1.677,z,2.327,.147,1.198,EBONY)
    board(m,x,1.769,z,2.197,.094,1.121,GILT,GOLD)
    board(m,x+.08,2.229,z+.173,1.544,.893,.957,WALNUT)
    disc(m,SMALL[0],SMALL[1],3.097,.793,.954,WALNUT,WOOD,56)
    dial(m,SMALL,.676,False)
    board(m,8.154,1.932,3.45,.644,.264,.381,WALNUT)
    disc(m,8.319,1.918,3.682,.126,.092,GILT,GOLD)
    m.rod((KEY[0],KEY[1],3.302),KEY,.049,HONEY,GOLD)
    k=len(m.rows)
    m.rod(KEY,V(KEY)+.302*X,.031,GILT,GOLD)
    disc(m,KEY[0]+.302,KEY[1],KEY[2]+.096,.061,.211,WALNUT,WOOD,14)
    motion(m,k,61,KEY)
    board(m,5.84,1.671,3.212,.691,.019,.971,IVORY,PLAN)
    m.lathe(8.683,1.667,z,[(0,.151),(.083,.182),(.269,.162),(.317,.064),(.413,.069)],TEAL,SHADE)
    m.rod((8.686,2.015,z),(8.439,2.601,z+.103),.014,HONEY,GOLD,n=6)


def arch(m,x,y,z,r,w,c,tag):
    for j in range(36):
        def pt(i):
            return (x+r*cos(i*pi/36),y+r*sin(i*pi/36),z)
        beam(m,pt(j),pt(j+1),w,w,c,tag)


def arched_window(m,x):
    y,r=6.582,1.554
    # Solid spandrels around a genuine opening.
    for j in range(24):
        def edge(i):
            return x+r*cos(pi*i/24),y+r*sin(pi*i/24),0
        a,b=edge(j),edge(j+1)
        m.quad(a,(a[0],9.91,0),(b[0],9.91,0),b,'c79e72',LIME,True)
    m.box(x,.791,-.19,2*r,1.582,.38,WALNUT,WOOD)
    for radius,w,d,c,t in [(1.584,.243,.128,WALNUT,WOOD),(1.453,.053,.191,GILT,GOLD),(1.381,.122,.08,TEAL,STEEL)]:
        arch(m,x,y,d,radius,w,c,t)
        for s in [-1,1]:m.box(x+s*radius,4.082,d,w,5.032,w,c,t)
    for yy in [3.279,4.913,6.582]:
        m.box(x,yy,.11,2.888,.095,.151,TEAL,STEEL)
        m.box(x,yy+.053,.194,2.763,.021,.019,GILT,GOLD)
    m.box(x,4.093,.121,.092,5.214,.163,TEAL,STEEL)
    for j in range(1,6):
        beam(m,(x,y,.123),(x+1.412*cos(j*pi/6),y+1.412*sin(j*pi/6),.123),.053,.063,TEAL,STEEL)
    arch(m,x,y,.137,.634,.063,TEAL,STEEL)
    board(m,x,1.556,.156,3.597,.268,.863,OAK)
    board(m,x,1.329,.136,3.251,.153,.483,WALNUT)
    for s in (-1,1):beam(m,(x+1.128*s,.76,.077),(x+1.128*s,1.484,.517),.169,c=WALNUT)


def vista(m):
    # Stepped town roofs on a sloping ridge below the tower windows.
    for row in range(3):
        span=2.39+row*.644
        for i in range(-8,9):
            x=i*span+m.rand(-.256,.253)
            if abs(x)>25:continue
            z=-5.63-row*4.079+m.rand(-.476,.476)
            w=span*m.rand(.379,.5)
            h=m.rand(.97,2.521)+row*1.12
            c=m.pick(['b78861','d6b482','b8967e','c0956b'])
            roof=m.pick(['a75231','773d35','475566','905137'])
            m.box(x,(h-6.)*.5,z,2*w,h+6.,2.172,c,ROOF)
            m.mesh([(x-w,h,z+1.088),(x+w,h,z+1.088),(x,h+1.04,z+1.088)],[(0,1,2)],c,ROOF)
            for s in (-1,1):
                m.quad((x,h+1.071,z-1.263),(x,h+1.071,z+1.263),(x+s*(w+.163),h-.089,z+1.263),
                       (x+s*(w+.163),h-.089,z-1.263),roof,SHINGLE,True)
                for j in range(2):m.box(x+w*.443*s,h-.726-1.174*j,z+1.107,.312,.518,.031,'3b4b51',WINDOW)
            if i%3:m.box(x+.31,h+.68,z-.263,.347,1.49,.376,EBONY,ROOF)
    for j in range(3):
        for i in range(-36,36):
            def v(k):
                return (k*.828,4.66+1.068*j+1.176*sin(k*.31+j)+m.ridge[k+36],-15.17-j*1.976)
            a,b=v(i),v(i+1)
            m.quad((a[0],-6,a[2]),(b[0],-6,b[2]),b,a,['476c51','598387','899c9e'][j],HILL,True)
    for i in range(39):
        x,z=m.rand(-23,23),m.rand(-12.43,-3.841)
        h=m.rand(1.67,5.42)
        m.rod((x,-5.7,z),(x,h,z),.094,EBONY,ROOF,n=5)
        for j in range(6):
            # Uneven whorls with drooping branch tips, finer at the crown.
            pts=[(x,h+.46-j*.412,z)]
            for b in range(16):
                a=b*tau/16+j*2.14+i
                r=(.329+j*.094)*(.77+.16*sin(i*53+b*17+j)+.21*(b%2))
                pts.append((x+r*cos(a),h-.257-j*.412-.27*(b%2)+.094*cos(3*a),z+r*sin(a)))
            m.mesh(pts,[(0,(b+1)%16+1,b+1) for b in range(16)],m.pick(['285548','314d44','557045']),PINECONE)


def panel(m,left,right):
    w=right-left
    if w<.1:return
    x=(right+left)*.5
    m.box(x,4.911,-.259,w,9.974,.512,'cfa878',LIME)
    m.box(x,.913,.04,w,1.88,.12,WALNUT,WOOD)
    for y,h,d,c in [(.143,.254,.192,EBONY),(1.813,.168,.213,OAK),(1.946,.046,.226,GILT),
                    (8.963,.261,.281,WALNUT),(8.651,.071,.185,GILT),(9.424,.361,.271,OAK)]:
        m.box(x,y,d*.5,w,h,d,c,GOLD if c==GILT else WOOD)
    n=max(1,round(w/1.425))
    for i in range(n):
        u=left+(i+.5)*w/n
        if w/n>.62:m.frame(u,.964,.127,w/n-.163,1.231,OAK,.057,WOOD)


def bookcase(m,x):
    for s in (-1,1):
        board(m,x+s*1.533,3.52,.514,.214,7.042,1.026,WALNUT)
    for j in range(7):
        h=.196+j*1.134
        board(m,x,h,.531,3.275,.146,1.122,OAK)
        if j==6:break
        for i in range(12):
            u=x-1.29+i*.233
            v=m.rand(.63,1.01)
            board(m,u,h+.07+v*.5,.741,.217,v,.597,m.pick(['73332c','315151','805235','984932','48523f']),QUILT)
            for dy in (.172,.229,v-.036):m.box(u,h+dy,1.041,.196,.023,.019,HONEY,GOLD)


def walls(m):
    m.ridge=[m.rand(-.45,.45) for i in range(73)]
    for side in range(4):
        k=len(m.rows)
        length=12.43 if side%2==0 else 9.08
        centers=[-10.292] if side==0 else [-4.491,4.491] if side==2 else [-2.296,2.296]
        a=-length
        for x in centers:
            panel(m,a,x-1.554)
            arched_window(m,x)
            a=x+1.554
        panel(m,a,length)
        posts=[-12.177,-8.447,-1.148,11.721] if side==0 else [-11.971,-6.463,-2.544,2.544,6.463,11.971] if side==2 else [-8.736,-4.251,0,4.251,8.736]
        for x in posts:
            m.box(x,4.893,.167,.381,9.881,.414,EBONY,WOOD)
            m.box(x,4.893,.392,.246,9.881,.061,OAK,WOOD)
            for y in [.341,1.831,8.581,9.27]:
                board(m,x,y,.234,.554,.164,.508,BLUED,STEEL)
                rivet(m,x,y,.496)
        if side==0:
            bigx,bigy,_=BIG
            board(m,bigx,bigy,.228,6.744,7.081,.369,WALNUT)
            disc(m,bigx,bigy,.519,3.391,.297,EBONY,WOOD,88)
            lamp(m,-1.114,3.593,.776)
            lamp(m,11.673,3.021,.776)
        else:
            for x in ([-8.649,8.649] if side==2 else [-6.672,6.672]):
                bookcase(m,x)
            lamp(m,0,7.72 if side==2 else 4.39,.721)
            if side==2:
                for dx in (-1.141,1.141):
                    board(m,dx,3.531,.213,2.263,6.941,.327,WALNUT)
                    for y in (1.822,5.199):
                        m.frame(dx,y,.446,1.813,2.866,OAK,.082,WOOD)
                    rivet(m,dx*.217,3.27,.428,.109)
        end=len(m.rows)
        vista(m)
        tile(m,k,side)
        for t in m.rows[end:]:t[:,:,9]=12
        origin=[(0,0,-8.05),(-12.434,0,1.03),(0,0,10.11),(12.434,0,1.03)][side]
        place(m,k,origin,[X,-Z,-X,Z][side],Y,[Z,X,-Z,-X][side])


def room(m):
    k=len(m.rows)
    for i in range(26):
        z=-8.33+(i+.5)*.729
        edges=[-12.65,-8.038+i%3*1.78,-1.702+i%3*1.81,5.118+i%3*1.64,12.65]
        for a,b in zip(edges,edges[1:]):
            m.box((a+b)/2,-.095,z,b-a-.008,.189,.722,m.pick(['905333','a06a48','865134','865735']),FLOOR)
            for dt in (-.218,.218):
                m.rod((a+.107,-.023,z+dt),(a+.107,.002,z+dt),.019,EBONY,STEEL,n=6)
    m.box(0,-.29,1.03,25.3,.307,19.06,EBONY,WOOD)
    # Masonry storey and the ground beneath the houses stay in all cutaway views.
    m.box(0,-3.059,1.03,25.17,5.67,18.97,'84684f',LIME)
    for height,w in [(-.52,.376),(-.836,.194),(-4.873,.253)]:
        m.box(0,height,1.03,25.44,w,19.22,'644636',LIME)
    for x in (-12.314,12.314):
        for z in (-8.09,10.15):
            m.box(x,-3.17,z,.962,5.73,.945,'654838',LIME)
    m.box(0,-5.853,0,62.9,.612,62.9,'554f37',HILL)
    tile(m,k,6)
    k=len(m.rows)
    m.box(0,10.201,1.03,25.692,.129,19.23,EBONY,WOOD)
    for i in range(26):
        m.box((i-12.5)*.984,10.041,1.03,.966,.273,19.19,WALNUT,WOOD)
    for z in (-7.43,-3.47,.547,4.797,9.402):
        m.box(0,9.59,z,25.114,.718,.691,EBONY,WOOD)
        m.box(0,9.224,z,25.114,.084,.519,OAK,WOOD)
        for x in (-10.943,-6.11,-1.33,3.72,8.65,11.543):
            board(m,x,9.583,z,.154,.866,.781,BLUED,STEEL)
            rivet(m,x,9.406,z+.388,.057)
        for s in (-1,1):beam(m,(12.23*s,7.57,z),(10.39*s,9.61,z),.282,.374,WALNUT)
    for i in range(-4,5):m.box(i*2.689,9.879,1.03,.263,.37,19.12,OAK,WOOD)
    tile(m,k,4)
    walls(m)


def compose(m):
    m.body=m.body[:0]
    room(m)
    k=len(m.rows)
    dial(m,BIG,3.019,True)
    mechanism(m)
    tile(m,k,0)
    k=len(m.rows)
    furnishings(m)
    tile(m,k,7)
    k=len(m.rows)
    # A pair of workshop blueprints behind the bench.
    for x in (-5.753,-3.72):
        board(m,x,1.12,-7.403,1.77,1.138,.151,WALNUT)
        label(m,x,1.12,-7.318,1.592,.982,PLAN)
    tile(m,k,0)
    label(m,0,0,-31,2,2,SKYBOX)
    k=len(m.rows)
    for i in range(94):
        x,y,z=m.rand(-11.72,10.72),m.rand(.38,8.441),m.rand(-7.09,5.22)
        w=m.rand(.043,.127)
        label(m,x,y,z,w,w,MOTE)
    for x,y,z in [(-1.114,3.593,-6.889),(11.673,3.021,-6.889)]:
        label(m,x,y,z,2.21,2.79,HALO)
    m.sheets=np.concatenate(m.rows[k:])
    del m.rows[k:]


def editable(scene,mesh,faces):
    from .preview import split_objects
    tag,part=faces[:,10],faces[:,11]
    side=faces[:,8].astype(int)
    groups=side.copy()
    groups[faces[:,9]==12]=8
    groups[(faces[:,9]==12)&(side==2)]=14
    groups[np.isin(tag,[MOTE,HALO,SKYBOX])]=5
    groups[(side==7)&(faces[:,0]>4)]=9
    groups[(side==7)&(faces[:,0]<-5.376)]=10
    groups[(tag==RUG)|(tag==TUFT)]=11
    groups[(side==0)&(faces[:,9]==13)&(faces[:,0]>-.81)&(faces[:,2]>-7.479)]=12
    groups[(side==0)&(faces[:,9]==13)&(faces[:,0]<-1.23)&(faces[:,2]>-7.464)]=13
    groups[part!=0]=part[part!=0]
    names={0:'Rear bays',1:'West gallery',2:'Front cutaway',3:'East gallery',4:'Oak roof',
           5:'Runtime sprites',6:'Parquet',7:'Bench',8:'Hillside village',9:'Winding desk',
           10:'Chest and tray',11:'Runner',12:'Steel carriage',13:'Tower dial',14:'Near rooftops',
           55:'Pendulum',56:'Hour hand',57:'Minute hand',58:'Small hour',59:'Small minute',
           60:'Small seconds',61:'Key'}
    pivots={55:PIVOT,56:BIG,57:BIG,58:SMALL,59:SMALL,60:SMALL,61:KEY}
    for i,(x,y,a) in enumerate(train()):
        names[i+50]=f'Wheel {i+1} - {TEETH[i]} teeth'
        pivots[i+50]=(x,y,SHAFT)
    split_objects(scene,mesh,tag,groups,names,{i:(x,-z,y) for i,(x,y,z) in pivots.items()},'Loft')
    for name in ('Near rooftops','Front cutaway'):
        scene.objects[name].hide_render=scene.objects[name].hide_viewport=True

    # Bake a twelve-second working example into the editable file. The app uses
    # its own live scene clock and controls instead of playing this timeline.
    scene.render.fps=24
    scene.frame_end=289
    for frame in range(1,scene.frame_end+1,3):
        t=(frame-1)/scene.render.fps
        angles={55:-.22*sin(2.8*t),56:tau*(4.05+t/3600)/12,57:tau*(.05+t/3600),
                58:tau*(3.25+t/3600)/12,59:tau*(.25+t/3600),60:tau*t/60}
        for i,count in enumerate(TEETH):
            angles[50+i]=(.147+.3*t)*TEETH[0]/count*(-1 if i in (1,3,4) else 1)
        for part,angle in angles.items():
            obj=scene.objects[names[part]]
            obj.rotation_euler.y=angle
            obj.keyframe_insert('rotation_euler',index=1,frame=frame)
    scene.frame_set(1)


def preview_materials(scene,models):
    import bpy
    from .preview import pack_scans
    pack_scans(models,'Loft',{WOOD:0,FLOOR:0,LIME:6,ROOF:6,SHINGLE:2})
    def shader(t):
        return bpy.data.materials[f'Loft finish {t}'].node_tree.nodes.get('Principled BSDF').inputs
    for t,metal,rough in [(GOLD,.821,.248),(STEEL,.654,.358),(INKED,.394,.213),(SHADE,.447,.23),(WEIGHT,.76,.18)]:
        shader(t)['Metallic'].default_value=metal
        shader(t)['Roughness'].default_value=rough
    shader(LAMP)['Emission Color'].default_value=(1,.442,.134,1)
    shader(LAMP)['Emission Strength'].default_value=7.7
    scene.world=bpy.data.worlds.new('Afternoon haze')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.589,.739,.922,1)
    sun=next(o for o in scene.objects if o.type=='LIGHT')
    sun.rotation_euler=(.912,-.73,-.43)
    sun.data.energy=4.6
    sun.data.color=(1.,.716,.456)
    sun.data.angle=.073
    for x,y,z,e,size,c in [(-1.114,3.59,-6.74,122,.194,(1,.453,.123)),(11.67,3.021,-6.81,133,.204,(1,.48,.126)),
                         (-7,7.,-.636,872,3.3,(1,.759,.468)),(6,6.7,-2.16,727,2.36,(1,.794,.487)),
                         (4.27,5.4,5.6,546,2.21,(1,.629,.391))]:
        lamp=bpy.data.lights.new('Clock light','POINT')
        lamp.energy=e
        lamp.color=c
        lamp.shadow_soft_size=size
        obj=bpy.data.objects.new('Clock light',lamp)
        obj.location=(x,-z,y)
        scene.collection.objects.link(obj)
    scene.camera.location=(-.317,-17.72,6.253)
    scene.camera.rotation_euler=(V((0,1.6,3.659))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=27.08
    scene.render.resolution_x=1280
    scene.render.resolution_y=720
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.cycles.use_denoising=True
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='VERTEX'
