"""Pelagic observation gallery. World Y is up, the default view faces -Z."""
from .model import *
from .props import board

DECK, _, REEF, CORAL, RIB, TRIM, STRIP, LAMP, MARK = range(78,87)
FISH, FIN, EYE, RAY, BELLY, BELL, ARMS, BUBBLE, SPECK, WINDOW = range(87,97)
SONAR, TRACE, DIAL, LOG, SIGN, VIAL, LENS = range(97,104)
PUMP, VENT, ROV = 60,61,62
STEEL, BLUE, NAVY, RUBBER = '889ba0','365663','1b303f','111c25'
MILK, GOLD, AQUA, BRICK = 'ebe9d9','ec9e43','69f4ff','c3492b'
V=Vector


def group(m,k,part):
    for t in m.rows[k:]:
        t[:,:,11]=part


def sector(m,k,a,ceiling=False):
    # A whole rib, reef colony or overhead panel must cut away together.
    i=round(a*64/tau)%64+(64 if ceiling else 0)
    for t in m.rows[k:]:
        t[:,:,8:10]=(i%16,i//16)


def chain(m,pts,r,c,tag=METAL,n=6):
    for a,b in zip(pts,pts[1:]):
        m.rod(a,b,r,c,tag,n=n)


def disc(m,x,y,z,r,d,c,tag=METAL,n=20):
    m.rod((x,y,z-d*.5),(x,y,z+d*.5),r,c,tag,n=n)


def rim(m,x,y,z,r,w,c,tag=METAL,n=24):
    # Continuous torus around the Z axis.
    pts=[];idx=[]
    for i in range(n):
        for j in range(7):
            a,b=i*tau/n,j*tau/7
            pts.append((x+(r+w*cos(b))*cos(a),y+(r+w*cos(b))*sin(a),z+w*sin(b)))
            u,v=i*7+j,i*7+(j+1)%7
            l,h=(u+7)%(7*n),(v+7)%(7*n)
            idx.extend([[u,l,h],[u,h,v]])
    m.mesh(pts,idx,c,tag)


def label(m,x,y,z,w,h,tag,tilt=0):
    dy,dz=h*.5*cos(tilt),h*.5*sin(tilt)
    m.quad((x-w/2,y-dy,z+dz),(x+w/2,y-dy,z+dz),(x+w/2,y+dy,z-dz),
           (x-w/2,y+dy,z-dz),MILK,tag)


def point(a,r,y):
    return (r*sin(a),y,-r*cos(a)*.826)


def gallery(m):
    n=96
    rimpts=[point(i*tau/n,14.67,0) for i in range(n)]
    m.mesh([(0,0,0)]+rimpts,[[0,1+(i+1)%n,1+i] for i in range(n)],BLUE,DECK)
    for i in range(n):
        a,b=tau*i/n,tau*(i+1)/n
        def band(r,h,s,y,c,t):
            m.quad(point(a,r,h),point(b,r,h),point(b,s,y),point(a,s,y),c,t,True)
        # A continuous skirt runs under the virtual camera on the cutaway side.
        band(14.67,-.009,28.,-.009,BLUE,DECK)
        band(14.67,-1.17,14.67,.015,NAVY,RIB)
        k=len(m.rows)
        for r,h,s,y,c,t in [
            (14.18,-.03,14.18,.57,BLUE,RIB),(14.18,.57,14.41,.74,STEEL,TRIM),
            (14.41,.74,14.84,.74,RUBBER,RIB),(14.17,.462,14.17,.519,AQUA,STRIP)]:
            band(r,h,s,y,c,t)
        sector(m,k,(a+b)*.5)
        k=len(m.rows)
        for r,h,s,y,c,t in [
            (14.55,9.61,14.55,10.83,NAVY,RIB),(14.1,9.71,14.55,9.61,STEEL,TRIM),
            (14.03,9.745,14.1,9.71,AQUA,STRIP),(13.74,9.988,14.03,9.745,BLUE,RIB),
            (11.93,9.988,13.74,9.988,'4d6572',RIB),(11.82,9.82,11.93,9.988,STEEL,TRIM),
            (11.82,9.82,11.82,10.415,NAVY,RIB),(8.33,10.415,11.82,10.415,BLUE,RIB),
            (8.28,10.316,8.33,10.415,AQUA,STRIP),(3.43,10.73,8.28,10.316,NAVY,RIB),
            (0,10.73,3.43,10.73,BLUE,RIB)]:
            band(r,h,s,y,c,t)
        if i%12 not in (0,1,10,11):
            band(12.43,9.968,13.09,9.968,'ffe7ba',LAMP)
            band(11.789,9.884,11.789,10.079,'ffe2a0',LAMP)
            band(8.249,10.322,8.249,10.434,'86ddeb',STRIP)
        for r,y,w,c,t in [(14.49,9.483,.072,RUBBER,RIB),
                           (11.872,10.179,.078,GOLD,TRIM),(8.29,10.23,.094,STEEL,TRIM)]:
            m.rod(point(a,r,y),point(b,r,y),w,c,t,n=6)
        if i%3==0:
            m.rod(point(a,3.4,10.642),point(a,8.31,10.245),.061,STEEL,TRIM,n=6)
            m.rod(point(a,8.31,10.36),point(a,11.77,10.36),.066,STEEL,TRIM,n=6)
        sector(m,k,(a+b)*.5,True)
        k=len(m.rows)
        m.quad(point(a,14.612,.73),point(b,14.612,.73),point(b,14.612,9.66),point(a,14.612,9.66),AQUA,WINDOW)
        sector(m,k,(a+b)*.5)
    # Pressure bulkheads leave an uninterrupted 90 degree forward vista.
    for i in (12,24,36,48,60,72,84):
        a=tau*i/n;k=len(m.rows)
        x,_,z=point(a,14.224,0)
        for u,r,c in [(0,.456,NAVY),(-.411,.117,STEEL),(.411,.117,STEEL)]:
            q=(x+u*cos(a),z+.826*u*sin(a))
            m.rod((q[0],.25,q[1]),(q[0],9.94,q[1]),r,c,RIB,n=12)
        for y in [.45,1.26,8.67,9.61]:
            m.rod((x,y-.16,z),(x,y+.16,z),.563,BLUE,RIB,n=12)
            m.rod((x,y-.073,z),(x,y+.073,z),.576,STEEL,TRIM,n=12)
        for side in (-1,1):
            for h,sg in [(.711,1),(9.625,-1)]:
                for shift,r,c in [(0,.187,BLUE),(.246,.058,STEEL)]:
                    m.rod(point(a,14.117,h+sg*(1.56+shift)),point(a+side*.121,14.217,h+shift*sg),r,c,RIB)
        for j in range(13):
            y=1.687+j*.537
            m.rod(point(a,13.812,y),point(a,13.656,y),.081,STEEL,TRIM,n=6)
            if j%4<2:
                m.rod(point(a,13.621,y+.122),point(a,13.621,y+.398),.046,GOLD,STRIP,n=6)
        sector(m,k,a)
    # Fan plenum and directional louvres.
    plenum=len(m.rows)
    board(m,0,9.652,-11.473,3.876,1.229,.928,BLUE,RIB,.147)
    for x in (-1.113,0,1.113):
        disc(m,x,9.613,-10.942,.52,.132,RUBBER)
        k=len(m.rows)
        for j in range(7):
            a=j*tau/7
            m.rod((x,9.613,-10.841),(x+.391*cos(a),9.613+.391*sin(a),-10.841),.03,STEEL,METAL,.112,6)
        group(m,k,VENT)
        rim(m,x,9.613,-10.783,.493,.048,STEEL)
        disc(m,x,9.613,-10.791,.14,.097,GOLD)
        for j in range(-3,4):
            m.box(x,9.613+j*.117,-10.731,.93,.028,.039,IRON,METAL)
    sector(m,plenum,0,True)
    for s in (-1,1):
        for j in range(9):
            z=-7.55+j*2
            m.box(s*3.57,.012,z,.14,.022,1.856,RUBBER,METAL)
            m.box(s*3.57,.028,z,.043,.016,1.281,AQUA,STRIP)
        for j in range(6):
            x=s*(8.27+j*.121)
            m.box(x,.013,4.417,.073,.021,2.77,RUBBER,METAL)

def seats(m):
    z=2.746
    for x in (-2.748,.042):
        m.lathe(x,0,z,[(0,.368),(.088,.368),(.131,.233),(.592,.165)],STEEL,METAL)
        for j in range(4):
            m.rod((x+.287*cos(j*pi/2),.081,z+.287*sin(j*pi/2)),(x+.287*cos(j*pi/2),.132,z+.287*sin(j*pi/2)),.043,IRON,n=6)
    board(m,-1.353,.542,z,4.44,.248,1.377,NAVY,METAL,.079,.28)
    board(m,-1.353,.594,z,4.464,.055,1.415,STEEL,METAL)
    for x in (-2.248,-.469):
        board(m,x,.829,z+.084,1.751,.377,1.356,'27616b',CLOTH,.141,.27)
        board(m,x,.771,z+.084,1.757,.038,1.373,'74adaa',CLOTH,.013,.27)
        k=len(m.rows)
        board(m,x,1.399,z-.547,1.759,1.129,.421,'255565',CLOTH,.129,.157)
        for j in range(6):
            u=x+(j-2.5)*.266
            board(m,u,1.371,z-.344,.27,.88,.104,'347684',CLOTH,.038)
        board(m,x,1.949,z-.551,1.701,.185,.424,'48858b',CLOTH,.078)
        for t in m.rows[k:]:t[:,:,2]-=(t[:,:,1]-1.)*.174
    for x in (-3.391,.685):
        for dz in (-.488,.415):
            m.rod((x,.511,z+dz),(x,1.177,z+dz*.8),.078,STEEL)
        board(m,x,1.217,z,.248,.134,1.338,'8a5030',WOOD,.044)
        board(m,x,1.139,z,.261,.049,1.284,STEEL,METAL)


def diving(m):
    x,z=-6.683,-3.187
    board(m,x,.127,z,3.746,.246,1.696,NAVY,METAL)
    board(m,x,1.697,z-.553,3.719,3.065,.533,BLUE,METAL,.112)
    for dx in (-1.716,.196,1.716):
        board(m,x+dx,1.714,z,.173,3.174,1.463,STEEL,METAL,.062)
    for j in range(4):
        u=x-1.35+.899*j
        m.box(u,1.618,z-.837,.841,2.464,.038,'2e4351',METAL)
        for i in range(7):
            m.box(u,2.035+.103*i,z-.867,.652,.046,.052,RUBBER,METAL)
        m.box(u,.735,z-.866,.42,.044,.043,GOLD,TRIM)
    board(m,x,3.221,z,3.826,.242,1.703,'59727c',METAL,.085)
    m.box(x,3.092,z+.599,3.331,.051,.114,'ffd390',LAMP)
    board(m,x+.953,1.733,z-.211,1.27,2.598,.149,NAVY,METAL)
    for y in (1.133,1.868,2.566):
        board(m,x+.953,y,z+.222,1.41,.082,1.047,STEEL,METAL)
    # Twin cylinders, hoses, brass regulator and a faceted diving visor.
    for u in (x-1.201,x-.522):
        m.lathe(u,.231,z,[(0,.171),(.081,.296),(1.61,.296),(1.742,.271),(1.831,.18),(1.89,.085)],'db9e48',METAL,18)
        for y in [.371,.703,1.544,2.184]:
            m.rod((u,y,z),(u,y+.117,z),.317 if y<2 else .091,RUBBER)
        m.rod((u,2.043,z),(u,2.304,z),.084,BRASS)
        m.rod((u-.179,2.202,z),(u+.173,2.202,z),.059,STEEL)
    m.cable((x-.509,2.244,z+.075),(x-1.51,1.477,z+.439),1.117,.043,RUBBER)
    m.ball(x+.913,2.249,z+.218,.438,.372,.371,'d18a38',METAL,16)
    disc(m,x+.913,2.235,z+.529,.289,.078,'162c3e',LENS)
    rim(m,x+.913,2.235,z+.579,.283,.043,BRASS)
    for u in (x+.482,x+1.334):disc(m,u,2.186,z+.381,.107,.184,IRON)
    for j in range(6):
        m.box(x+.953,.439+.094*j,z+.674,1.088,.041,.083,IRON,METAL)
    m.rod((x+.401,1.424,z+.42),(x+1.259,1.424,z+.42),.134,GOLD)
    m.rod((x+1.076,1.424,z+.42),(x+1.465,1.424,z+.42),.146,NAVY,METAL,.236)
    label(m,x+.952,2.811,z-.12,1.219,.385,SIGN)
    x=-9.873
    for u in (x-.58,x+.58):
        m.rod((u,.04,z),(u,2.634,z),.208,'8c6045')
        for y in (.117,.739,2.041,2.466):
            m.rod((u,y,z),(u,y+.126,z),.28,STEEL)
    board(m,x,1.423,z,1.567,1.27,.744,BLUE,METAL,.129)
    disc(m,x,1.421,z+.398,.478,.37,IRON)
    k=len(m.rows)
    rim(m,x,1.421,z+.813,.727,.078,BRICK,METAL,32)
    for j in range(6):
        a=j*pi/3
        m.rod((x,1.421,z+.674),(x+.714*cos(a),1.421+.714*sin(a),z+.813),.043,BRICK,n=7)
    group(m,k,PUMP)
    disc(m,x,1.421,z+.741,.142,.312,BRASS,METAL,8)
    disc(m,x,2.476,z+.027,.386,.272,NAVY)
    label(m,x,2.476,z+.168,.669,.669,DIAL)


def console(m):
    x,z=7.788,-1.379
    board(m,x,.108,z,3.885,.217,1.881,IRON,METAL)
    board(m,x,.697,z,3.72,1.177,1.734,'415661',METAL,.119)
    for s in (-1,1):
        u=x+s*1.592
        board(m,u,.707,z+.83,.217,1.141,.182,STEEL,METAL,.035)
        for i in range(8):
            m.box(x+s*.761,.344+.072*i,z+.872,1.142,.034,.041,RUBBER)
        for i in range(3):
            m.box(x+s*(.462+i*.319),1.016,z+.876,.189,.039,.044,AQUA if i else GOLD,STRIP)
    board(m,x,1.346,z+.172,4.178,.23,2.16,NAVY,METAL,.077,.224)
    board(m,x,1.484,z+.257,4.053,.066,1.911,'435760',METAL)
    for u,w,h,kind in ((x-.911,1.836,1.513,SONAR),(x+.955,1.701,1.259,TRACE)):
        board(m,u,1.978,z-.532,.284,1.174,.296,STEEL,METAL)
        board(m,u,2.399,z-.421,w,h,.443,RUBBER,METAL,.098)
        board(m,u,2.399,z-.222,w-.103,h-.117,.117,STEEL,METAL,.037)
        label(m,u,2.399,z-.157,w-.209,h-.233,kind)
        for side in (-1,1):
            disc(m,u+side*(w*.5-.106),2.399-h*.5+.067,z-.156,.037,.028,BRASS,METAL,6)
    for j in range(4):
        for i in range(12):
            m.box(x-1.623+i*.144,1.554,z+.419+j*.135,.121,.084,.093,STEEL if i%5==0 else IRON,METAL)
    for j in range(6):
        u=x+.164+j*.254
        m.rod((u,1.487,z+.236),(u,1.702,z+.236),.095,IRON)
        m.rod((u,1.681,z+.236),(u,1.723,z+.236),.079,STEEL if j<5 else BRICK)
        for i in range(3):
            m.box(u,1.553,z+.557+i*.16,.157,.072,.108,m.pick([GOLD,AQUA,MILK,BRICK]),STRIP)
    for s in (-1,1):
        u=x+s*1.811
        m.rod((u,1.517,z+.436),(u,1.829,z+.652),.045,STEEL)
        m.ball(u,1.865,z+.674,.109,.12,.106,RUBBER,METAL)
    for s in (-1,1):
        m.cable((x+s*1.398,2.304,z-.686),(x+s*.624,1.071,z-.961),.494,.031,RUBBER)
        board(m,x+s*.932,.697,z-.875,1.704,.786,.076,NAVY,METAL)
        for j in range(5):
            m.box(x+s*.932,.563+.096*j,z-.917,1.29,.039,.031,STEEL,METAL)
    # Sample tray with separately capped specimen jars.
    x,z=4.029,-5.449
    for u in (x-1.484,x+1.484):
        for v in (z-.43,z+.43):
            m.rod((u,.048,v),(u,1.291,v),.066,STEEL)
            m.rod((u,0,v),(u,.084,v),.129,RUBBER)
    board(m,x,1.217,z,3.434,.179,1.166,STEEL,METAL)
    board(m,x,1.331,z,3.368,.084,1.114,IRON,METAL)
    for i,col in enumerate(('58b4ca','c88958','bd79a6','64bd9f','d9a353')):
        u=x+(i-2)*.614
        m.lathe(u,1.375,z,[(0,.191),(.061,.228),(.664,.228),(.735,.193),(.762,.148)],col,VIAL,16)
        m.rod((u,2.12,z),(u,2.263,z),.178,STEEL)
        m.rod((u,2.146,z),(u,2.184,z),.182,IRON)
        m.box(u,1.584,z+.224,.264,.138,.019,MILK)
        m.box(u,1.583,z+.238,.178,.042,.012,NAVY)


def research(m):
    x,z=5.372,6.549
    for s in (-1,1):
        u=x+s*1.129
        board(m,u,.061,z,.286,.107,1.428,IRON,METAL)
        m.rod((u,.113,z),(u,1.114,z),.082,STEEL)
    board(m,x,1.172,z,2.991,.187,1.602,'835432',WOOD,.049,.139)
    board(m,x,1.303,z,2.066,.076,1.259,'283e3c',CLOTH)
    # Articulated reading light with an enamel reflector.
    m.lathe(x+1.198,1.26,z-.476,[(0,.189),(.056,.184),(.11,.078)],STEEL,METAL)
    chain(m,[(x+1.198,1.344,z-.476),(x+1.448,1.906,z-.512),(x+.862,2.317,z-.416)],.034,BRASS,METAL)
    for u,h,v in [(1.448,1.906,-.512),(.862,2.317,-.416)]:
        disc(m,x+u,h,z+v,.077,.117,STEEL)
    m.lathe(x+.862,2.083,z-.416,[(0,.311),(.048,.302),(.173,.177),(.223,.083)],'386666',METAL)
    m.rod((x+.862,2.076,z-.416),(x+.862,2.113,z-.416),.297,'ffdd98',LAMP)
    for s in (-1,1):
        board(m,x+s*.493,1.397,z,.962,.114,1.19,IVORY,PAINT)
        m.quad((x+.977*s,1.471,z+.578),(x,1.457,z+.578),(x,1.457,z-.578),(x+.977*s,1.471,z-.578),IVORY,LOG,True)
        m.rows[-1][:,:,6]=m.rows[-1][:,:,6]*(-.5*s)+(.5+.5*s)
    m.rod((x+1.176,1.312,z-.341),(x+1.289,1.312,z+.429),.034,BRASS)
    for j in range(3):
        board(m,x-1.219,1.332+.112*j,z-.039,.367,.1,.875,m.pick([BLUE,BRICK,STEEL]),CLOTH)
    x,z=-6.544,7.035
    for u in (x-.841,x+.841):
        for s in (-1,1):
            disc(m,u,.212,z+s*.411,.211,.136,RUBBER)
            disc(m,u,.212,z+s*.48,.115,.04,STEEL)
        m.rod((u,.339,z),(u,1.852,z),.063,STEEL)
    board(m,x,.436,z,2.215,.153,1.141,BLUE,METAL)
    m.rod((x-.881,1.858,z),(x+.877,1.858,z),.074,IRON)
    for j in range(8):
        rim(m,x,1.146,z-.303+j*.084,.516,.048,'b15923' if j%2 else 'f1a643',METAL,20)
    for s in (-1,1):
        rim(m,x,1.146,z+.437*s,.64,.069,STEEL)
        for j in range(6):
            a=j*tau/6
            m.rod((x,1.146,z+.437*s),(x+.634*cos(a),1.146+.634*sin(a),z+.437*s),.049,BLUE,n=7)
    disc(m,x,1.146,z,.155,1.171,STEEL)
    m.rod((x,1.146,z+.636),(x+.331,1.239,z+.636),.057,BRICK)
    disc(m,x+.331,1.239,z+.768,.082,.357,IRON)
    m.cable((x-.617,.968,z),(x-.963,.586,z+.416),.185,.049,BRICK)

def reef(m):
    # Broken rock ledges continue underneath the glass and into the blue.
    for i in range(48):
        a=i*tau/48
        x,z=sin(a),-cos(a)
        k=len(m.rows)
        h=2.338+1.091*sin(5*a+.51)+1.017*sin(3*a-.787)+.612*sin(11*a-1.127)
        for j in range(5):
            r=m.rand(18.7,23.47)
            w=m.rand(1.48,3.99)
            y=m.rand(-1.427,-.4)+h*(.05 if j else 1.)
            if not j:r=17.81;w=2.41
            m.ball(x*r,y-w,z*r,w,w*1.062,w,m.pick(['394a54','405861','354348','3a4756']),REEF,8)
            for t in m.rows[-1]:
                for v in t:
                    v[1]+=.217*sin(v[0]*3.11+v[2]*2.97)+.27*sin(3.719*v[2])
        y=h-.721
        x,z=x*17.71,z*17.71
        if i%3!=2:
            # Flattened, bifurcating gorgonian fans with finer peripheral branches.
            col=m.pick(['fa7735','e35046','e59a37','e36c97','d393ca'])
            def fan(p,t,length,depth):
                d=length*sin(t)
                q=p+V((d*cos(a),length*cos(t),d*sin(a)))+V((m.rand(-.074,.074),0,m.rand(-.073,.073)))
                m.rod(p,q,.014+.011*depth,col,CORAL,.009+.01*depth,4)
                if depth:
                    for sign in (-1,1):
                        fan(q,t*.788+sign*m.rand(.232,.818),length*m.rand(.655,.933),depth-1)
            fan(V((x,y-.493,z)),0,m.rand(.483,.894),5)
        for j in range(3 if i%3==1 else 7):
            u,v=x+.729*cos(a)+m.rand(-.364,.364),z+.729*sin(a)+m.rand(-.278,.278)
            r=m.rand(.065,.173)
            w=m.rand(.097,.786)
            m.lathe(u,y-.567,v,[(0,r*.476),(w+.378,r),(w+.42,r*.732),(w+.39,r*.49)],'e79e60',CORAL,7)
            m.rod((u,y+w-.221,v),(u,y+w-.153,v),r*.477,'592938',REEF,n=6)
        if i%3!=1:
            # Irregular staghorn clusters rooted into the rock, with pale tips.
            root=V((x-.694*cos(a),y-.79,z-.694*sin(a)))
            c=m.pick(['bf6567','d8a773','9d74aa','ed9a70'])
            for j in range(6):
                s=j*2.413
                q=root+V((.618*cos(s),m.rand(.521,1.074),.521*sin(s)))
                m.rod(root,q,.116,c,CORAL,.069,5)
                for side in (-1,1):
                    u=q+V((.177*side,m.rand(.155,.586),.17*cos(s)))
                    m.rod(q,u,.079,c,CORAL,.041,5)
                    m.rod(u,u+V((0,.091,.012)),.046,'f1c5a9',CORAL,.032,5)
        # Finer encrusting colonies break up the smooth forward rock face.
        gen=Random(i+143)
        # Sample points inside upper, inward-facing rock triangles so the
        # edge of even the smallest table coral remains embedded.
        rock=m.rows[k][:,:,:3]
        centers=rock.mean(axis=1)
        faces=rock[(centers[:,1]>y-1.) & (centers[:,0]*sin(a)-centers[:,2]*cos(a)<17.76)]
        for tri in gen.sample(list(faces),min(len(faces),gen.randrange(3,8))):
            root=V(tri.mean(axis=0))
            tint=gen.choice(['875d76','af6941','bb7151','267878','7e4851'])
            l=gen.uniform(.256,.619)
            phase=gen.uniform(0,tau)
            pts=[root]
            indices=[]
            for j in range(14):
                u=j*tau/14
                r=l*(1+.147*sin(u*5+phase)+.157*cos(u*3-phase))
                pts.append(root+V((r*cos(u),.105+.092*sin(u+phase)+.043*cos(3*u),r*sin(u))))
                for t in ([0,j+1,(j+1)%14+1],[0,(j+1)%14+1,j+1]):indices.append(t)
            m.mesh(pts,indices,tint,CORAL)
        sector(m,k,a)


def swim(m,k,a,r,y,pid,scale,face=1):
    # Transform into world space for Blender, retain axial coordinates for skinning.
    for t in m.rows[k:]:
        p=t[:,:,:3]
        x,z=p[:,:,0].copy()*scale*face,p[:,:,2].copy()*scale*face
        t[:,:,6:8]=p[:,:,[0,2]]
        p[:,:,0]=(r-z)*sin(a)+x*cos(a)
        p[:,:,1]=p[:,:,1]*scale+y
        p[:,:,2]=-(r-z)*cos(a)+x*sin(a)
    group(m,k,pid)


def fish(m,a,r,y,scale,pid,face,rich=False):
    k=len(m.rows)
    col=m.pick(['60b9cf','bbdbe2','8dd1cc','a9c7e2']) if not rich else m.pick(['edad53','f17648','407edd','f7c95a'])
    pts=[];idx=[]
    n=8 if rich else 5
    for j,(x,w) in enumerate([(-.461,.036),(-.19,.139),(.071,.187),(.273,.135),(.414,.019)]):
        for i in range(n):
            t=i*tau/n
            pts.append((x,cos(t)*w*(1.22 if rich else .77),sin(t)*w*.531))
            if j:
                u,v=j*n+i,j*n+(i+1)%n
                idx.extend([[u-n,v-n,v],[u-n,v,u]])
    m.mesh(pts,idx,col,FISH)
    for s in (-1,1):
        m.quad((-.403,.034*s,0),(-.656,.196*s,0),(-.538,0,0),(-.423,-.033*s,0),col,FIN,True)
        if rich:
            m.ball(.269,.042,.074*s,.036,.039,.021,RUBBER,EYE,6)
            m.quad((.153,0,.082*s),(-.084,-.134,.19*s),(-.081,-.064,.112*s),(.101,.024,.091*s),GOLD,FIN,True)
    if rich:m.quad((.148,.161,0),(-.097,.316,0),(-.223,.124,0),(.046,.142,0),col,FIN,True)
    swim(m,k,a,r,y,pid,scale,face)


def manta(m,angle,r,y,pid,size):
    k=len(m.rows)
    # Sweep a double-curved foil from the head to each pointed wingtip.
    for side in (-1,1):
        for sign,col,tag in [(1,'1a3850',RAY),(-1,'a1c9d3',BELLY)]:
            pts=[];idx=[]
            for i in range(18):
                t=i/17
                nose=1.403-1.947*t**1.73
                tail=-1.346+.927*sin(pi*t*.59)-.113*t
                for j in range(10):
                    f=j/9
                    thick=(.137*(1.-t)+.329*(1-t)**7)*sin(pi*f)**.63
                    pts.append((nose*(1-f)+tail*f,sign*thick-.18*t+.159*(.5-f),side*3.397*t))
                    if j and i:
                        u=i*10+j
                        for tri in [[u-11,u-10,u],[u-11,u,u-1]]:
                            idx.append(tri if side*sign>0 else tri[::-1])
            m.mesh(pts,idx,col,tag)
        m.ball(1.066,.113,side*.519,.243,.169,.159,'304a54',RAY)
        m.ball(1.149,.157,side*.631,.059,.061,.051,RUBBER,EYE,8)
        m.rod((1.08,.087,side*.483),(1.744,.002,side*.322),.149,'729298',BELLY,.066,9)
        for j in range(5):
            m.rod((.871-.147*j,-.244,side*.077),(.825-.147*j,-.19,side*.43),.021,NAVY,RAY,n=5)
    m.rod((-1.173,-.041,0),(-3.781,.086,0),.061,NAVY,RAY,.012,7)
    m.quad((-.421,.231,0),(-1.169,.491,0),(-1.211,.073,0),(-.871,.018,0),BLUE,RAY,True)
    swim(m,k,angle,r,y,pid,size,-1)


def medusa(m,a,r,y,size,pid):
    k=len(m.rows)
    col='e39ccc' if pid%2 else '82e8f5'
    m.lathe(0,0,0,[(-.091,.621),(.013,.713),(.169,.682),(.32,.583),(.476,.369),(.551,.117),(.558,0)],col,BELL,24)
    for j in range(4):
        m.ball(.216*cos(j*pi/2),.179,.216*sin(j*pi/2),.16,.109,.16,'fcdfcb',ARMS,8)
    for i in range(15):
        a0=tau*i/15
        length=m.rand(.872,2.049)
        radius=.566 if i%3 else .26
        path=[(radius*cos(a0)+.09*sin(j*.913+i),-.019-length*j/11,radius*sin(a0)+.087*cos(j*.8+i)) for j in range(12)]
        for j in range(11):
            w=(.013 if i%3 else .061)*(1.-.78*j/11)
            u,v=V(path[j]),V(path[j+1])
            e=V((w,0,w*.497))
            m.quad(u-e,u+e,v+e,v-e,col,ARMS)
    swim(m,k,a,r,y,pid,size)
    for t in m.rows[k:]:t[:,:,7]=(t[:,:,1]-y)/size


def outside(m):
    reef(m)
    for i,(angle,r,y,face,count) in enumerate([(-.393,20.77,7.18,1,64),(.625,22.8,4.98,-1,52),
          (1.831,19.82,6.22,1,39),(3.357,21.6,7.,-1,48),(4.968,22.3,5.7,1,43)]):
        for j in range(count):
            f=m.rand(-1,1)
            fish(m,angle+f*.406,r+m.rand(-1.263,1.263),y+.673*sin(f*3.7)+m.rand(-1.,1.)*(1.1-abs(f)*.56),
                 m.rand(.39,.927),70+i,face)
    for i in range(30):
        fish(m,i*tau/30+.14,m.rand(15.43,18.18),m.rand(2.378,4.345),m.rand(.763,1.341),
             76+i%2,1 if i%2==0 else -1,True)
    manta(m,.066,18.71,5.011,80,1.19)
    manta(m,3.42,19.373,4.169,81,.956)
    for i,(a,h,r) in enumerate([(-.475,4.8,.987),(.308,6.63,1.324),(.44,6.151,.758),
                               (1.773,5.71,1.184),(2.781,5.31,1.243),(3.54,6.594,.854),(4.739,5.269,1.19)]):
        medusa(m,a,15.972,h,r,90+i)
    for i in range(407):
        a=m.rand(0,tau);r=m.rand(15.12,24.86)
        x,z=sin(a)*r,-cos(a)*r
        y=m.rand(-.42,10.463);w=m.rand(.009,.043)
        m.quad((x-w,y-w,z),(x+w,y-w,z),(x+w,y+w,z),(x-w,y+w,z),MILK,SPECK)
        m.rows[-1][:,:,11]=100+i%5
        m.rows[-1][:,:,12:15]=(x,y,z)
    for i in range(75):
        a=(-.606,.611,3.487)[i%3]+m.rand(-.041,.041)
        y=m.rand(.49,10.67);w=m.rand(.034,.103)
        m.ball(15.788*sin(a),y,-15.788*cos(a),w,w*.927,w,MILK,BUBBLE,6)
        m.rows[-1][:,:,11]=105+i%4
        m.rows[-1][:,:,12:15]=(x,y,z)


def drone(m):
    k=len(m.rows)
    board(m,0,0,0,1.368,.773,.839,GOLD,METAL,.188,.253)
    for s in (-1,1):
        for y in (-.476,.473):
            m.rod((-.922,y,.54*s),(.922,y,.54*s),.053,STEEL)
        for x in (-.842,.842):
            m.rod((x,-.456,.54*s),(x,.457,.54*s),.05,IRON)
        m.rod((-.841,0,.552*s),(-.354,0,.552*s),.259,NAVY)
        disc(m,.432,s*.239,.432,.097,.14,MILK,STRIP)
    disc(m,-.084,0,.493,.31,.161,IRON)
    disc(m,-.084,0,.599,.221,.082,AQUA,LENS)
    rim(m,-.084,0,.658,.229,.034,STEEL)
    group(m,k,ROV)


def compose(m):
    m.body=m.body[:0]
    gallery(m)
    seats(m)
    diving(m)
    console(m)
    research(m)
    drone(m)
    outside(m)
    # Composite transparent bells, drifting particles and the interior pane last.
    alpha=[BELL,ARMS,SPECK,BUBBLE,WINDOW]
    m.sheets=np.concatenate([t for tag in alpha for t in m.rows if t[0,0,10]==tag])
    m.rows=[t for t in m.rows if t[0,0,10] not in alpha]
