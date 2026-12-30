"""Underground river, Y up. One water level for the shoreline, drops and reflections."""
from math import atan2
from .model import *
from .props import board
from .deep import disc, rim, chain, group, label

LEVEL=-.56
BANK,_,ROCK,FLOWSTONE,RIM,POOL,CRYSTAL,PEARL,LAMP,GOLD,MAP,SIGN=range(78,90)
FALL,DROP,FOAM,HALO,DARK,ROPE,BRONZE,STRATA=range(90,98)
SLATE=['575150','615b57','595250','766655','525151','716157']
CALCITE=['c3a782','a48362','dcc6a1','b79a75','d4b689']
STEEL,AMBER,BEAM,TEAK,COPPER='292e2d','ffbf60','5c3521','a96b37','c18241'


def rings(m,rows,c,tag,reverse=False):
    n=len(rows[0])
    faces=[]
    for j in range(1,len(rows)):
        for i in range(n):
            u=j*n+i
            v=j*n+(i+1)%n
            faces.extend([[u-n,v-n,v],[u-n,v,u]])
    m.mesh([p for row in rows for p in row],[f[::-1] for f in faces] if reverse else faces,c,tag)


def stone(m,x,y,z,w,h,d,c=None,tag=ROCK,n=8):
    # Tilted bedding planes, several fracture faces and a broken crown.
    a=m.rand(0,tau)
    lean=m.rand(-.29,.29)
    rows=[]
    for j,(v,rad) in enumerate([(-1,.53),(-.36,.97),(.28,1),(.79,.744),(.97,.36),(1,0)]):
        row=[]
        for i in range(n):
            t=i*tau/n+.11*sin(a+j)
            r=rad*(1+.14*cos(3*t+a)+.086*sin(4*t-2*a)+m.rand(-.082,.082))
            row.append((x+w*(cos(t)*r+lean*v),y+h*(v+r*.218*sin(t+a)),z-d*sin(t)*r))
        rows.append(row)
    rings(m,rows,c or m.pick(SLATE),tag)


def deposit(m,x,y,z,w,h,c=None,n=8):
    # Growth around a drip axis. Tips and roots have opposite winding on the roof.
    a=m.rand(0,tau)
    lean=m.rand(-.24,.24)
    rows=[]
    profile=[(-.066,1.24),(.116,.912),(.34,.701),(.51,.548),(.77,.368),(.93,.197),(1,0)]
    if h>0:
        profile=[(-.04,1.24),(.169,.991),(.226,.784),(.339,.744),(.375,.613),(.573,.537),(.638,.427),(.829,.362),(.919,.237),(.982,.159),(1,0)]
    for v,r in profile:
        row=[]
        for i in range(n):
            t=i*tau/n
            rad=w*r*(1+.153*sin(t*3+a)+.104*cos(t*5-v+a)+m.rand(-.134,.134))
            row.append((x+rad*cos(t)+w*lean*v,y+v*h,z-rad*sin(t)*.86))
        rows.append(row)
    rings(m,rows,c or m.pick(CALCITE),FLOWSTONE,h<0)
    return x+w*lean,y+h,z


def sector(m,k,angle,roof=False):
    i=round(angle*64/tau)%64
    for t in m.rows[k:]:
        t[:,:,8:10]=(i%16,i//16+(4 if roof else 0))


def chamber(m):
    label(m,0,1,0,2,2,DARK)
    # Four irregular portals. The openings are widest upstream and narrow at
    # the lateral tributaries. Attach each column and its cluster as one unit.
    for i in range(64):
        a=i*tau/64
        width=[.683,.357,.449,.297][round(i/16)%4]
        dist=abs((a+pi/4)%(pi/2)-pi/4)
        radius=16.35+1.23*sin(6*a+.71)+.728*sin(a*13)
        k=len(m.rows)
        x,z=radius*sin(a),-radius*cos(a)
        if dist>=width:
            rows=[]
            r=m.rand(1.69,2.91)
            for j,(y,w) in enumerate([(-2,1.42),(.43,1.18),(2.16,.967),(4.2,.822),(5.38,.95),(7.42,1.15),(9.64,1.65),(12.9,1.77),(16,1.51)]):
                row=[]
                for h in range(12):
                    t=tau*h/12
                    R=r*w*(1+.197*sin(4*t+i)+m.rand(-.15,.16))
                    row.append((x+.463*sin(j*1.6+i)+R*cos(t),y+.56*sin(t+a+j*.3),z-R*sin(t)))
                rows.append(row)
            rings(m,rows,m.pick(SLATE),STRATA)
            for j in range(5):
                t=a+m.rand(-.095,.095)
                R=radius-r*m.rand(.9,1.28)
                u,v=R*sin(t),-R*cos(t)
                h=m.rand(.52,2.81)
                stone(m,u,LEVEL+.046,v,m.rand(.91,2.03),h,m.rand(.95,1.93))
                if j%2:
                    deposit(m,u,LEVEL-.183,v,m.rand(.37,.93),h+m.rand(.724,4.6))
            for j in range(4):
                t=a+m.rand(-.071,.071)
                R=radius-r*m.rand(1.12,1.48)
                deposit(m,R*sin(t),9.78,-R*cos(t),m.rand(.226,.741),-m.rand(2.044,7.81))
        sector(m,k,a)
        k=len(m.rows)
        # Overhanging shelves anchor the stalactites, even at shallow pitch.
        y=10.91+1.22*cos(4*a)+1.624*max(0.,cos(a))**13-.61*sin(13*a)
        u,v=12.52*sin(a),-12.52*cos(a)
        stone(m,u,y,v,3.34,2.42,3.52,m.pick(SLATE),STRATA,10)
        stone(m,x,y+2.71,z,4.2,3.02,4.2,m.pick(SLATE),STRATA)
        for j in range(7):
            t=a+m.rand(-.056,.056)
            R=m.rand(10.83,14.27)
            size=m.rand(.53,1.4)
            deposit(m,R*sin(t),y-.46,-R*cos(t),size*m.rand(.119,.474),-1.91-size*m.rand(.427,2.31),n=6)
        sector(m,k,a,True)
    # Shorter front row breaks up the skyline under a closer recessed vault.
    for i in range(25):
        k=len(m.rows)
        x=(i-12)*.846
        z=-4.79+.78*sin(x*.744)
        y=12.314-.031*x*x+.362*cos(x*1.27)
        stone(m,x,y,z,2.22,1.853,2.42,m.pick(SLATE),STRATA)
        for j in range(4):
            deposit(m,x+m.rand(-.43,.43),y-.64,z+m.rand(-.75,.75),m.rand(.123,.357),-m.rand(1.64,3.823),n=6)
        sector(m,k,atan2(x,-z),True)
    # The drips share their landing coordinates with the water shader.
    for j,(x,y,z) in enumerate([(-3.82,5.664,-4.43),(-.55,6.33,-4.85),(3.418,5.718,-4.158)]):
        k=len(m.rows)
        top=11.51
        start=len(m.rows)
        tip=deposit(m,x,top,z,.472,y-top,n=10)
        for t in m.rows[start:]:
            t[:,:,0]+=x-tip[0]
        m.ball(x,y-.036,z,.043,.115,.043,'a4ecff',DROP,8)
        group(m,len(m.rows)-1,50+j)
        sector(m,k,atan2(x,-z),True)


def shore(x):
    return 3.36+.316*sin(x*1.16)+.263*cos(x*1.93)-.006*x*x


def ledge(m):
    # Closed cross-section under the front path. Sloped lips continue below
    # the water, with a level area covering the complete pet navigation strip.
    profiles=[]
    for i in range(89):
        x=-15.4+i*.35
        a=shore(x)+m.rand(-.159,.159)
        b=12.66+.525*cos(x*.856)+.73*sin(x*.342)+.523*cos(2.12*x)+m.rand(-.258,.258)
        profiles.append([(x,-1.94,a-.937),(x,-.524,a-.474),(x,m.rand(-.25,-.038),a),
                         (x,0,4.046),(x,0,6.7),(x,0,9.87),(x,0,10.79),
                         (x,-.136,b),(x,-.681,b+.57),(x,-2,b+.93)])
    pts=[p for row in profiles for p in row]
    faces=[]
    for i in range(88):
        for j in range(9):
            a=i*10+j
            faces.extend([[a,a+1,a+11],[a,a+11,a+10]])
    m.mesh(pts,faces,'8d7961',BANK)
    # The dry trail continues into a craggy outcrop beyond the walkable area.
    for i,row in enumerate(profiles):
        if i%2:continue
        x,_,z=row[7]
        r=m.rand(.536,1.648)
        stone(m,x,-.34,z,r,m.rand(.54,.993),r*.794)
        if abs(x)>8 or -3<x<1:
            stone(m,x+.627,-.487,z+.839,r*1.42,r*.636,r*1.037)
    for x,z,w,h,d in [(-12,9.8,3.45,1.58,3.22),(11.57,11.72,3.66,2.066,3.011),
                      (-6.891,12.936,2.57,1.107,1.874),(3.14,13.013,2.384,.796,1.361)]:
        stone(m,x,-.46,z,w,h,d,n=11)
    # Sloping end caps and outcrops break the straight transverse cut at either end.
    for sign,end in [(-1,profiles[0]),(1,profiles[-1])]:
        rim_pts=end+[(sign*15.4,-2.36,7.)]
        faces=[[i,i+1,10] for i in range(9)]
        m.mesh(rim_pts,faces if sign>0 else [f[::-1] for f in faces],'595354',ROCK)
        for j in range(16):
            stone(m,sign*(15.1+.75*sin(j*.673)),-.202,2.96+.581*j,m.rand(.891,1.51),m.rand(.57,1.821),1.17)
    for i in range(77):
        x=m.rand(-14,14)
        z=shore(x)
        r=m.rand(.23,.845)
        stone(m,x,-.179,z-.307,r,r*m.rand(.36,.88),.77*r)
        if i%2:
            stone(m,x,-.14,11.69+.342*cos(x),r,.636*r,r*.83)
    for i in range(148):
        x=m.rand(-12.66,12.66)
        z=m.rand(4.126,10.68)
        r=m.rand(.045,.154)
        if abs(x)<9.95 and z<8.9:r*=.64
        stone(m,x,-.016,z,r,r*.424,.719*r,n=5)
    for s in [-1,1]:
        for i in range(12):
            r=m.rand(.45,1.762)
            stone(m,s*m.rand(11.47,13.87),-.114,m.rand(4.28,11.07),r,m.rand(.351,1.33),.91*r)


def rimstone(m,x,z,y,w,d,spill=True):
    # Corrugated calcite lips, wet insides and a shallow overflow over the low edge.
    n=56
    phase=m.rand(0,tau)
    def pt(i,r,h):
        a=tau*i/n
        k=r*(1+.074*sin(3*a+phase)+.047*cos(5*a)+.038*cos(9*a+phase))
        return x+w*k*cos(a),h,z-d*k*sin(a)
    rows=[]
    for r,h in [(.868,LEVEL-.41),(1,y-.136),(1.014,y-.026),(.998,y+.059),(.924,y+.084),(.908,y-.092),(.02,y-.361)]:
        rows.append([pt(i,r,h+.042*sin(i*1.34+phase)) for i in range(n)])
    rings(m,rows,'d7b58c',RIM)
    pts=[pt(i,.958,y) for i in range(n)]+[(x,y,z)]
    m.mesh(pts,[[n,i,(i+1)%n] for i in range(n)],'499087',POOL)
    if spill:
        for j in range(39,48):
            for a,b in [(0,.15),(.15,1.)]:
                def lip(i,v):
                    p=pt(i,.963+.155*sqrt(v),y+.082-.061*v-(y-LEVEL+.119)*v*v)
                    return p
                m.quad(lip(j,a),lip(j+1,a),lip(j+1,b),lip(j,b),'d3ecea',FALL)


def side_cluster(m,start,side):
    # The cap, falling water and spires must never separate during a cutaway.
    for t in m.rows[start:]:
        t[:,:,8:10]=(side,8)


def river(m):
    r=30.45
    m.quad((-r,LEVEL,r),(r,LEVEL,r),(r,LEVEL,-r),(-r,LEVEL,-r),'236560',WATER)
    for x,z,w,h in [(-10.77,-5.83,2.91,2.74),(-8.744,-4.72,2.01,1.384),
                    (8.92,-5.53,2.884,1.566),(10.44,-3.81,2.11,1.816),
                    (5.51,1.551,1.677,.767),(-4.79,-.536,.808,.524),
                    (3.976,-6.21,.77,.44),(7.465,-9.465,2.33,.98)]:
        stone(m,x,LEVEL-.056,z,w,h,w*.726,n=12)
        for j in range(6):
            a=tau*j/6
            stone(m,x+w*.786*cos(a),LEVEL-.158,z+.612*w*sin(a),.454*w,h*m.rand(.391,.857),.477*w)
    for x,z,h,r in [(-11.189,-5.891,7.86,1.316),(-8.71,-5.392,4.433,.816),
                    (9.029,-5.62,5.821,1.366),(7.87,-5.928,3.358,.68),
                    (5.243,1.499,2.479,.653),(7.88,-9.685,3.61,1.291)]:
        start=len(m.rows)
        deposit(m,x,LEVEL-.196,z,r,h,n=14)
        for j in range(9):
            a=tau*j/9
            deposit(m,x+r*.977*cos(a),LEVEL-.243,z+.94*r*sin(a),r*m.rand(.22,.547),h*m.rand(.283,.88))
        if z<0:
            side_cluster(m,start,0 if x<0 else 1)
    for x,z,y,w,d in [(-9.321,-3.21,1.73,1.783,1.167),(-8.774,-1.84,1.036,2.297,1.292),
                      (-8.171,-.427,.478,2.52,1.292),(-7.86,.958,-.116,2.377,1.142)]:
        rimstone(m,x,z,y,w,d)
    rimstone(m,-2.92,1.912,-.263,1.113,.641,False)
    for j in range(31):
        a=j*2.4
        r=.12+.514*sqrt(j/31)
        b=m.rand(.047,.136)
        m.ball(-2.92+cos(a)*r,-.301+.031*sin(j),1.912+r*.59*sin(a),b,b,b,m.pick(['fff0c8','dec199','d4a873']),PEARL,8)
    # No detached spray cards. Water falls from a split in a real rock shelf.
    start=len(m.rows)
    stone(m,9.478,4.412,-7.71,3.726,1.451,1.818,n=11)
    stone(m,8.963,2.197,-8.067,2.192,3.42,1.8,n=11)
    stone(m,10.68,1.312,-7.93,2.469,3.851,1.72,n=10)
    for j in range(19):
        x=6.346+.073*j
        run=.831+.092*sin(j*2.364)
        side=.109*sin(j*3.58)
        for h in range(8):
            def pt(u,v):
                f=v/8
                return (x+u-run*f-.546*f*f+side*f,4.31-5.105*f*f,-7.187+1.206*f+.125*sin(j))
            m.quad(pt(0,h+1),pt(.096,h+1),pt(.096,h),pt(0,h),'b8d2dc',FALL)
    side_cluster(m,start,1)


def hurricane(m,x,y,z,s):
    def turn(points,c,tag):
        m.lathe(x,y,z,[(h*s,r*s) for h,r in points],c,tag,18)
    turn([(0,.303),(.084,.344),(.213,.28),(.274,.317),(.314,.24),(.314,0)],STEEL,BRONZE)
    turn([(.183,.287),(.21,.301),(.229,.281)],COPPER,GOLD)
    turn([(.303,.197),(.39,.244),(.72,.212),(.848,.16)],AMBER,LAMP)
    turn([(.824,.196),(.913,.351),(.962,.333),(1.034,.173),(1.172,.148),(1.184,0)],STEEL,BRONZE)
    turn([(.912,.357),(.954,.352)],COPPER,GOLD)
    for side in [-1,1]:
        for k in [-1,1]:
            u=x+side*.193*s
            m.rod((u,y+.226*s,z+k*.164*s),(u,y+.927*s,z+k*.161*s),.018*s,COPPER,GOLD,n=6)
        u=x+side*.294*s
        m.rod((u,y+.166*s,z),(u,y+.92*s,z),.042*s,STEEL,BRONZE)
        disc(m,u,y+.502*s,z+.035*s,.062*s,.055*s,COPPER,GOLD)
    chain(m,[(x+.318*s*cos(i*pi/12),y+s*(.963+.466*sin(i*pi/12)),z) for i in range(13)],.024*s,STEEL)
    label(m,x,y+.563*s,z+.33*s,3.316*s,3.316*s,HALO)


def tripod(m):
    x,z=8.934,4.738
    for a in [.44,.44+tau/3,.44+2*tau/3]:
        def pos(f):
            return (x+(.135+.643*f)*cos(a),1.661*(1-f)+.032,z+(.135+.643*f)*sin(a))
        m.rod(pos(0),pos(1),.074,TEAK,WOOD,.056)
        for f in [0,.624,.946]:
            m.rod(pos(f),pos(f+.059),.083,COPPER,GOLD)
        m.rod(pos(.596),(x,.953,z),.028,STEEL,BRONZE)
    m.rod((x,.85,z),(x,1.894,z),.083,STEEL,BRONZE)
    m.lathe(x,1.595,z,[(0,.212),(.073,.244),(.178,.209),(.277,.16),(.277,0)],COPPER,GOLD)
    for s in [-1,1]:
        u=x+s*.513
        chain(m,[(x,1.81,z),(u,1.81,z),(u,2.332,z)],.053,STEEL,BRONZE)
        m.rod((u-.063,2.332,z),(u+.063,2.332,z),.114,COPPER,GOLD)
    for v,r,d,c,t in [(0,.478,.742,STEEL,BRONZE),(.316,.501,.082,COPPER,GOLD),(-.316,.486,.062,COPPER,GOLD),
                      (-.427,.397,.194,STEEL,BRONZE),(.421,.449,.119,STEEL,BRONZE),(.49,.393,.03,AMBER,LAMP)]:
        disc(m,x,2.332,z+v,r,d,c,t,32)
    for j in range(4):
        disc(m,x,2.332,z-.51-j*.055,.327-.041*j,.044,STEEL,BRONZE)
    rim(m,x,2.332,z+.513,.417,.039,COPPER,GOLD,32)
    for i in [-1,0,1]:
        m.rod((x+i*.186,1.976,z+.525),(x+i*.186,2.688,z+.525),.012,STEEL)
    label(m,x,2.332,z+.544,3.913,3.913,HALO)


def camp(m):
    # Trestle bench. Two pet seats sit on the upper slats at Y=.795.
    for x in [-5.108,-2.464]:
        for dz in [-.391,.391]:
            board(m,x,.303,5.091+dz,.268,.606,.251,BEAM)
            board(m,x,.099,5.091+dz,.297,.182,.291,STEEL,BRONZE)
        board(m,x,.58,5.091,.331,.174,1.19,BEAM)
    m.box(-3.786,.31,5.091,2.784,.158,.169,TEAK,WOOD)
    for j in range(3):
        z=4.68+j*.411
        board(m,-3.786,.716,z,3.715,.158,.392,m.pick(['975332','ad643c','a86131']))
        for x in [-5.108,-2.464]:
            m.rod((x,.786,z),(x,.801,z),.043,COPPER,GOLD,n=8)
    # Folding survey desk with iron stretcher struts and brass pivots.
    x,z=.973,5.164
    for s in [-1,1]:
        u=x+s*1.064
        for j in [-1,1]:
            v=z+j*.612
            m.box(u,.576,v,.127,1.152,.136,BEAM,WOOD)
            m.box(u,.104,v,.147,.21,.154,COPPER,GOLD)
            m.rod((u,.17,v),(u,.989,z-j*.612),.033,STEEL,BRONZE)
            m.rod((u,.324,v),(x+s*.399,1.104,v),.04,COPPER,GOLD)
        m.box(u,.989,z,.174,.194,1.449,BEAM,WOOD)
    for j in range(4):
        board(m,x,1.181,z+.411*(j-1.5),2.842,.154,.404,'a76a3d')
    for s in [-1,1]:
        m.box(x,1.029,z+s*.672,2.147,.188,.121,BEAM,WOOD)
        for u in [x-.793,x+.793]:
            disc(m,u,1.036,z+s*.741,.053,.045,COPPER,GOLD,8)
    board(m,.719,1.291,z,1.606,.062,1.217,'51291e',CLOTH)
    m.box(.719,1.357,z,1.516,.073,1.121,IVORY,CLOTH)
    k=len(m.rows)
    for j in range(14):
        def sheet(i,v):
            return (.003+i*1.431,1.4+.042*sin(v*3.142),z+.531-1.062*v)
        a,b=j/14,(j+1)/14
        m.mesh([sheet(0,a),sheet(1,a),sheet(1,b),sheet(0,b)],[[0,1,2],[0,2,3]],IVORY,MAP,
               [(0,1-a),(1,1-a),(1,1-b),(0,1-b)])
    group(m,k,53)
    for j in range(2):
        m.rod((1.564+.089*j,1.302,4.966),(1.594+.089*j,1.302,5.686),.029,[STEEL,COPPER][j],GOLD)
    m.rod((1.971,1.262,5.421),(1.971,1.363,5.421),.212,COPPER,GOLD,n=24)
    m.rod((1.971,1.363,5.421),(1.971,1.372,5.421),.176,'a2c9b7',CRYSTAL,n=24)
    m.rod((1.843,1.387,5.489),(2.104,1.387,5.354),.022,'a92e16')
    hurricane(m,1.981,1.264,4.722,.698)
    # Rolled spare survey chart with bindings under the front lip.
    m.rod((-.195,1.337,4.53),(1.443,1.337,4.53),.084,IVORY,CLOTH,n=12)
    for u in [.146,1.192]:
        m.rod((u,1.337,4.53),(u+.069,1.337,4.53),.093,BEAM,WOOD,n=12)
    # An expedition trunk under the desk.
    board(m,.953,.273,z,1.527,.546,.834,'65422f',CLOTH,.041)
    board(m,.953,.586,z,1.553,.149,.847,'865637',CLOTH)
    for u in [.419,1.494]:
        m.box(u,.339,z,.091,.679,.862,STEEL,BRONZE)
        m.box(u,.493,z+.444,.124,.134,.047,COPPER,GOLD)
    m.box(.953,.446,z+.476,.411,.081,.116,TEAK,WOOD)
    tripod(m)


def trail(m):
    # Posts follow the rock lip and the ropes sag between the actual anchor rings.
    posts=[(-10.8,3.72),(-6.8,3.72),(-2.4,3.72),(2.6,3.72),(7.2,3.72),(11,3.72)]
    for i,(x,z) in enumerate(posts):
        m.rod((x,-.37,z),(x,1.036,z),.108,BEAM,WOOD,n=9)
        for y in [.046,.839,.999]:
            m.rod((x,y,z),(x,y+.067,z),.121,COPPER,GOLD)
        rim(m,x,.899,z+.157,.082,.022,'c49763',GOLD,10)
        if i:
            u,v=posts[i-1]
            for j in range(2):
                chain(m,[(u+(x-u)*q/16,.906-.253*sin(q*pi/16)+.019*cos(q*2.7+j*pi),z+.16+.019*sin(q*2.7+j*pi)) for q in range(17)],.026,'c3a578',ROPE)
    for x in [-10.834,-9.471]:
        m.rod((x,-.223,4.449),(x,2.042,4.449),.085,BEAM,WOOD)
        m.rod((x,1.994,4.449),(x,2.115,4.449),.112,COPPER,GOLD)
    board(m,-10.151,1.623,4.594,1.997,.638,.152,TEAK)
    label(m,-10.151,1.623,4.678,1.885,.53,SIGN)
    for x in [-11.033,-9.279]:
        disc(m,x,1.631,4.689,.043,.031,COPPER,GOLD)
    stone(m,-7.841,.042,4.418,.803,.71,.759)
    board(m,-7.841,.695,4.418,.978,.119,.883,BEAM)
    hurricane(m,-7.841,.754,4.418,1.153)
    # A coil of expedition rope and belaying pins by the trail sign.
    for j in range(4):
        chain(m,[(-9.12+.371*cos(tau*k/18),.046+.069*j,5.163+.308*sin(tau*k/18)) for k in range(19)],.039,'b68b54',ROPE,5)
    chain(m,[(-8.753,.236,5.163),(-8.673,.064,5.529),(-8.367,.046,5.632),(-8.123,.046,5.483)],.039,'b68b54',ROPE,5)
    for u in [-9.334,-9.09]:
        m.rod((u,.078,5.143),(u+.076,.316,5.113),.052,STEEL,BRONZE)
    for x,z,r in [(-1.298,5.396,.523),(6.38,3.978,.733),(-10.641,1.322,.614)]:
        stone(m,x,.03,z,r,r*.679,r*.86)
        for i in range(15):
            a=2.4*i
            q=sqrt(i/15)*r*.821
            start=(x+q*sin(a),.169,z+q*cos(a))
            end=(x+q*sin(a)*1.368,.176+1.99*r-q*1.275+m.rand(-.094,.128),z+q*cos(a)*1.369)
            w=r*m.rand(.104,.215)
            m.rod(start,end,w,m.pick(['829fa0','adc9c2','98b9b6']),CRYSTAL,w*.92,6)
            m.rod(end,(end[0]+.031,end[1]+w*1.617,end[2]),w*.92,'e2f4dd',CRYSTAL,0,6)


def compose(m):
    m.body=m.body[:0]
    chamber(m)
    ledge(m)
    river(m)
    trail(m)
    camp(m)
    # Loose rock fragments break up the wet edge at the base of the props.
    for x,z,r in [(-10.39,4.49,.547),(-7.841,4.418,.78),(6.38,3.978,.69),
                  (10.757,4.462,.633),(-1.298,5.396,.417),(-5.981,3.636,.614)]:
        for i in range(19):
            a=i*2.4
            d=r*m.rand(.91,1.946)
            w=m.rand(.049,.204)
            stone(m,x+cos(a)*d,-.029,z+.767*sin(a)*d,w,w*.699,w*.836,n=5)
    m.sheets=np.concatenate([t for t in m.rows if t[0,0,10] in (FALL,HALO)])
    m.rows=[t for t in m.rows if t[0,0,10] not in (FALL,HALO)]

