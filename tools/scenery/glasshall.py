"""The stained glass reading gallery. Y is up and the window wall faces +Z."""
from .model import *
from .props import board
from .deep import chain, disc, group, label, rim
from .projection import place
from .watermill import beam
from .watermill_grove import hardwood, fir, herb
from .glasshall_tracery import BAYS, SILL, BACK, glass_design, bake

SLAB, SKYBOX, ASHLAR, GILT, LEAD, PANE, MARBLE, VELVET, PIPE, PAGE, FIRE, WING = range(78,90)
RIDGE, PLASTER, WINDOW, TILE, GARDEN, DUST, HALO, FLAME, KEY, JEWEL, SHAFT, SPINE = range(90,102)
MILK, SAND, LIME, HONEY, INK='f6e4c3','bb9470','d9bf9d','e3b25b','243040'
OAK, NUT, DARK, WINE='a46134','63301e','351f1b','86233b'
V=Vector
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
WALL=-8.4
PRISM=(-9.27,4.219,-7.607)
BOOK=(6.46,2.298,2.349)
LIGHTS=[(-4.115,4.154,-7.057),(4.115,4.154,-7.057)]
WICKS=[(9.488+dx,2.392-dy,.488+dz) for dx,dy,dz in [(0,0,0),(-.637,.206,0),(.637,.206,0),(-.332,.553,.362),(.332,.553,.362)]]


def mark(m,k,side):
    for row in m.rows[k:]:row[:,:,8:10]=(side,13)


def mould(m,x,y,z,r,a,d,c,tag):
    # Elliptical arch voussoirs with a stepped reveal.
    for i in range(32):
        def p(j,b):
            return (x+b*cos(j*pi/32),y+1.22*b*sin(j*pi/32),z)
        u,v,w,h=p(i,r),p(i,r+a),p(i+1,r+a),p(i+1,r)
        m.quad(u,v,w,h,c,tag)
        for l,t in ((u,h),(w,v)):
            m.quad(l,t,V(t)-Z*d,V(l)-Z*d,c,tag,True)


def lancet(m,x,r,y,stained):
    low=SILL if stained else .938
    for i in range(32):
        def pt(j):return V((x+r*cos(j*pi/32),y+1.22*r*sin(j*pi/32),0))
        u,v=pt(i),pt(i+1)
        m.quad(u,(u.x,11,0),(v.x,11,0),v,LIME,ASHLAR,True)
        m.quad(u,v,v-Z*.36,u-Z*.36,SAND,ASHLAR,True)
    m.box(x,low*.5,-.194,2*r,low,.39,LIME,ASHLAR)
    for delta,w,z,c,tag in [(-.027,.096,.059,INK,LEAD),(.052,.159,.182,SAND,ASHLAR),
                             (.177,.073,.236,HONEY,GILT),(.237,.162,.244,MILK,MARBLE),
                             (.383,.093,.135,SAND,ASHLAR),(.456,.102,.189,MILK,MARBLE)]:
        mould(m,x,y,z,r+delta,w,z+.03,c,tag)
        for s in (-1,1):
            m.box(x+s*(r+delta+w*.5),(low+y)*.5,z*.5,w,y-low,z,c,tag)
    for w,h,d,c,off in [(1.41,.147,.738,MILK,-.061),(1.08,.087,.617,HONEY,-.167),(.964,.223,.452,SAND,-.31)]:
        board(m,x,low+off,.149,2*r+w,h,d,c,GILT if c==HONEY else MARBLE)
    if not stained:
        for dx in (-.5,0,.5):
            m.box(x+r*dx,(low+y)*.5,0,.066,y-low,.109,INK,LEAD)
        for j in range(3):
            m.box(x,low+(j+1)*(y-low)/3,0,r*2,.084,.088,INK,LEAD)
        for i in range(1,8):
            a=i*pi/8
            beam(m,(x,y,0),(x+r*cos(a),y+1.22*r*sin(a),0),.061,.081,INK,LEAD)
        return
    # Form high-relief lead cames along the primary outlines. The flat
    # secondary leading is part of the same transmission map as the projection.
    for pts,c,w,raised in glass_design(x,r,y):
        # Overlaid enamel petals and the whole casement have painted lines.
        # Do not extend a metal ridge through one of their centres.
        if not raised or not c or len(pts)<24:continue
        line=[(a,b,-.121) for a,b in pts]
        if c:line.append(line[0])
        chain(m,line,w*.49,'2a2831',LEAD,5)
    for s in (-1,1):
        m.box(x+s*(r-.18),.5*(low+y),-.068,.058,y-low,.119,INK,LEAD)


def column(m,x,z):
    for h,w,t,c in [(.153,1.424,.299,SAND),(.36,1.277,.141,MILK),(7.746,1.263,.223,SAND),(7.927,1.477,.139,MILK)]:
        board(m,x,h,z,w,t,w*.79,c,MARBLE,.039)
    m.lathe(x,.421,z,[(0,.54),(.125,.59),(.23,.441),(.356,.438),(.426,.357),
             (6.48,.357),(6.61,.492),(6.83,.486),(7.246,.668)],LIME,MARBLE,18)
    for i in range(8):
        a=i*pi/4
        dx,dz=x+.351*cos(a),z+.351*sin(a)
        m.lathe(dx,.69,dz,[(0,.158),(.18,.116),(6.29,.116),(6.46,.175),(6.58,.158)],MILK,MARBLE,9)
        m.ball(dx+.088*cos(a),7.376,dz+.088*sin(a),.125,.295,.152,SAND,ASHLAR,8)
    for h in (.603,.897,6.918,7.157,7.627):
        m.lathe(x,h,z,[(0,.509),(.043,.547),(.091,.501)],HONEY,GILT,24)


def stacks(m,cx):
    for s in (-1,1):
        board(m,cx+1.579*s,3.181,.435,.214,6.36,.885,NUT)
        m.box(cx+s*1.58,3.173,.889,.104,6.21,.063,OAK,WOOD)
    m.box(cx,3.179,.105,3.196,6.306,.205,DARK,WOOD)
    for j in range(7):
        y=.281+j*.977
        board(m,cx,y,.54,3.366,.148,1.081,NUT)
        m.box(cx,y,1.091,3.158,.026,.017,HONEY,GILT)
        if j==6:break
        for i in range(14):
            x=cx+(i-6.5)*.205
            h=m.rand(.563,.831)
            z=m.rand(.678,.726)
            m.box(x,y+.075+h/2,z,.195,h,.57,m.pick(['712b2b','93532c','29605b','533135','29404f','914735']),SPINE)
            for dy in (.173,.221,h-.04):
                m.box(x,y+dy,z+.296,.164,.019,.018,HONEY,GILT)
    board(m,cx,6.321,.455,3.556,.131,1.323,OAK)


def walls(m):
    for side in range(4):
        k=len(m.rows)
        width=12.8 if side%2==0 else 9.6
        bays=BAYS if not side else [(-7.564,2.02,5.94),(7.564,2.02,5.94)] if side==2 else [(-2.384,1.78,5.93),(2.384,1.78,5.93)]
        a=-width
        for x,r,y in bays:
            m.box((a+x-r)/2,5.5,-.198,x-r-a,11,.396,LIME,ASHLAR)
            lancet(m,x,r,y,not side)
            a=x+r
        m.box((a+width)/2,5.5,-.198,width-a,11,.396,LIME,ASHLAR)
        for x in ([-11.533,-4.115,4.115,11.533] if not side else
                  [-11.394,-4.902,4.902,11.394] if side==2 else [-8.924,-4.91,0,4.91,8.924]):
            column(m,x,.314)
        for t,h,c in [(.189,.276,SAND),(.383,.081,MILK),(10.311,.365,SAND),(10.596,.206,MILK)]:
            m.box(0,t,.158,2*width,h,.342,c,MARBLE)
        if side==2:
            for s in (-1,1):
                stacks(m,s*3.001)
                x=s*.637
                board(m,x,3.256,.312,1.257,6.521,.389,NUT)
                for y in (1.74,4.768):
                    m.frame(x,y,.576,.912,2.63,OAK,.142,WOOD)
                    m.frame(x,y,.59,.733,2.384,HONEY,.049,GILT)
                disc(m,s*.356,3.206,.679,.151,.232,HONEY,GILT)
            board(m,0,6.636,.376,2.745,.212,.846,DARK)
        elif side:
            stacks(m,-6.962)
            stacks(m,6.962)
        if side%2:
            m.box(0,11.539,-.198,19.2,1.094,.396,LIME,ASHLAR)
        else:
            # Close the three vault lunettes, including the sill above the rose.
            m.box(0,11.539,-.198,25.6,1.094,.396,LIME,ASHLAR)
        mark(m,k,side)
        origin=[(0,0,WALL),(-12.8,0,1.2),(0,0,10.8),(12.8,0,1.2)][side]
        place(m,k,origin,[X,-Z,-X,Z][side],Y,[Z,X,-Z,-X][side])


def hall(m):
    k=len(m.rows)
    m.box(0,-.548,1.2,26.22,.875,19.981,'60554d',ASHLAR)
    for i in range(16):
        for j in range(12):
            x,z=(i-7.5)*1.6,(j-5.5)*1.6+1.2
            c=m.pick(['bcac95','c8bda5','c6b6a5','cebea5']) if (i+j)%2 else '9b948c'
            m.box(x,-.069,z,1.594,.137,1.594,c,SLAB)
    for s in (-1,1):
        for a,w,c in [(2.174,.214,INK),(2.349,.047,HONEY),(2.073,.038,HONEY)]:
            m.box(s*a,.002,1.19,w,.004,19.16,c,GILT if c==HONEY else LEAD)
        for j in range(16):
            m.box(2.174*s,.007,-7.818+j*1.193,.158,.006,.158,HONEY,GILT,pi/4)
    mark(m,k,6)
    k=len(m.rows)
    for i in range(3):
        cx=(i-1)*8.533
        for j in range(24):
            def pt(k):
                a=pi*k/24
                return cx+4.269*cos(a),8.12+3.822*sin(a)
            a,b=pt(j),pt(j+1)
            m.quad((*a,-8.415),(*b,-8.415),(*b,10.82),(*a,10.82),'555169',ASHLAR,True)
        for z in (-7.918,-3.416,1.2,5.816,10.318):
            points=[(*pt(j),z) for j in range(25)]
            chain(m,points,.167,LIME,MARBLE,8)
            chain(m,[(x,y-.156,z) for x,y,z in points],.041,HONEY,GILT,5)
    for x in (-12.531,-4.212,4.212,12.531):
        m.box(x,8.214,1.2,.58,.426,19.012,SAND,MARBLE)
        m.box(x,8.015,1.2,.36,.066,19.012,HONEY,GILT)
        for z in (-8.071,10.47):
            board(m,x,8.117,z,.769,.376,1.139,LIME,MARBLE)
            for s in (-1,1):
                disc(m,x,8.117,z+s*.572,.161,.047,NUT,GILT,16)
                disc(m,x,8.117,z+s*.606,.122,.032,HONEY,GILT,8)
            board(m,x,7.919,z,.703,.075,.964,HONEY,GILT)
            m.lathe(x,7.63,z,[(0,.031),(.091,.122),(.156,.082),(.292,.226)],HONEY,GILT,12)
        for z in (-3.416,1.2,5.816):
            board(m,x,8.181,z,.696,.598,.766,LIME,MARBLE)
            m.lathe(x,7.581,z,[(0,.021),(.093,.142),(.157,.08),(.311,.245)],HONEY,GILT,12)
    # Solid rib spandrels and closed transverse fascia on both cutaway edges.
    for z in (-8.373,10.756):
        for i in range(3):
            cx=(i-1)*8.533
            for j in range(24):
                def edge(j):
                    a=pi*j/24
                    return (cx+4.269*cos(a),8.12+3.822*sin(a),z)
                a,b=edge(j),edge(j+1)
                m.quad(a,b,(b[0],12.121,z),(a[0],12.121,z),SAND,ASHLAR,True)
    mark(m,k,4)
    walls(m)


def organ(m):
    x,z=-6.352,-3.79
    # Soundboard with alternating vertical staves behind the pipe rack.
    for j in range(13):
        h=.758+2.63*sqrt(max(0.,1.-((j-6)/6.39)**2))
        m.box(x+(j-6)*.21,2.+h*.5,z-.178,.207,h,.133,NUT if j%2 else DARK,WOOD)
    for s in (-1,1):
        for a in (x+1.369*s,x+.769*s):
            board(m,a,.154,z,.273,.304,1.248,DARK)
        board(m,x+1.415*s,1.414,z,.263,2.661,1.091,NUT)
        m.lathe(x+1.414*s,.211,z+.564,[(0,.131),(.241,.122),(.344,.079),(2.198,.089),(2.364,.137)],OAK)
        m.ball(x+1.41*s,2.866,z,.116,.181,.116,HONEY,GILT)
    board(m,x,.797,z,2.947,1.158,1.172,NUT)
    for i in (-1,0,1):
        m.frame(x+i*.88,.819,z+.608,.756,.872,OAK,.071,WOOD)
        disc(m,x+i*.88,.822,z+.641,.082,.067,HONEY,GILT,12)
    for h,w,d,c in [(.261,3.163,1.271,DARK),(1.413,3.287,1.879,OAK),(1.793,2.918,1.121,NUT),(2.,2.923,.911,NUT)]:
        board(m,x,h,z,w,.174,d,c)
        m.box(x,h,z+d*.5+.006,w-.173,.024,.033,HONEY,GILT)
    for j in range(19):
        u=x+(j-9)*.126
        key=50 if j in (3,5,7,12,14) else 0
        k=len(m.rows)
        m.box(u,1.534,z+.659,.119,.082,.537,MILK,KEY)
        if key:group(m,k,key)
        if j%7 not in (2,6) and j<18:
            m.box(u+.062,1.611,z+.567,.067,.087,.311,DARK,KEY)
    for i in range(17):
        u=x+(i-8)*.151
        h=1.15+1.659*(1-abs(i-8)/8)**1.5+.338*cos(i*pi*.25)
        m.lathe(u,2.,z,[(0,.027),(.25,.069),(.303,.069),(.337,.054),(.39,.071),(h,.071),(h+.03,.062),(h+.03,.046)],'bac3c9',PIPE,12)
        m.box(u,2.352,z+.064,.091,.064,.025,INK,LEAD)
        for a in (.187,h-.076):m.lathe(u,2.+a,z,[(0,.075),(.056,.075)],HONEY,GILT,12)
    for i in range(19):
        a,b=pi*i/19,pi*(i+1)/19
        beam(m,(x+1.409*cos(a),2.651+2.951*sin(a),z+.166),
               (x+1.409*cos(b),2.651+2.951*sin(b),z+.166),.123,.136,NUT)
    disc(m,x,5.609,z+.243,.142,.097,HONEY,GILT)
    for s in (-1,1):
        m.lathe(x+s*.77,0,z+1.228,[(0,.171),(.171,.089),(.639,.081),(.676,.157)],NUT,WOOD)
    board(m,x,.736,z+1.228,2.333,.171,.691,NUT)
    board(m,x,.848,z+1.228,2.234,.153,.662,WINE,VELVET,.071)


def angel(m):
    x,z=-9.672,-1.923
    for h,w,d,c in [(.127,1.827,.254,SAND),(.302,1.621,.166,MILK),(.637,1.452,.511,LIME),(.955,1.606,.127,MILK)]:
        board(m,x,h,z,w,d,w*.79,c,MARBLE,.051)
    m.frame(x,.629,z+.606,1.114,.316,HONEY,.037,GILT)
    m.lathe(x,.996,z,[(0,.55),(.164,.544),(.847,.293),(1.118,.312),(1.371,.413),(1.476,.331),(1.62,.117),(1.756,.118)],MILK,MARBLE,24)
    for i in range(19):
        a=i*tau/19
        m.rod((x+.49*cos(a),1.061,z+.49*sin(a)),(x+.254*cos(a+.382),2.027,z+.254*sin(a+.382)),.084,LIME,MARBLE,.043,n=6)
    m.ball(x,2.953,z+.073,.299,.417,.321,MILK,MARBLE,18)
    for i in range(14):
        a=i*tau/14
        m.ball(x+.223*cos(a),3.136+.152*sin(a),z+.073+.219*sin(a),.131,.173,.129,SAND,MARBLE,8)
    for a in range(9):
        t=a*pi*.222
        m.ball(x+.237*cos(t),3.008+.091*sin(t),z-.106,.114,.279,.197,SAND,MARBLE,8)
    m.ball(x,2.912,z+.379,.046,.07,.047,LIME,MARBLE,8)
    rim(m,x,3.184,z-.237,.528,.031,HONEY,GILT,40)
    for s in (-1,1):
        m.rod((x+.063*s,2.987,z+.38),(x+.168*s,3.014,z+.338),.013,SAND,MARBLE,n=6)
        for j in range(13):
            u=V((x+s*.264,2.473-j*.041,z-.143))
            end=V((x+s*(1.38-j*.032+.167*sin(j*.293)),3.789-j*.164,z-.357))
            m.rod(u,end,.136,MILK if j%2 else LIME,WING,.02,n=9)
            m.rod(u+Z*.071,u.lerp(end,.57)+Y*.094+Z*.073,.112,MILK,WING,.025,n=8)
        arm=(x+s*.473,2.074,z+.283)
        m.rod((x+s*.268,2.431,z),arm,.178,MILK,MARBLE,.139)
        m.rod(arm,(x+.081*s,2.378,z+.49),.119,MILK,MARBLE,.087)
        m.ball(x+.082*s,2.442,z+.485,.087,.172,.085,MILK,MARBLE,9)


def bench(m):
    x,z=-4.81,3.353
    for d in (-2.131,0,2.131):
        for u in (-.525,.548):
            m.lathe(x+d,0,z+u,[(0,.124),(.147,.106),(.223,.063),(.528,.097),(.669,.13)],NUT,WOOD,12)
        board(m,x+d,.919,z,.202,.719,1.426,NUT)
        board(m,x+d,1.295,z,.267,.13,1.557,OAK,WOOD,.049)
        disc(m,x+d,1.158,z+.727,.064,.037,HONEY,GILT)
    board(m,x,.692,z,4.518,.232,1.521,NUT,WOOD,.058)
    board(m,x,1.337,z-.634,4.496,1.372,.24,NUT,WOOD,.051)
    for s in (-1,1):
        a=x+s*1.071
        board(m,a,.897,z,1.903,.272,1.229,WINE,VELVET,.103)
        board(m,a,1.454,z-.451,1.891,.926,.211,WINE,VELVET,.096)
        for i in range(9):
            disc(m,a+(i-4)*.196,.895,z+.613,.017,.02,HONEY,GILT,6)
            disc(m,a+(i-4)*.196,1.478+(-1)**i*.122,z-.336,.029,.031,DARK,VELVET,6)
    board(m,x,2.042,z-.634,4.652,.133,.352,OAK,WOOD,.037)


def lectern(m):
    x,y,z=BOOK
    for s in (-1,1):
        u=x+1.091*s
        board(m,u,.11,z,.436,.212,1.705,DARK)
        for d in (-.553,.553):
            m.lathe(u,.201,z+d,[(0,.146),(.156,.18),(.329,.116),(.747,.081),(.887,.159),(1.043,.114),(1.29,.189)],NUT,WOOD,12)
        board(m,u,.481,z,.186,.158,1.316,OAK)
    board(m,x,.49,z,2.276,.172,.183,NUT)
    board(m,x,1.435,z,2.476,.383,1.326,NUT)
    board(m,x,1.438,z+.694,1.844,.271,.086,OAK)
    disc(m,x,1.438,z+.792,.086,.154,HONEY,GILT)
    board(m,x,1.62,z,3.016,.173,1.971,OAK,WOOD,.052)
    board(m,x,1.711,z,2.866,.028,1.901,'195652',VELVET,.011)
    for s in (-1,1):
        # Curved paper nests, raised fore-edge and tooled leather binding.
        for j in range(10):
            def edge(i,t,depth):
                f=i/10
                return (x+s*f*1.091,y+sin(f*pi)*.101-depth-.351*t,z+t*.703)
            a,b,c,d=[edge(i,t,0) for i,t in [(j,1),(j+1,1),(j+1,-1),(j,-1)]]
            m.quad(a,b,c,d,MILK,PAGE,True)
            m.quad(a,b,edge(j+1,1,.133),edge(j,1,.133),LIME,PAGE,True)
        m.quad(b,c,edge(10,-1,.133),edge(10,1,.133),LIME,PAGE,True)
        for d,c in [(.163,WINE),(.194,HONEY),(.218,NUT)]:
            m.quad((x,y-.351-d,z+.746),(x+s*1.164,y-.351-d,z+.746),
                   (x+s*1.164,y+.351-d,z-.746),(x,y+.351-d,z-.746),c,SPINE,True)
    k=len(m.rows)
    for i in range(12):
        a,b=i/12,(i+1)/12
        def leaf(f,t):return x+f*1.087,y+.015+sin(f*pi)*.103-.351*t,z+t*.703
        m.quad(leaf(a,1),leaf(b,1),leaf(b,-1),leaf(a,-1),MILK,PAGE,True)
    group(m,k,51)
    # Sloped lectern board, abutting both the leather covers and the back supports.
    for s in (-1,1):
        u=x+s*1.012
        m.rod((u,1.716,z-.598),(u,2.382,z-.598),.071,HONEY,GILT)
        beam(m,(u,1.75,z+.679),(u,2.382,z-.621),.101,.148,NUT)
    beam(m,(x-1.171,2.38,z-.621),(x+1.171,2.38,z-.621),.09,.136,NUT)
    board(m,x,1.791,z+.778,2.451,.112,.097,NUT)
    # A green felt and oak wedge supports the sloped volume.
    for s in (-1,1):
        u=x+s*.925
        m.mesh([(u,1.709,z-.668),(u,2.413,z-.668),(u,1.709,z+.729)],[(0,1,2),(2,1,0)],NUT,WOOD)
    m.box(x,2.04,z-.682,1.858,.684,.106,NUT,WOOD)
    m.frame(x,2.04,z-.766,1.558,.481,OAK,.053,WOOD)
    for i in range(3):
        board(m,x-1.304,1.779+i*.111,z+.127,.362,.106,.923,['73432b','453049','964429'][i],SPINE)


def illumination(m):
    for i,(x,y,z) in enumerate(LIGHTS):
        disc(m,x,y,z-.621,.226,.244,HONEY,GILT)
        m.rod((x,y-.176,z-.614),(x,y-.469,z),.049,NUT,GILT)
        for s in (-1,1):
            m.lathe(x,y,z,[(s*h,r) for h,r in [(.372,.217),(.399,.263),(.482,.156),(.561,.081),(.714,.019)]],HONEY,GILT,12)
        m.lathe(x,y,z,[(-.392,.177),(-.21,.254),(.21,.254),(.392,.177)],'fff8cb',FIRE,12)
        for j in range(6):
            a=j*pi/3
            chain(m,[(x+r*cos(a),y+h,z+r*sin(a)) for h,r in [(-.44,.192),(-.172,.269),(.175,.269),(.44,.192)]],.022,INK,LEAD)
    x,y,z=PRISM
    m.rod((x,y,BACK),(x,y,z),.043,HONEY,GILT)
    disc(m,x,y,z,.091,.103,HONEY,GILT)
    k=len(m.rows)
    m.rod(PRISM,(x,y-1.044,z),.017,HONEY,GILT,n=6)
    for dy in (.151,.493,.982):m.ball(x,y-dy,z,.051,.062,.051,HONEY,GILT,8)
    m.lathe(x,y-1.43,z,[(-.575,.001),(-.018,.341),(.156,.28),(.481,.001)],'8adbe0',JEWEL,7)
    group(m,k,52)
    x,_,z=WICKS[0]
    m.lathe(x,0,z,[(0,.477),(.092,.506),(.172,.291),(.241,.191),(.39,.098),
            (.799,.062),(.946,.147),(1.031,.069),(1.227,.187),(1.39,.091),(1.821,.082)],HONEY,GILT,20)
    for j,(u,v,w) in enumerate(WICKS):
        if j:
            chain(m,[(x,1.029,z),(x+(u-x)*.491,1.161,w),(u,1.187,w),(u,v-.493,w)],.047,HONEY,GILT,9)
        m.lathe(u,v-.558,w,[(0,.061),(.063,.171),(.089,.156),(.139,.107)],HONEY,GILT,14)
        m.lathe(u,v-.432,w,[(0,.085),(.411,.089),(.435,.071),(.416,.015)],'fff2ca',MARBLE,12)
        m.rod((u,v-.016,w),(u,v+.066,w),.011,INK,LEAD,n=6)
        k=len(m.rows)
        m.lathe(u,v+.024,w,[(0,.01),(.079,.058),(.248,.001)],'fff7c7',FLAME,8)
        group(m,k,55+j)


def garden(m,side):
    # Each elevation looks out onto a physical cloister garden and the roofs beyond.
    for i in range(-5,6):
        x=i*3.861+m.rand(-.211,.211)
        z=m.rand(-14.81,-12.23)
        h=m.rand(2.467,5.026)
        w=m.rand(1.466,1.938)
        m.box(x,(h-.66)/2,z,2*w,h+.66,3.128,m.pick(['d9b185','af9379','e5cca4']),PLASTER)
        m.mesh([(x-w,h,z+1.564),(x+w,h,z+1.564),(x,h+1.684,z+1.564)],[(0,1,2)],'e2c9a5',PLASTER)
        roof=m.pick(['814938','515364','96523d'])
        for s in (-1,1):
            m.quad((x,h+1.713,z-1.785),(x,h+1.713,z+1.785),
                   (x+s*(w+.171),h-.107,z+1.785),(x+s*(w+.171),h-.107,z-1.785),roof,TILE,True)
            for l in range(2):
                m.box(x+s*.717,h-.794-l*1.458,z+1.594,.461,.796,.081,'384857',WINDOW)
        m.box(x+.722,h+1.237,z,.357,1.93,.376,'714e41',PLASTER)
    for i in range(2):
        pts=[(j,6.399+1.394*i+1.17*sin(.39*j+i)+m.rand(-.55,.55),-17.91-i*.67) for j in range(-29,30)]
        for a,b in zip(pts,pts[1:]):m.quad((a[0],-.69,a[2]),(b[0],-.69,b[2]),b,a,['41695e','76949a'][i],RIDGE)
    for i in range(-3,4):
        x=i*3.631
        m.box(x,.076,-7.816,3.626,.934,.626,'bab299',PLASTER)
        m.box(x,.581,-7.816,3.63,.118,.812,'d4c29f',PLASTER)
        if i%2:fir(m,x,-.396,-9.084,m.rand(4.642,7.97),False)
        if abs(i)<3 and i%2==0:hardwood(m,x+m.rand(-1.031,1.575),-.365,-5.707,m.rand(5.412,7.426))
    for i in range(-9,10):
        x=i*1.714
        m.lathe(x,-.4,-3.534,[(0,.224),(.151,.224),(.169,.146),(.833,.109),(.916,.179),(1.04,.178)],LIME,PLASTER,8)
        m.box(x,.714,-3.534,1.72,.152,.443,'d9c9ad',PLASTER)
    for i in range(91):
        herb(m,m.rand(-11.5,11.5),-.395,m.rand(-6.931,-1.612),m.rand(.671,1.686),flowers=True)


def exterior(m):
    k=len(m.rows)
    m.box(0,-.697,0,63.6,.618,63.6,'6a8651',GARDEN)
    mark(m,k,6)
    for side in range(4):
        k=len(m.rows)
        garden(m,side)
        origin=[(0,0,WALL),(-12.8,0,1.2),(0,0,10.8),(12.8,0,1.2)][side]
        place(m,k,origin,[X,-Z,-X,Z][side],Y,[Z,X,-Z,-X][side])
        for row in m.rows[k:]:
            row[:,:,8:10]=(side,12)
            tag=row[0,0,10]
            if tag==86:row[:,:,10]=BARK
            if tag in (88,89):row[:,:,10]=GARDEN
            if tag==96:row[:,:,10]=PINE


def glazing(m):
    # The articulated lower casement has its own glass and brass sash.
    x,y,w,h=8.178,1.952,1.716,1.593
    start=len(m.rows)
    for u,v,d,e,part in [(-11,0,x+11,11,0),(x,0,w,y,0),(x,y+h,w,11-y-h,0),
                         (x+w,0,11-x-w,11,0),(x,y,w,h,53)]:
        k=len(m.rows)
        m.quad((u,v,BACK),(u+d,v,BACK),(u+d,v+e,BACK),(u,v+e,BACK),MILK,PANE)
        for row in m.rows[k:]:
            row[:,:,6]=(row[:,:,0]+11)/22
            row[:,:,7]=1-row[:,:,1]/11
        group(m,k,part)
    mark(m,start,0)


def compose(m):
    m.body=m.body[:0]
    hall(m)
    for side,fn in [(7,organ),(8,angel),(9,bench),(10,lectern),(11,illumination)]:
        k=len(m.rows)
        fn(m)
        mark(m,k,side)
    k=len(m.rows)
    m.frame(9.036,2.7485,-8.529,1.796,1.673,INK,.097,LEAD)
    mark(m,k,0)
    k=len(m.rows)
    m.frame(9.036,2.7485,-8.478,1.746,1.631,INK,.088,LEAD)
    m.frame(9.036,2.7485,-8.427,1.712,1.598,HONEY,.037,GILT)
    disc(m,9.692,2.76,-8.327,.076,.226,HONEY,GILT)
    group(m,k,53)
    mark(m,k,0)
    exterior(m)
    label(m,0,0,-31,2,2,SKYBOX)
    k=len(m.rows)
    glazing(m)
    for x,y,z in LIGHTS:label(m,x,y,z+.29,2.93,3.27,HALO)
    for j,(x,y,z) in enumerate(WICKS):
        i=len(m.rows)
        label(m,x,y+.142,z+.097,.913,1.134,HALO)
        group(m,i,j+55)
    for j in range(107):
        x,y,z=m.rand(-10.937,10.937),m.rand(.42,8.441),m.rand(-7.81,5.461)
        d=m.rand(.023,.087)
        label(m,x,y,z,d,d,DUST)
    m.sheets=np.concatenate(m.rows[k:])
    del m.rows[k:]


def editable(scene,mesh,faces):
    from .preview import split_objects
    tag,part=faces[:,10],faces[:,11]
    side=faces[:,8].astype(int)
    groups=side.copy()
    groups[faces[:,9]==12]=side[faces[:,9]==12]+20
    groups[tag==PANE]=12
    groups[tag==LEAD]=np.where((side[tag==LEAD]==0)&(faces[tag==LEAD,2]<-8.49),13,groups[tag==LEAD])
    groups[part!=0]=part[part!=0]
    groups[np.isin(tag,[SKYBOX,DUST,HALO])]=5
    names={0:'Triforium',1:'West aisle',2:'Entrance',3:'East aisle',4:'Vaults',5:'Runtime lights',
           6:'Pavement',7:'Organ',8:'Angel',9:'Pew',10:'Lectern',11:'Lamps',12:'Vitrail',13:'Lead cames',
           50:'Chord',51:'Turning leaf',52:'Crystal',53:'Casement'}
    for i in range(4):names[20+i]='Garden '+str(i)
    for i in range(5):names[55+i]='Flame '+str(i+1)
    pivots={50:(-6.352,1.534,-3.521),51:BOOK,52:PRISM,53:(8.178,1.952,BACK)}
    split_objects(scene,mesh,tag,groups,names,{i:(x,-z,y) for i,(x,y,z) in pivots.items()},'Hall')
    for name in ('Entrance','Garden 2'):
        scene.objects[name].hide_render=scene.objects[name].hide_viewport=True
    scene.frame_end=193
    scene.render.fps=24
    for frame in range(1,194,3):
        t=(frame-1)/24
        obj=scene.objects['Crystal']
        obj.rotation_euler.y=-.42*sin(t*7.6)*max(0.,1.-t*.291)**3
        obj.keyframe_insert('rotation_euler',index=1,frame=frame)
        obj=scene.objects['Casement']
        obj.rotation_euler.z=-.82*(.72+.18*sin(t*.75))
        obj.keyframe_insert('rotation_euler',index=2,frame=frame)
    scene.frame_set(1)


def illuminated_book(scene,image):
    """The viewer paints the text procedurally. Use curved ink strips in Cycles."""
    import bpy
    page=bpy.data.materials.new('Illuminated leaf')
    page.use_nodes=True
    tree=page.node_tree
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=image
    tex.location=(-463,252)
    tree.links.new(tex.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    colors=[page]
    for name,tint in [('Ochre border',HONEY),('Sepia lines','643320'),('Rubric',WINE)]:
        dye=bpy.data.materials.new(name)
        dye.diffuse_color=(*(v**2.2 for v in color(tint)),1)
        dye.use_nodes=True
        dye.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=dye.diffuse_color
        colors.append(dye)
    points,faces,slots,uv=[],[],[],[]
    def strip(a,b,c,d,slot):
        for j in range(10):
            u,v=a+(b-a)*j/10,a+(b-a)*(j+1)/10
            faces.append(tuple(range(len(points),len(points)+4)))
            slots.append(slot)
            for f,t in ((u,c),(v,c),(v,d),(u,d)):
                x,y,z=BOOK
                depth=.026+.003*slot
                points.append((x+f*1.091,-z-t*.703,y+depth+sin(abs(f)*pi)*.101-t*.351))
                uv.append((.5+(f-.5)*6.4/22,(5.99-3.137*t)/11))
    strip(.127,.873,-.786,.786,0)
    for s in (-1,1):
        for lo,hi in [(.068,.091),(.918,.941)]:strip(s*lo,s*hi,-.879,.879,1)
        for t in (-.871,.851):strip(s*.07,s*.94,t,t+.027,3)
    for j in range(11):
        y=-.726+j*.14
        strip(-.837+.047*(j%4),-.147,y,y+.066,2)
    strip(-.849,-.61,-.761,-.428,3)
    mesh=bpy.data.meshes.new('Illumination')
    mesh.from_pydata(points,[],faces)
    for mat in colors:mesh.materials.append(mat)
    mesh.polygons.foreach_set('material_index',np.array(slots,'i4'))
    mesh.uv_layers.new(name='Print').data.foreach_set('uv',np.array(uv,'f4').ravel())
    scene.collection.objects.link(bpy.data.objects.new('Illumination',mesh))


def preview_materials(scene,models):
    import bpy
    from .preview import pack_scans
    pack_scans(models,'Hall',{WOOD:0,ASHLAR:6,SLAB:2,MARBLE:6,LEAF:14,PINE:15,BARK:10})
    def mat(t):return bpy.data.materials[f'Hall finish {t}'].node_tree
    for t,v,r in [(PIPE,.861,.19),(GILT,.853,.261),(LEAD,.64,.324),(SLAB,.104,.253),(MARBLE,.071,.32)]:
        shader=mat(t).nodes.get('Principled BSDF').inputs
        shader['Metallic'].default_value=v
        shader['Roughness'].default_value=r
    for t in (FIRE,FLAME):
        shader=mat(t).nodes.get('Principled BSDF').inputs
        shader['Emission Color'].default_value=(1,.412,.067,1)
        shader['Emission Strength'].default_value=8
    path=models/'glasshall-lancets.png'
    bake(path)
    tree=mat(PANE)
    image=bpy.data.images.load(str(path))
    image.pack()
    image.filepath='//'+path.name
    illuminated_book(scene,image)
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=image
    tex.location=(-769,50)
    transparent=tree.nodes.new('ShaderNodeBsdfTransparent')
    transparent.location=(-411,-151)
    light=tree.nodes.new('ShaderNodeEmission')
    light.location=(-411,99)
    light.inputs[1].default_value=2.16
    mix=tree.nodes.new('ShaderNodeMixShader')
    mix.location=(-92,38)
    mix.inputs[0].default_value=.561
    for node in [transparent,light]:tree.links.new(tex.outputs[0],node.inputs[0])
    tree.links.new(transparent.outputs[0],mix.inputs[1])
    tree.links.new(light.outputs[0],mix.inputs[2])
    tree.links.new(mix.outputs[0],tree.nodes.get('Material Output').inputs[0])
    scene.world=bpy.data.worlds.new('Courtyard sky')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.714,.85,1,1)
    sun=next(o for o in scene.objects if o.type=='LIGHT')
    sun.rotation_euler=(-.957,-.25,0)
    sun.data.energy=10.2
    sun.data.angle=.029
    for x,y,z,e,size,c in [(*p,247,.341,(1,.488,.144)) for p in LIGHTS]+[
            (9.48,2.736,.574,136,.262,(1,.407,.125)),(0,7.43,4.91,1534,3.64,(1,.792,.634)),
            (0,6.91,-6.353,1288,3.26,(.723,.811,1))]:
        lamp=bpy.data.lights.new('Nave light','POINT')
        lamp.energy=e
        lamp.color=c
        lamp.shadow_soft_size=size
        obj=bpy.data.objects.new('Nave light',lamp)
        obj.location=x,-z,y
        scene.collection.objects.link(obj)
    scene.camera.location=(-.341,-18.413,6.47)
    scene.camera.rotation_euler=(V((0,1.6,3.816))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=26.22
    scene.render.resolution_x=1280
    scene.render.resolution_y=720
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.cycles.use_denoising=True
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='VERTEX'

