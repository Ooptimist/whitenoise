"""Midsummer kite terrace, metres in Y-up coordinates. The house opens to -Z."""
from .model import *
from .deep import disc, rim, chain, label, group
from .props import board
from .projection import place
from .watermill import beam
from .watermill_grove import hardwood, fir

PAVE, SKYBOX, WALL, GILT, ENAMEL, CLAY, LINEN, RUG, LIGHT, TARP, CURTAIN, SAIL = range(78,90)
KNOT, THREAD, FEATHER, ROOF, PLASTER, WINDOW, RIDGE, PETAL, FOLIAGE, STONE, SHUTTER, GLOW = range(90,102)
HONEY='dfaa54'
IVORY='ffe5af'
MILK='fff4db'
TEAL='206560'
WOOD_DARK='552c1d'
CEDAR='aa5b32'
COPPER='a84828'
IRON='273c43'
V=Vector
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
REEL=(-.714,2.032,-.618)
REST=(1.891,1.19,-1.457)
KITES=[(-15.068,9.524,-15.273), (13.458,9.745,-16.42), (-5.884,10.805,-19.763), REST]
BIRDS=[(6.968,2.173,-7.153),(8.347,2.173,-7.223)]
AWNING=-7.338
BENCH=6.378


def mark(m,start,section):
    for row in m.rows[start:]:row[:,:,8:10]=(section,13)


def curved_leaf(m,p,a,r,w,h,c,kind):
    u=V((cos(a),0,sin(a)))
    v=V((-sin(a),0,cos(a)))
    pts=[p,p+u*r*.47+v*w+Y*h*.422,p+u*r*.49+Y*(h*.5+w*.776),
         p+u*r*.52-v*w+Y*h*.451,p+u*r+Y*h]
    fs=[(0,1,2),(0,2,3),(1,4,2),(2,4,3)]
    m.mesh(pts,fs+[(b,a,c) for a,b,c in fs],c,kind)


def blooms(m,x,y,z,s,dye):
    # Leaf rosettes and trusses of five-petalled flowers, including trailing shoots.
    for i in range(29):
        t=i*2.399
        p=V((x,y,z))+V((cos(t),0,sin(t)))*s*m.rand(.04,.338)
        curved_leaf(m,p,t,s*m.rand(.261,.513),s*m.rand(.096,.197),s*m.rand(-.342,.56),
                    m.pick(['365630','4e7629','32734c','83953c']),FOLIAGE)
    for i in range(9):
        t=i*2.4
        p=V((x,y,z))
        q=p+s*V((cos(t)*.42,m.rand(.331,.757),sin(t)*.42))
        m.rod(p,q,.019*s,'4a712a',FOLIAGE,n=4)
        for j in range(4):
            a=j*2.395
            r=q+s*V((.109*cos(a),.051*j,.109*sin(a)))
            color=m.pick(dye)
            for h in range(5):
                b=a+h*tau/5
                u=V((cos(b),.51+.26*cos(t+b),sin(b)))*s*.109
                v=V((-sin(b),0,cos(b)))*s*.057
                m.quad(r,r+u*.731+v,r+u,r+u*.731-v,color,PETAL,True)
            m.ball(*r,.032*s,.042*s,.032*s,HONEY,PETAL,4)


def pot(m,x,y,z,s,c,tint,tall=False):
    profile=[(0,.317),(.101,.341),(.67,.493),(.684,.548),(.801,.552),(.832,.46),(.721,.442),(.711,0)]
    m.lathe(x,y,z,[(a*s,r*s) for a,r in profile],c,CLAY,22)
    for h,r in [(.157,.367),(.637,.494),(.77,.557)]:
        m.lathe(x,y+h*s,z,[(0,r*s),(.026*s,r*s)],IVORY,CLAY,22)
    m.lathe(x,y+.722*s,z,[(0,.442*s),(.004,0)],'432c19',CLAY,18)
    if tall:
        for i in range(4):
            p=V((x,y+.721*s,z))
            q=p+V((.361*cos(i*3.78),1.241+.136*i,.361*sin(i*3.78)))*s
            m.rod(p,q,.033*s,WOOD_DARK,BARK,.015,n=7)
            for j in range(14):
                a=i+j*2.39
                tip=p.lerp(q,.247+.051*j)
                curved_leaf(m,tip,a,s*m.rand(.33,.659),s*.113,s*m.rand(.047,.587),
                            m.pick(['386322','456e3e','588530','80972e']),FOLIAGE)
            blooms(m,*q,s*.651,tint)
    else:blooms(m,x,y+.732*s,z,s,tint)


CORAL=['bd1747','eb3545','f16167','ff9073']
DAISY=['fff5c8','fffbe6','ffd346','ffbd32']
LILAC=['7a458f','ab6fc3','d382c5','fd94c1']


def flowerbox(m,x,y,z,s):
    board(m,x,y+.176,z,2.2,.34,.584,COPPER,CLAY,.034)
    board(m,x,y+.349,z,2.29,.088,.627,'ca7349',CLAY,.019)
    m.box(x,y+.394,z,2.107,.023,.523,'593023',CLAY)
    for j in (-1,0,1):
        blooms(m,x+j*.68,y+.386,z,m.rand(.618,.784),s if j else DAISY)
    for i in range(3):
        q=V((x-.761+i*.72,y+.377,z+.348))
        for j in range(8):
            p=q+V((.12*sin(.791*j+i),-.118*j,.058*sin(.372*j)))
            curved_leaf(m,p,pi*(j%2),.236,.099,-.126,m.pick(['365a36','639951','518332']),FOLIAGE)


def terrace(m):
    k=len(m.rows)
    m.box(0,-5.141,0,24.633,9.986,15.36,'ddb486',WALL)
    for h,w in [(-.149,.258),(-.457,.126),(-3.356,.281),(-6.181,.201)]:
        m.box(0,h,0,24.824,w,15.514,'ebc7a2',STONE)
    for i in range(16):
        for j in range(10):
            x,z=(i-7.5)*1.528,(j-4.5)*1.528
            m.box(x,-.074,z,1.517,.147,1.517,m.pick(['cf9e78','d8b088','d5a67e','c4916e','d9b18b']),PAVE)
    for s in (-1,1):
        for j in range(7):
            x=s*12.36
            z=(j-3)*2.136
            for y in (-1.947,-4.986):
                m.box(x,y,z,.141,1.781,.944,'325055',WINDOW)
                m.box(x,y-.903,z,.372,.178,1.247,IVORY,STONE)
    mark(m,k,6)
    k=len(m.rows)
    m.box(0,.936,-7.143,24.413,1.872,.72,'cf8d65',WALL)
    for y,h,d,c in [(.183,.366,.864,'deb188'),(1.791,.083,.777,COPPER),(1.911,.178,.851,IVORY)]:
        m.box(0,y,-7.143,24.414,h,d,c,STONE)
    for j in range(16):
        x=(j-7.5)*1.527
        board(m,x,2.078,-7.143,1.521,.181,1.018,'e1b688',STONE,.034)
    for x in (-11.832,-4.144,4.144,11.832):
        board(m,x,1.066,-7.111,.718,2.132,1.028,'dfaf83',STONE)
        board(m,x,2.195,-7.111,.886,.171,1.221,IVORY,STONE)
    for x,tint in [(-9.593,CORAL),(-2.338,LILAC),(3.062,DAISY),(10.318,CORAL)]:
        flowerbox(m,x,2.17,-7.143,tint)
    mark(m,k,0)
    # Side returns have a continuous stone seat and turned cast-iron balusters.
    for side,s in enumerate((-1,1),1):
        k=len(m.rows)
        x=s*11.92
        m.box(x,.358,0,.58,.716,14.293,'c67c54',WALL)
        m.box(x,.798,0,.729,.161,14.392,IVORY,STONE)
        for j in range(29):
            z=(j-14)*.494
            m.lathe(x,.875,z,[(0,.046),(.178,.062),(.214,.036),(.71,.028),(.761,.071),(.82,.044),(1.121,.042)],IRON,ENAMEL,8)
        for y,w,c in [(1.896,.057,IRON),(2.023,.151,CEDAR)]:
            board(m,x,y,0,.207,w,14.461,c,WOOD if y>2 else ENAMEL)
        for z in (-4.893,.321,5.221):
            m.box(x,1.061,z,.648,2.122,.641,'efc395',STONE)
            board(m,x,2.156,z,.803,.156,.871,IVORY,STONE)
        mark(m,k,side)
    k=len(m.rows)
    pot(m,-11.027,0,1.623,1.274,COPPER,CORAL,True)
    pot(m,10.238,0,1.193,1.379,TEAL,DAISY,True)
    pot(m,9.826,0,2.367,.942,COPPER,CORAL)
    pot(m,10.583,0,-4.74,1.032,COPPER,LILAC,True)
    mark(m,k,10)


def casement(m):
    # A deep limestone reveal looking out onto the terrace. The outer
    # shutters and flower boxes remain visible from the opposite side.
    k=len(m.rows)
    m.box(0,.326,7.57,24.693,.652,.755,'e4bd91',WALL)
    for i in range(11):
        board(m,(i-5)*2.245,.714,7.55,2.234,.203,1.348,'e9c594',STONE,.042)
    for sign in (-1,1):
        x=sign*10.327
        m.box(x,5.436,7.621,4.119,10.611,.917,'e3b68c',WALL)
        for dx,w,d,c in [(8.254,.424,1.046,WOOD_DARK),(8.073,.177,1.085,TEAL),(7.951,.049,1.121,HONEY)]:
            m.box(dx*sign,5.347,7.606,w,9.264,d,c,SHUTTER if c==TEAL else WOOD)
        for z in (7.048,8.202):
            board(m,x,4.604,z,3.533,7.984,.217,TEAL,SHUTTER)
            for u in (-1.53,0,1.53):
                m.box(x+u,4.666,z-.149 if z<8 else z+.149,.147,7.734,.146,'215048',SHUTTER)
            for j in range(32):
                h=1.168+.219*j
                m.box(x,h,z-.114 if z<8 else z+.114,3.126,.129,.214,'388577',SHUTTER)
        for a in (1.372,3.463,6.23,8.51):
            m.lathe(sign*8.035,a,8.172,[(0,.077),(.071,.107),(.267,.087),(.341,.106),(.389,.071)],HONEY,GILT,12)
        flowerbox(m,x,1.151,6.596,CORAL)
        board(m,x,1.081,6.659,2.898,.193,1.221,IVORY,STONE)
        pot(m,sign*7.365,.824,7.641,.932,TEAL,LILAC if sign<0 else CORAL)
        pot(m,sign*6.211,.817,7.693,.551,COPPER,DAISY)
    m.box(0,10.521,7.681,24.814,1.613,.897,'e9c493',WALL)
    for h,d,w,c in [(9.694,.372,1.05,TEAL),(9.489,.068,1.166,HONEY),(11.153,.376,1.946,COPPER)]:
        m.box(0,h,7.581,25.01,d,w,c,WOOD if c==TEAL else CLAY)
    # Cotton bobbins and a field journal on the inside ledge.
    for j,c in enumerate([WOOD_DARK,'f5da9b',TEAL]):
        m.box(4.677,.843+j*.051,7.648,1.534-j%2*.042,.049,.961-j%2*.052,c,LINEN,.122)
    m.box(4.41,.917,8.112,.096,.031,.291,'c5352c',LINEN,.1)
    for j,c in enumerate([TEAL,COPPER]):
        u=-5.421+j*.485
        m.lathe(u,.821,7.603,[(0,.201),(.063,.201),(.073,.146),(.464,.146),(.471,.201),(.528,.201)],CEDAR,WOOD)
        for i in range(12):
            m.lathe(u,.894+i*.032,7.603,[(0,.172),(.013,.182),(.032,.176)],c,LINEN)
    chain(m,[(-4.901+.09*i,.832,7.595+.181*sin(i*.63)) for i in range(19)],.009,COPPER,THREAD)
    mark(m,k,3)
    for sign in (-1,1):
        k=len(m.rows)
        def point(i,j):
            u,t=i/16,j/22
            tie=sin(pi*t)**2
            x=sign*(5.976+1.474*tie+u*(2.151-1.41*tie))
            return (x,9.561-8.701*t+.061*sin(u*23.)*t,8.421+.173*sin(u*26.3+t*1.6)+.261*t)
        for i in range(16):
            for j in range(22):
                m.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),MILK,CURTAIN,True)
        group(m,k,64)
        mark(m,k,3)


def cushion(m,x,y,z,w,d,h,c,tilt=0):
    k=len(m.rows)
    # Superellipse sections, piped edge.
    def sp(v):return (1 if v>0 else -1)*abs(v)**.43
    def pt(i,j):
        a=i*tau/24
        r=cos(j*pi/10)**.58
        return (.5*w*sp(cos(a))*r,.5*h*sin(j*pi/10),.5*d*sp(sin(a))*r)
    for i in range(24):
        for j in range(-5,5):
            m.quad(pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j),c,LINEN)
    chain(m,[pt(i,0) for i in range(25)],.016,IVORY,LINEN)
    place(m,k,(x,y,z),X,Y*cos(tilt)+Z*sin(tilt),Z*cos(tilt)-Y*sin(tilt))


def crate(m,x,y,z,w):
    board(m,x,y+.481,z,w-.098,.899,1.155,WOOD_DARK)
    for j in range(4):
        board(m,x,y+.141+.215*j,z,w,.208,1.219,CEDAR,WOOD,.014)
    for s in [-1,1]:
        for t in [-1,1]:
            dx=x+s*(w/2-.122)
            board(m,dx,y+.486,z+t*.601,.192,.972,.133,'d08c50')
            for dy in [.111,.871]:disc(m,dx,y+dy,z+t*.676,.041,.032,HONEY,GILT,8)
        m.box(x+s*w*.5,y+.57,z,.078,.138,.514,IRON,ENAMEL)
    m.box(x,y+.62,z+.626,w*.376,.251,.024,'ebc48e',LINEN)
    for i in range(5):
        m.box(x+i*.085-.17,y+.624,z+.642,.038,.133,.01,WOOD_DARK,WOOD)


def shade(m):
    x=AWNING
    for s in (-1,1):
        u=x+s*3.047
        for z,h in [(-2.614,5.076),(1.413,4.321)]:
            board(m,u,h*.5,z,.173,h,.173,TEAL,SHUTTER)
            m.lathe(u,0,z,[(0,.219),(.118,.219),(.22,.156),(.501,.135),(.56,.177),(.598,.152)],IRON,ENAMEL)
            for v in (.627,h-.205,h+.054):
                m.lathe(u,v,z,[(0,.143),(.066,.143)],HONEY,GILT)
            m.ball(u,h+.176,z,.124,.143,.124,HONEY,GILT)
            beam(m,(u,h-.953,z),(u-s*.732,h-.135,z),.102,.096,TEAL,SHUTTER)
        beam(m,(u,4.93,-2.614),(u,4.175,1.413),.125,.116,TEAL,SHUTTER)
    for z,h in [(-2.614,4.946),(1.413,4.176)]:
        board(m,x,h,z,6.456,.159,.182,TEAL,SHUTTER)
    for i in range(13):
        t=i/12
        u=x+(t-.5)*6.086
        v=4.121-2.517*t*(1-t)
        if i: m.rod(last,(u,v,1.396),.014,IRON,ENAMEL,n=5)
        last=(u,v,1.396)
        if i%2:
            m.lathe(u,v-.152,1.396,[(0,.069),(.105,.067),(.161,.023)],HONEY,GILT)
            m.ball(u,v-.222,1.396,.091,.123,.091,'fff2ae',LIGHT)
    k=len(m.rows)
    for i in range(13):
        c=MILK if i%2 else 'd43432'
        def pt(j,l):
            t=min(l,12)/12
            u=(i+j/6)/13
            sag=sin(t*pi)*(.213+.041*sin(u*13*pi))
            v=5.12-.906*t-sag-.124*sin(pi*u)
            z=-2.972+t*4.932
            if l>12:
                f=(l-12)/3
                v-=(.409+.134*sin(pi*j/6))*f
                z+=.091*f+.036*sin(13*tau*u)*f
            return (x+(u-.5)*6.736,v,z)
        for j in range(6):
            for l in range(15):
                m.quad(pt(j,l),pt(j,l+1),pt(j+1,l+1),pt(j+1,l),c,TARP,True)
    group(m,k,63)
    m.box(x,.023,-.591,5.876,.042,3.751,'af4334',RUG)
    for s in [-1,1]:
        for i in range(71):
            z=-2.41+.052*i
            m.rod((x+s*2.934,.028,z),(x+s*m.rand(3.02,3.151),.013,z),.014,IVORY,LINEN,n=4)
    for j,(u,z,c) in enumerate([(-1.919,-1.338,TEAL),(-.58,-1.245,'efaa39'),(-1.247,.043,'a42d36')]):
        cushion(m,x+u,.287,z,1.493,1.317,.462,c)
    crate(m,-5.296,.056,-1.62,1.914)
    crate(m,-5.143,1.028,-1.621,1.406)
    pot(m,-5.236,2.001,-1.67,.536,TEAL,DAISY)


def seat(m):
    x=BENCH
    for s in [-1,1]:
        u=x+s*2.226
        for t in [-1,1]:
            z=.652+t*.621
            m.lathe(u,0,z,[(0,.161),(.085,.163),(.134,.094),(.751,.066),(.82,.108),(.926,.079)],IRON,ENAMEL)
            m.ball(u,.618,z,.112,.123,.112,HONEY,GILT)
        beam(m,(u,.732,1.383),(u,.732,-.189),.164,.126,IRON,ENAMEL)
        beam(m,(u,.646,.061),(u,2.216,-.25),.118,.141,IRON,ENAMEL)
        chain(m,[(u,1.461+.336*sin(j*pi/12),.968+.334*cos(j*pi/12)) for j in range(-6,18)],.061,IRON,ENAMEL)
        m.rod((u,1.174,.969),(u,.764,.969),.069,IRON,ENAMEL)
        board(m,u,1.79,.576,.213,.126,1.571,CEDAR)
    for i in range(6):
        board(m,x,.879,.016+i*.254,4.932,.149,.231,'af6332')
    for i in range(5):
        board(m,x,1.076+i*.276,.129-i*.056,4.914,.245,.106,'be713d')
        for s in (-1,1):disc(m,x+s*2.225,1.076+i*.276,.187-i*.056,.036,.021,HONEY,GILT,8)
    cushion(m,x,1.066,.744,4.207,1.265,.218,'f1db9b')
    for s,c in [(-1,'166863'),(1,'d0482d')]:
        cushion(m,x+s*1.537,1.681,.36,1.087,1.093,.382,c,1.317)
    crate(m,8.604,0,-2.071,1.77)
    pot(m,8.566,.975,-2.041,.831,COPPER,LILAC)


def workbench(m):
    x,z=-1.032,-.65
    for s in (-1,1):
        u=x+s*1.331
        for t in (-1,1):
            m.lathe(u,0,z+t*.686,[(0,.126),(.117,.154),(.178,.091),(.948,.114),(1.076,.169),(1.351,.138)],CEDAR,WOOD)
        m.box(u,.352,z,.163,.154,1.481,WOOD_DARK,WOOD)
    board(m,x,.371,z,2.769,.115,.174,CEDAR)
    board(m,x,1.217,z,2.952,.337,1.556,WOOD_DARK)
    for i in range(4):
        board(m,x,1.391,z+(i-1.5)*.473,3.409,.164,.469,'bf7238')
    for s in (-1,1):
        board(m,x+s*.742,1.218,z+.801,1.391,.239,.112,CEDAR)
        disc(m,x+s*.742,1.219,z+.883,.066,.111,HONEY,GILT)
    # Winder on two bearing blocks, with a fixed fairlead.
    x,y,z=REEL
    for t in (-1,1):
        for s in (-1,1):
            m.rod((x+s*.361,1.482,z+t*.324),(x,y,z+t*.324),.052,TEAL,ENAMEL)
    m.rod((x+.504,1.473,z-.35),(x+.504,2.473,z-.35),.032,HONEY,GILT)
    rim(m,x+.504,2.526,z-.35,.071,.021,HONEY,GILT,12)
    k=len(m.rows)
    for i in range(15):
        disc(m,x,y,z-.184+i*.026,.296+.009*sin(i*7),.025,'e1b981',LINEN,24)
    for s in [-1,1]:
        a=z+s*.226
        disc(m,x,y,a,.438,.081,'8d381d',WOOD,32)
        rim(m,x,y,a,.428,.037,HONEY,GILT,32)
        for j in range(8):
            v=j*tau/8
            m.rod((x,y,a+s*.051),(x+.416*cos(v),y+.416*sin(v),a+s*.051),.033,'e39443',WOOD)
    disc(m,x,y,z,.097,.842,HONEY,GILT)
    m.rod((x,y,z+.403),(x+.261,y+.19,z+.403),.041,IRON,ENAMEL)
    disc(m,x+.261,y+.19,z+.501,.064,.218,TEAL,SHUTTER)
    group(m,k,60)
    for i in range(4):
        m.box(-2.036,1.483+i*.014,-.241,1.014,.013,.729,MILK,LINEN,.065*i)
    for j in range(3):
        m.rod((-2.427,1.546,-.516+j*.126),(-1.704,1.549,-.371+j*.126),.026,[TEAL,COPPER,HONEY][j],WOOD)
    m.lathe(-2.245,1.478,-1.199,[(0,.141),(.064,.165),(.359,.206),(.408,.193),(.406,.161),(.321,.161)],TEAL,CLAY)
    rim(m,-2.042,1.688,-1.198,.117,.03,TEAL,CLAY)
    m.lathe(.216,1.471,-.201,[(0,.167),(.08,.181),(.114,.152),(.381,.118),(.45,.172),(.524,.049)],HONEY,GILT)
    m.ball(.216,1.721,-.201,.157,.161,.157,'ffca63',LIGHT)
    rim(m,.216,2.081,-.201,.103,.021,IRON,ENAMEL)


def pigeons(m):
    for i,(x,y,z) in enumerate(BIRDS):
        k=len(m.rows)
        s=1 if i==0 else -1
        for t in [-1,1]:
            a=(x+t*.091,y,z+.042)
            m.rod(a,(x+t*.074,y+.229,z),.022,'c15b36',FEATHER,n=6)
            for j in [-1,0,1]:
                m.rod(a,(a[0]+j*.062,y,z+.174),.014,'c76441',FEATHER,n=5)
        m.ball(x,y+.357,z,.375,.248,.229,'8a9ba6',FEATHER,16)
        for j in range(5):
            m.rod((x-s*.195,y+.401,z),(x-s*.621,y+.297+j*.013,z+.062*j-.15),.074,'364055',FEATHER,.036)
        for t in (-1,1):
            m.ball(x-s*.099,y+.381,z+.154*t,.311,.165,.099,'b2baca',FEATHER)
            for j in [0,1]:
                m.rod((x-s*(.25-.105*j),y+.488,z+.209*t),(x-s*(.134-.105*j),y+.243,z+.216*t),.031,IRON,FEATHER)
        u=x+s*.244
        m.ball(u,y+.583,z,.173,.226,.179,'285555',FEATHER)
        m.ball(u+s*.046,y+.746,z,.159,.163,.161,'50596d',FEATHER,14)
        for t in [-1,1]:
            m.ball(u+s*.086,y+.763,z+t*.154,.043,.042,.016,'efa23e',FEATHER)
            m.ball(u+s*.086,y+.763,z+t*.167,.024,.024,.017,'16191c',FEATHER)
        m.rod((u+s*.169,y+.727,z),(u+s*.344,y+.684,z),.052,'dca665',FEATHER,.008)
        group(m,k,61+i)


def kites(m):
    for index,center in enumerate(KITES):
        k=len(m.rows)
        c,b=[('008f9f','eb4626'),('ffae0e','a43223'),('8a3196','ff9054'),('eb3923','007a86')][index]
        r=1.45 if index!=3 else 1.105
        edge=[(0,1),(.824,.237),(0,-1),(-.824,.237)]
        if index==1:edge=[(0,.69),(.934,1.04),(.677,-.562),(.343,-1),(0,-.523),(-.343,-1),(-.677,-.562),(-.934,1.04)]
        def pt(a,f):
            u,v=a
            return V((u*f*r,v*f*r,-.178*(u*f)**2+.063*f))
        for i,a in enumerate(edge):
            e=edge[(i+1)%len(edge)]
            for l,h,t in [(0,.328,b),(.328,.41,MILK),(.41,.762,c),(.762,.822,IVORY),(.822,.958,c),(.958,1,b)]:
                m.quad(pt(a,l),pt(a,h),pt(e,h),pt(e,l),t,SAIL,True)
            m.rod(pt(a,1)+Z*.018,Z*.018,.014,'8c501d',KNOT,n=5)
            m.rod(pt(a,1),pt(e,1),.019,HONEY,KNOT,n=5)
        for side in [-1,1]:
            disc(m,r*side*.353,.234*r,.04,.139,.018,MILK,SAIL)
            disc(m,r*side*.353,.234*r,.059,.075,.022,'142f41',SAIL)
        for s in ([-1,1] if index==1 else [0]):
            def tail(j,w):
                return V((s*.343*r+sin(j*.346)*.291+s*j*.016+w,-r-j*.186,.049*j))
            for j in range(21 if index!=3 else 9):
                m.quad(tail(j,-.039),tail(j,.039),tail(j+1,.039),tail(j+1,-.039),b if j%6<3 else IVORY,KNOT,True)
                if j%5==2:
                    p=tail(j,0)
                    for t in (-1,1):
                        q=p+X*t*.231
                        m.mesh([p,q+Y*.114,q-Y*.117],[[0,1,2],[0,2,1]],c,KNOT)
        if index==3:
            for row in m.rows[k:]:
                row[:,:,1]=np.maximum(row[:,:,1],-1.14)
        place(m,k,center,X,Y,Z)
        group(m,k,50+index)
        # Normalized length drives a parabolic slack curve in the vertex shader.
        k=len(m.rows)
        a=V([(-7.363,1.2,-13.719),(4.7,2,-18.446),(-1,1.3,-16.622),(-.21,2.526,-.968)][index])
        for j in range(28):
            p=a.lerp(V(center),j/28)
            q=a.lerp(V(center),(j+1)/28)
            m.rod(p,q,.017,'f7dda3',THREAD,n=5)
            row=m.rows[-1]
            row[:,:,6]=np.linalg.norm(row[:,:,:3]-tuple(a),axis=2)/(V(center)-a).length
        group(m,k,54+index)


def district(m,start,x,z):
    from math import atan2
    azimuth=round(atan2(x,z+1.6)*256/tau)%256
    for t in m.rows[start:]:
        t[:,:,8:10]=(azimuth,12)
        if t[0,0,10]==86:t[:,:,10]=BARK


def cottage(m,w,h,d,near):
    color=m.pick(['e9bb76','fee5ac','d99172','cf7751','edc99a','f5deb9','edb793','e5b29b'])
    tile=m.pick(['ac4727','ce6135','b45c43','b46949','8f453b'])
    blind=m.pick(['2c6557','44686a','86351d','206459','785338'])
    m.box(0,h*.5-4.476,0,w,h+8.952,d,color,PLASTER)
    g=m.rand(.157,.381)*w
    for s in (-1,1):
        b=(0,h+g,-d/2-.213)
        v=(s*(w*.5+.199),h-.023,b[2])
        m.quad(b,v,(v[0],v[1],-v[2]),(0,b[1],-b[2]),tile,ROOF,True)
        m.box(s*w*.5,h-.164,0,.237,.201,d+.216,'a36a4b',PLASTER)
        m.mesh([(-w*.5,h,s*d/2),(w*.5,h,s*d/2),(0,h+g,s*d/2)],[[0,1,2],[0,2,1]],color,PLASTER)
        beam(m,(0,h+g,d/2+.142),(s*(w*.5+.199),h,d/2+.142),.158,.142,tile,ROOF)
    m.rod((0,h+g,-d/2-.221),(0,h+g,d/2+.221),.105,tile,ROOF,n=7)
    u=m.rand(-.411,.411)*w
    m.box(u,h+g*.742,-.479,.462,1.574,.47,color,PLASTER)
    m.box(u,h+g*.742+.815,-.479,.615,.133,.644,tile,ROOF)
    # A vent recessed into the gable and contrasting plaster surround.
    if g>.84:
        disc(m,0,h+.361,d/2+.026,.254,.082,IVORY,STONE,12)
        disc(m,0,h+.361,d/2+.081,.181,.054,blind,SHUTTER,12)
    for i in range(2 if near else 1):
        y=h-1.171-i*2.364
        for j in (-1,1):
            x=w*.224*j
            m.box(x,y,d/2,.648,1.231,.084,'364e55',WINDOW)
            if near:
                m.box(x,y-.644,d/2+.087,.972,.097,.252,IVORY,STONE)
                m.box(x,y,d/2+.067,.046,1.196,.072,IVORY,STONE)
                for s in (-1,1):m.box(x+s*.495,y,d/2+.043,.297,1.248,.106,blind,SHUTTER)
        if near and m.rand(0,1)<.51:
            m.box(0,y-.642,d/2+.371,w*.813,.168,.797,IVORY,STONE)
            for j in range(13):
                m.box(w*(j-6)*.066,y-.237,d/2+.741,.043,.774,.041,IRON,ENAMEL)
            m.box(0,y+.116,d/2+.741,w*.81,.073,.061,IRON,ENAMEL)


def belfry(m,x,z):
    k=len(m.rows)
    for y,h,w,c in [(-1.68,12.561,2.662,'f4be77'),(4.65,.312,2.968,IVORY),(4.96,.236,2.748,COPPER),
                    (6.893,.239,2.942,IVORY),(7.081,.137,3.041,COPPER)]:
        m.box(x,y,z,w,h,w,c,PLASTER)
    for s in [-1,1]:
        for t in [-1,1]:
            m.box(x+s*1.052,5.916,z+t*1.052,.443,1.908,.443,'ffdfab',PLASTER)
        for j in range(13):
            a=j*pi/12
            m.rod((x+.949*cos(a),5.851+.903*sin(a),z+s*1.088),
                  (x+.949*cos(a+pi/12),5.851+.903*sin(a+pi/12),z+s*1.088),.173,IVORY,PLASTER,n=6)
    m.lathe(x,5.383,z,[(0,.517),(.112,.419),(.642,.279),(.765,.072),(1.53,.062)],HONEY,GILT)
    m.lathe(x,7.152,z,[(0,1.348),(.411,1.258),(.966,.944),(1.296,.568),(1.57,.158),(2.19,.051)],'388680',SHUTTER,24)
    m.ball(x,9.317,z,.174,.214,.174,HONEY,GILT)
    district(m,k,x,z)


def town(m):
    k=len(m.rows)
    m.box(0,-9.311,0,63.8,.84,63.8,'afa06c',PLASTER)
    for i,c in enumerate(['9eabb2','729794','63816e']):
        r=30.96-2.24*i
        def ridge(j,t):
            a=tau*j/216
            h=5.64-i*1.171+sin(6*a+i*1.7)*1.291+.579*sin(17*a+i)+.317*sin(51*a+i)
            return ((r+1-t)*sin(a),-10+t*(10+h),(r+1-t)*cos(a))
        for j in range(216):
            m.quad(ridge(j,0),ridge(j+1,0),ridge(j+1,1),ridge(j,1),c,RIDGE,True)
    mark(m,k,11)
    for side,(a,b) in enumerate([(X,Z),(-Z,X),(-X,-Z),(Z,-X)]):
        for row in range(3):
            radius=(12.31 if side%2==0 else 16.493)+row*5.486
            width=radius+(3.59 if side%2==0 else -7.5)
            j=-width
            while j<width-2:
                w=m.rand(3.713,5.463)
                pos=a*(j+w*.5)-b*(radius+m.rand(-.628,.628))
                j+=w+m.rand(.143,.874)
                if side==0 and row==2 and abs(pos.x-7.6)<2.91:continue
                k=len(m.rows)
                if m.rand(0,1)<.185:
                    if m.rand(0,1)<.52:hardwood(m,pos.x,-8.912,pos.z,m.rand(11.2,14.041))
                    else:fir(m,pos.x,-8.912,pos.z,m.rand(12.628,15.22),False)
                    for t in m.rows[k:]:
                        spread=(.396,.686,.467)[row]
                        t[:,:,0]=pos.x+(t[:,:,0]-pos.x)*spread
                        t[:,:,2]=pos.z+(t[:,:,2]-pos.z)*spread
                        if t[0,0,10]==96:t[:,:,10]=FOLIAGE
                else:
                    cottage(m,w,m.rand(-.43,2.063)+row*1.141,3.914,row==0)
                    place(m,k,pos,a,Y,b)
                district(m,k,pos.x,pos.z)
    belfry(m,7.62,-23.09)


def compose(m):
    m.body=m.body[:0]
    terrace(m)
    casement(m)
    for i,fn in [(4,shade),(7,seat),(8,workbench),(9,pigeons),(9,kites)]:
        k=len(m.rows)
        fn(m)
        mark(m,k,i)
    town(m)
    label(m,0,0,-31,2,2,SKYBOX)
    k=len(m.rows)
    for i in range(1,13,2):
        t=i/12
        label(m,AWNING+(t-.5)*6.086,3.899-2.517*t*(1-t),1.416,1.229,1.229,GLOW)
    label(m,.216,1.721,-.182,1.75,1.75,GLOW)
    m.sheets=np.concatenate(m.rows[k:])
    del m.rows[k:]


def editable(scene,mesh,faces):
    from .preview import split_objects
    tag,part=faces[:,10],faces[:,11]
    groups=faces[:,8].astype(int)
    groups[faces[:,9]==12]+=100
    groups[part!=0]=part[part!=0]
    groups[np.isin(tag,[SKYBOX,GLOW])]=5
    names={0:'Parapet',1:'West rail',2:'East rail',3:'Shutters and sill',4:'Pergola',5:'Runtime lights',
           6:'Terracotta terrace',7:'Bench',8:'Kite workshop',10:'Planters',11:'Hills',
           60:'Reel',61:'Dove A',62:'Dove B',63:'Sailcloth',64:'Curtains'}
    for i in range(4):
        names[50+i]='Kite '+str(i+1)
        names[54+i]='Line '+str(i+1)
    for i in range(256):names[100+i]=f'Old town {i:03}'
    origins={i:(x,-z,y) for i,(x,y,z) in enumerate(KITES,50)}
    origins[60]=(REEL[0],-REEL[2],REEL[1])
    split_objects(scene,mesh,tag,groups,names,origins,'Rooftop')
    scene.frame_end=193
    for frame in range(1,194,8):
        for i in range(3):
            kite=scene.objects[names[50+i]]
            kite.rotation_euler.y=.31*sin(tau*(frame-1)/96+i*2.03)
            kite.keyframe_insert('rotation_euler',index=1,frame=frame)
    scene.frame_set(1)


def preview_materials(scene,models):
    import bpy
    from .preview import pack_scans
    pack_scans(models,'Rooftop',{WOOD:0,PAVE:2,WALL:6,PLASTER:6,LEAF:14,PINE:15,BARK:10})
    for t,v,r in [(GILT,.838,.22),(ENAMEL,.482,.315),(CLAY,.11,.253)]:
        shader=bpy.data.materials[f'Rooftop finish {t}'].node_tree.nodes.get('Principled BSDF').inputs
        shader['Metallic'].default_value=v
        shader['Roughness'].default_value=r
    scene.world=bpy.data.worlds.new('Midsummer')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.471,.764,1,1)
    sun=next(o for o in scene.objects if o.type=='LIGHT')
    sun.rotation_euler=(.618,-.721,0)
    sun.data.energy=8.2
    sun.data.angle=.052
    scene.camera.location=(-.124,-19.87,7.14)
    scene.camera.rotation_euler=(V((0,1.6,3.74))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=27.08
    scene.render.resolution_x=1280
    scene.render.resolution_y=720
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.cycles.use_denoising=True
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='VERTEX'

