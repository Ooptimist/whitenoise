"""Windcatcher caravanserai. All measurements use the renderer's Y-up stage."""
from math import pi, tau, sin, cos, sqrt
import numpy as np
from mathutils import Vector as V
from .model import PAINT, WOOD, METAL, LIGHT, CLOTH, STONE, WATER
from .props import board
from .pond import sheet

SAND, _, CLAY, MOSAIC, BRASS, POT, TRUNK, RUG, CUSHION, REED = range(78,88)
SAIL, SKIRT, TASSEL, FROND, BELL, WEED, SHADE, DROP, PLUME = range(88,97)
SUN, EARTH, PLASTER, TAN = 'f6d696','ca8051','e8af73','af643b'
CEDAR, OAK, GOLD, COPPER, INK = '55301d','844628','eab359','b46a32','251a1a'
LAPIS, TEAL, BONE, WINE = '143e57','1b8079','ffe7b1','982935'
UP=V((0,1,0))


def radial(a):
    return V((cos(a),0,sin(a)))


def path(m,points,r,dye,tag=WOOD,n=6):
    for a,b in zip(points,points[1:]):
        m.rod(a,b,r,dye,tag,n=n)


def face(m,x,z,yaw,action):
    """Build an entire bay in local coordinates before turning it outward."""
    start=len(m.rows)
    action()
    c,s=cos(yaw),sin(yaw)
    for row in m.rows[start:]:
        u,v=row[:,:,0].copy(),row[:,:,2].copy()
        row[:,:,0]=x+u*c+v*s
        row[:,:,2]=z-u*s+v*c


def arch(m,x,y,z,r,rise,w,depth,dye,tag=CLAY,blocks=22):
    # Solid voussoirs with a recessed soffit. u follows the curve for tilework.
    for i in range(blocks):
        v,uv=[],[]
        for j in (i,i+1):
            a=pi*j/blocks
            for offset,front in ((0,0),(0,1),(w,1),(w,0)):
                v.append((x+(r+offset)*cos(a),y+(rise+offset)*sin(a),z+front*depth))
                uv.append((j/blocks,offset/w))
        f=[]
        for k in range(4):
            b=(k+1)%4
            f.extend([(k,b,b+4),(k,b+4,k+4)])
        m.mesh(v,f,dye,tag,uv)


def arch_panel(m,x,y,z,r,h,bottom,dye,kind):
    outline=[(x-r,bottom,z),(x+r,bottom,z)]
    outline+=[(x+r*cos(pi*j/20),y+h*sin(pi*j/20),z) for j in range(21)]
    m.mesh(outline,[(0,i,i+1) for i in range(1,len(outline)-1)],dye,kind)


def screen(m,x,y,z,w,h):
    # A deep cedar grille in a pale plaster reveal.
    r=w*.5
    arch_panel(m,x,y+h,z,r,r,y,INK,PAINT)
    arch(m,x,y+h,z,r,r,.117,.14,PLASTER)
    for side in (-1,1):
        m.box(x+side*(r+.059),y+h/2,z+.068,.118,h,.143,PLASTER,CLAY)
    for k in range(-3,4):
        a=k*r*.257
        top=h+sqrt(r*r-a*a)
        m.box(x+a,y+top/2,z+.026,.036,top,.046,OAK,WOOD)
    for j in range(5):
        m.box(x,y+h*(j+1)/5,z+.063,w,.039,.078,CEDAR,WOOD)
    board(m,x,y-.073,z+.063,w+.44,.147,.54,SUN,CLAY)


def portal(m):
    arch_panel(m,0,2.19,.029,1.416,1.565,.02,'241515',PAINT)
    for j in range(16):
        x=(j-7.5)*.155
        top=2.19+1.418*sqrt(1-(x/1.262)**2)
        m.box(x,(top+.204)/2,.091,.149,top-.204,.115,
              m.pick(['623423','874728','693820','774023']),WOOD)
    for side in (-1,1):
        for j in range(3):
            y=.608+j*.714
            m.box(side*.637,y,.187,1.18,.077,.081,'35251e',METAL)
            for k in range(6):
                m.ball(side*(.13+k*.2),y,.237,.029,.029,.027,GOLD,BRASS,8)
        for j in range(5):
            board(m,side*1.604,.249+j*.436,.158,.449,.429,.681,PLASTER,CLAY,.026)
        m.box(side*1.87,1.976,.112,.134,3.946,.472,TEAL,MOSAIC)
        board(m,side*1.607,2.188,.19,.593,.192,.78,SUN,CLAY)
        m.box(side*.263,1.607,.207,.229,.387,.079,COPPER,BRASS)
        path(m,[(side*.263+.104*cos(i*pi/9),1.506+.135*sin(i*pi/9),.315) for i in range(19)],.024,GOLD,BRASS)
        m.ball(side*.263,1.644,.28,.055,.055,.068,GOLD,BRASS)
    arch(m,0,2.19,.201,1.251,1.42,.082,.128,GOLD,BRASS)
    arch(m,0,2.19,.056,1.333,1.5,.224,.43,TEAL,MOSAIC,36)
    arch(m,0,2.19,.014,1.557,1.724,.269,.459,SUN,CLAY,36)
    board(m,0,4.312,.148,4.137,.303,.696,PLASTER,CLAY,.052)
    m.box(0,4.284,.499,4.038,.193,.031,LAPIS,MOSAIC)
    board(m,0,4.551,.186,4.354,.183,.931,SUN,CLAY,.046)
    for j in range(2):
        board(m,0,.067+.111*j,.64-.19*j,3.889-j*.415,.138,1.29-.378*j,
              'b38a65' if not j else 'd7ad7a',STONE,.038)


def tower_wall(m):
    # Three genuinely open shafts per face. Connect the curved intrados to
    # the lintel on both faces and underneath, preserving sky between piers.
    for j in range(4):
        x=(j-1.5)*1.37
        board(m,x,6.845,0,.396,3.151,.506,PLASTER,CLAY,.037)
        board(m,x,7.65,0,.46,.106,.55,SUN,CLAY)
        m.box(x,6.531,.257,.108,2.102,.041,TAN,CLAY)
    for x in (-1.37,0,1.37):
        for j in range(16):
            def pt(i,z,top=False):
                a=i*pi/16
                return (x+.501*cos(a),8.463 if top else 7.66+.631*sin(a),z)
            for side in (-1,1):
                d=side*.239
                m.quad(pt(j,d),pt(j+1,d),pt(j+1,d,True),pt(j,d,True),PLASTER,CLAY,True)
            m.quad(pt(j,.24),pt(j+1,.24),pt(j+1,-.24),pt(j,-.24),EARTH,CLAY,True)
        arch(m,x,7.66,.234,.492,.631,.092,.076,SUN,CLAY,16)
        m.box(x,6.82,-.264,.072,2.931,.24,EARTH,CLAY)
        for h in (5.694,7.538):
            m.box(x,h,.353,1.36,.058,.086,CEDAR,WOOD)


def windcatcher(m):
    x,z=7.41,-6.27
    for y,w,h,dye,tag in [(4.79,4.645,.94,EARTH,CLAY),(5.177,4.86,.221,TEAL,MOSAIC),
                            (5.352,4.947,.15,SUN,CLAY),(8.526,4.782,.245,PLASTER,CLAY),
                            (8.733,4.97,.187,LAPIS,MOSAIC),(8.887,5.16,.148,CEDAR,WOOD),
                            (9.063,5.247,.247,SUN,CLAY)]:
        board(m,x,y,z,w,h,w,dye,tag,.032)
    for i in range(4):
        a=i*pi/2
        face(m,x+2.056*sin(a),z+2.056*cos(a),a,lambda:tower_wall(m))
        for j in range(-3,4):
            u=j*.662
            m.box(x+2.411*sin(a)+u*cos(a),8.496,z+2.411*cos(a)-u*sin(a),
                  .121,.127,.493,OAK,WOOD,a)
    for a in (pi/4,-pi/4):
        m.box(x,6.908,z,5.44,3.04,.142,'955432',CLAY,a)
    for i in (-1,1):
        for k in (-1,1):
            m.lathe(x+i*2.184,9.151,z+k*2.184,[(0,.186),(.191,.179),(.392,.056),(.445,0)],PLASTER,CLAY,10)


def lantern(m,x,y,z):
    m.lathe(x,y,z,[(0,.033),(.14,.125),(.189,.239),(.239,.239),(.261,.16)],COPPER,BRASS,8)
    m.lathe(x,y,z,[(.244,.171),(.56,.202),(.72,.13)],'ffd883',LIGHT,8)
    for i in range(8):
        d=radial(i*pi/4)
        path(m,[V((x,y+h,z))+d*r for h,r in [(.19,.194),(.56,.211),(.727,.145)]],.016,GOLD,BRASS,4)
    m.lathe(x,y,z,[(.68,.166),(.72,.225),(.766,.223),(.916,.076),(.993,.04)],COPPER,BRASS,8)
    m.ball(x,y+.994,z,.063,.08,.063,GOLD,BRASS,8)


def station(m):
    # Rounded, layered adobe with a continuous footing, lime cap and projecting vigas.
    for y,w,h,d,dye in [(2.115,16.54,4.49,5.52,EARTH),(.187,16.846,.574,5.83,'a06441'),
                         (.516,16.77,.13,5.77,'ba794d'),(4.21,16.8,.242,5.78,PLASTER),
                         (4.384,17.03,.154,5.99,SUN)]:
        board(m,2.6,y,-6.26,w,h,d,dye,CLAY,.068,.182)
    for z in (-3.582,-8.938):
        board(m,2.6,4.55,z,16.65,.35,.404,EARTH,CLAY,.057)
        for i in range(15):
            x=-5.216+i*1.107
            board(m,x,4.866,z,.654,.433,.407,PLASTER,CLAY,.051)
            board(m,x,5.101,z,.494,.156,.378,SUN,CLAY,.036)
        for j in range(33):
            x=-5.34+j*.497
            m.box(x,3.958,z,.153,.186,.932,CEDAR,WOOD)
            m.box(x,3.717,z,.48,.135,.39,TEAL,MOSAIC)
    for side in (-1,1):
        x=2.6+side*8.21
        board(m,x,4.558,-6.26,.336,.35,5.32,EARTH,CLAY)
        for j in range(1,5):
            board(m,x,4.892,-8.93+1.063*j,.391,.467,.548,PLASTER,CLAY,.044)
        face(m,2.6+side*8.289,-6.26,side*pi/2,lambda:[screen(m,u,1.37,0,.89,1.19) for u in (-1.17,1.17)])
        for z in (-3.711,-8.826):
            board(m,x,2.09,z,.718,4.235,.87,PLASTER,CLAY,.102)
            board(m,x,4.149,z,.87,.24,.96,SUN,CLAY)
    face(m,3.4,-3.481,0,lambda:portal(m))
    for x in (-3.48,-.616,7.01,9.042):
        screen(m,x,1.292,-3.474,1.054,1.35)
    face(m,2.6,-9.038,pi,lambda:[screen(m,u,1.317,0,1.086,1.35) for u in (-6.8,-4.71,-2.56,4.84,6.77)])
    face(m,1.74,-9.031,pi,lambda:portal(m))
    for j in range(14):
        board(m,5.88+j*.345,(j+1)*.162,-10.27,.414,(j+1)*.324,1.78,EARTH,CLAY,.042)
        board(m,5.88+j*.345,(j+1)*.324,-10.27,.387,.103,1.84,PLASTER,CLAY)
    for x in (1.006,5.804):
        m.rod((x,3.48,-3.61),(x,3.48,-2.76),.054,CEDAR)
        m.rod((x,3.101,-3.53),(x,3.46,-2.876),.038,GOLD,BRASS)
        m.rod((x,3.48,-2.83),(x,3.233,-2.83),.018,GOLD,BRASS)
        lantern(m,x,2.241,-2.83)
    # A domed storehouse and the separate ventilated tower.
    m.lathe(-2.624,4.35,-6.31,[(0,2.136),(.523,2.136),(.56,2.21),(.729,2.21)],PLASTER,CLAY,48)
    m.lathe(-2.624,5.054,-6.31,[(1.667*sin(i*pi/36),2.08*cos(i*pi/36)) for i in range(19)],'e7bf87',CLAY,48)
    m.lathe(-2.624,6.682,-6.31,[(0,.129),(.19,.103),(.29,.17),(.413,.053),(.731,0)],GOLD,BRASS,12)
    windcatcher(m)


def canopy(m):
    def top(u,t):
        return V((-10.29+10.74*u,4.287-.85*t-.436*sin(pi*t)-.288*sin(pi*u)
                  -.077*sin(pi*10*u)**2-.022*cos(52*u+4*t),-3.236+6.342*t))
    def flap(u,t):
        return top(u,1)+V((0,-t*(.244+.219*sin(10*pi*u)**2),.106*t))
    for tag,point,n in [(SAIL,top,24),(SKIRT,flap,5)]:
        v,f,uv=[],[],[]
        for j in range(n+1):
            for i in range(101):
                k=len(v)
                v.append(point(i/100,j/n))
                uv.append((i/100,j/n))
                if i and j:f.extend([(k-102,k-101,k),(k-102,k,k-1)])
        sheet(m,v,f,'bf452b',tag,uv)
    for i in range(81):
        p=flap(i/80,1)
        m.rod(p,p-UP*.163,.017,BONE,TASSEL,.031,5)
    for u in (0,1):
        for t in (0,1):
            x,y,z=top(u,t)
            m.rod((x,-.093,z),(x,y+.153,z),.128,CEDAR,WOOD,.081,10)
            for h in (.139,y-.068,y+.137):
                m.lathe(x,h,z,[(0,.138),(.092,.138),(.107,.105)],GOLD,BRASS,10)
            m.ball(x,y+.304,z,.095,.153,.095,COPPER,BRASS,10)
            m.feet.append((x,z,.308))
            if t==1:
                anchor=(x+(.68 if u else -.76),.131,z+.764)
                m.rod((x,y-.062,z),anchor,.021,TAN,REED,n=5)
                m.rod((anchor[0],-.06,anchor[2]),(anchor[0],.286,anchor[2]),.052,OAK,WOOD,n=6)
    # Two side rails carry a sagging cord independently of the sail.
    for x in (-10.29,.45):
        m.rod((x,3.516,-3.236),(x,2.586,3.106),.063,CEDAR,WOOD)
    m.cable((-10.29,3.021,.08),(.45,3.021,.08),.611,.022,CEDAR)
    for x in (-8.439,-2.09):
        t=(x+10.29)/10.74
        m.rod((x,3.036-2.444*t*(1-t),.08),(x,2.467,.08),.022,CEDAR)
        lantern(m,x,1.484,.08)
    # Tubular chime mounted on the front post.
    m.rod((.45,3.021,3.106),(-.746,3.021,3.106),.042,CEDAR,WOOD)
    m.rod((.45,2.59,3.106),(-.146,3.021,3.106),.033,GOLD,BRASS)
    m.rod((-.543,3.021,3.106),(-.543,2.643,3.106),.016,BONE,BELL,n=5)
    m.rod((-.89,2.643,3.106),(-.196,2.643,3.106),.034,GOLD,BELL)
    for i in range(5):
        x=-.81+.135*i
        m.rod((x,2.643,3.106),(x,2.483,3.106),.013,BONE,BELL,n=4)
        m.rod((x,2.489,3.106),(x,1.874+.139*cos(i*1.5),3.106),.036,GOLD,BELL,n=8)


def jug(m,x,y,z,s,dye,handles=True):
    profile=[(0,.236),(.084,.269),(.18,.391),(.431,.506),(.651,.491),(.844,.412),
             (1.055,.223),(1.138,.188),(1.28,.191),(1.297,.231),(1.378,.233),
             (1.411,.193),(1.39,.146),(1.14,.149),(.98,.22)]
    m.lathe(x,y,z,[(h*s,r*s) for h,r in profile],dye,POT,32)
    m.rod((x,y+.99*s,z),(x,y+1.009*s,z),s*.194,INK,PAINT,n=20)
    if handles:
        for side in (-1,1):
            path(m,[(x+side*s*(.292+.269*sin(i*pi/14)-.106*cos(i*pi/14)),
                     y+s*(.91+.284*cos(i*pi/14)),z) for i in range(15)],.053*s,dye,POT,8)
    if y<=.01:m.feet.append((x,z,.509*s))


def mat(m,x,y,z,w,d):
    # A woven face with bound edges and separate twisted warp ends.
    board(m,x,y+.023,z,w,.046,d,WINE,CLOTH,.014)
    m.quad((x-w/2,y+.049,z+d/2),(x+w/2,y+.049,z+d/2),
           (x+w/2,y+.049,z-d/2),(x-w/2,y+.049,z-d/2),WINE,RUG)
    for i in range(47):
        a=x+w*(i/46-.5)
        for sign in (-1,1):
            b=z+sign*d/2
            m.rod((a,y+.027,b),(a+m.rand(-.036,.036),y+.01,b+sign*m.rand(.107,.216)),
                  .021,BONE,REED,.015,4)


def cushion(m,x,y,z,w,d,dye,a):
    # Stitched rounded square with plump corners and a central button.
    def pt(i,r,h):
        t=i*tau/32
        u=r*w*.5*np.sign(cos(t))*abs(cos(t))**.51
        v=r*d*.5*np.sign(sin(t))*abs(sin(t))**.51
        return (x+u*cos(a)+v*sin(a),y+h,z+v*cos(a)-u*sin(a))
    for j,(r,h) in enumerate([(.69,0),(.978,.132),(1,.219),(.961,.302),(.65,.402),(.32,.436),(0,.352)]):
        pts=[pt(i,r,h) for i in range(33)]
        if j:
            for i in range(32):
                m.quad(last[i],pts[i],pts[i+1],last[i+1],dye,CUSHION)
        if j==2:path(m,pts,.017,'e4a35f',REED,4)
        last=pts
    m.ball(x,y+.364,z,.073,.042,.073,GOLD,BRASS,8)
    m.feet.append((x,z,.72))


def furniture(m):
    mat(m,-7.24,.0,.204,4.036,4.314)
    mat(m,-2.67,.0,.322,4.22,4.586)
    for x,z,a,c in [(-8.1,1.316,.23,TEAL),(-7.308,-1.08,-.18,WINE),(-6.01,-1.23,.21,LAPIS),
                    (-3.73,-1.39,.12,TEAL),(-2.307,-.932,-.33,'dd8336'),(-1.627,1.513,.41,WINE)]:
        cushion(m,x,.052,z,1.319,.946,c,a)
    # Low brass tray, chased pot, gooseneck spout and tea glasses.
    x,z=-4.951,.477
    for i in range(6):
        a=i*pi/3
        m.rod((x+.681*cos(a),0,z+.681*sin(a)),(x+.567*cos(a),.393,z+.567*sin(a)),.059,CEDAR,WOOD)
    m.lathe(x,0,z,[(.324,.718),(.392,.739),(.411,.86),(.48,.97),(.528,.96),(.447,.82),(.434,0)],GOLD,BRASS,32)
    m.feet.append((x,z,1.044))
    m.lathe(x,.442,z,[(0,.142),(.054,.213),(.174,.266),(.355,.239),(.47,.138),(.61,.15),(.648,.196),
                     (.676,.16),(.79,.061),(.81,0)],COPPER,BRASS,26)
    m.ball(x,1.264,z,.048,.062,.048,GOLD,BRASS)
    path(m,[(x+.181+.458*t,.679+.48*t-.096*sin(t*tau),z) for t in np.linspace(0,1,13)],.037,GOLD,BRASS,8)
    path(m,[(x-.179-.213*sin(i*pi/12),.849+.213*cos(i*pi/12),z) for i in range(13)],.033,GOLD,BRASS)
    for a in (.18,1.29,2.47,-1.834):
        b,c=x+.643*cos(a),z+.643*sin(a)
        m.lathe(b,.441,c,[(0,.074),(.06,.082),(.19,.122),(.23,.116),(.237,.088),(.17,.079)],TEAL,POT,14)
        m.rod((b,.627,c),(b,.65,c),.087,'4d2213',PAINT,n=14)
    # Woven daybed by the well, clear of the windblown seeds.
    for i in (-1,1):
        for j in (-1,1):
            a,b=6.63+1.74*i,6.796+j*.474
            m.lathe(a,-.038,b,[(0,.096),(.217,.076),(.274,.146),(.419,.073),(.56,.103)],OAK,WOOD,10)
            m.feet.append((a,b,.233))
    board(m,6.63,.53,6.796,3.962,.183,1.38,CEDAR,WOOD)
    mat(m,6.63,.624,6.796,3.719,1.287)
    cushion(m,7.683,.678,6.786,1.158,.741,LAPIS,.084)
    for j in range(6):
        jug(m,-9.712+.873*(j//2),0,-2.552 if j%2 else -1.714,.416+.185*(j%3),m.pick([TAN,'a45832','b97448']),False)
    for x,z,r,c in [(9.92,.484,1.46,'ab532b'),(8.424,1.244,1.09,'d5854a'),(10.226,2.326,.832,TEAL),
                    (8.966,2.42,.648,'bc6335'),(5.714,-1.81,.76,TAN),(-5.863,-7.3,1.16,TAN),
                    (4.816,-9.848,.91,'c47c4f')]:
        jug(m,x,0,z,r,c)


def basin(m):
    x,z=6.38,4.723
    board(m,x,.068,z,4.09,.258,2.172,'a8754c',STONE,.076,.21)
    for side in (-1,1):
        for j in range(6):
            a=x+(.636*j-1.59)
            board(m,a,.488,z+side*.847,.642,.592,.309,m.pick(['cd9261','ce9563','e2ab73']),STONE)
        m.box(x,.608,z+side*1.003,3.839,.128,.025,TEAL,MOSAIC)
        board(m,x,.813,z+side*.863,4.04,.132,.348,'f0c784',STONE)
        board(m,x+side*1.788,.489,z,.307,.611,1.426,EARTH,STONE)
        board(m,x+side*1.812,.813,z,.394,.13,1.426,PLASTER,STONE)
        m.feet.append((x+side*1.061,z,1.433))
    m.quad((x-1.661,.796,z+.708),(x+1.661,.796,z+.708),(x+1.661,.796,z-.708),(x-1.661,.796,z-.708),'4caa99',WATER)
    board(m,7.31,.553,3.388,1.426,1.21,1.019,EARTH,CLAY,.06)
    board(m,7.31,1.189,3.388,1.556,.151,1.167,SUN,STONE)
    jug(m,7.31,1.266,3.39,1.032,'b96235')
    m.rod((7.31,1.518,3.694),(7.31,1.518,4.356),.053,GOLD,BRASS)
    m.rod((7.31,1.534,4.336),(7.31,1.407,4.336),.066,COPPER,BRASS)
    m.ball(7.31,1.37,4.336,.029,.065,.029,'c3ecdf',DROP,8)


def palm(m,x,z,h,lean):
    def trunk(t):
        return V((x+lean*t*(1.28-.28*t),h*t-.089,z+.39*sin(t*2.721)))
    # Tapered woody rings with staggered bases of old fronds.
    for j in range(25):
        t=j/25
        r=.247+.124*(1-t)**4+.086*t**6
        m.rod(trunk(t),trunk(t+.041),r,m.pick(['7a4a29','885730','996639']),TRUNK,r*.84,10)
        for i in range(4):
            d=radial(i*1.57+j*.79)
            m.rod(trunk(t)+d*.141,trunk(t+.053)+d*r*1.17,.109,'98633a',TRUNK,.059,4)
    root=trunk(1)
    m.feet.append((x,z,.84))
    for i in range(9):
        p=root+radial(i*2.4)*.382-UP*m.rand(.142,.59)
        m.ball(*p,.205,.27,.19,m.pick(['91602a','987427','c3812d']),TRUNK,10)
    for i in range(21):
        a=i*2.4+x
        u,v=radial(a),radial(a+pi/2)
        span=m.rand(2.86,3.981)*(1-.42*(i/21)**3)
        rise=-2.34+4.792*(i/20)
        c=m.pick(['516624','5a792e','476b35','7b8b32','587739'])
        def rib(t):
            return root+u*t*span+UP*(rise*t+1.15*sin(t*pi))
        for j in range(10):
            m.rod(rib(j/10),rib((j+1)/10),.068-.005*j,c,FROND,.061-.005*j,4)
        # Split pinnae curve down from the rachis rather than radiating as flat fans.
        for j in range(23):
            t=.068+j*.041
            for side in (-1,1):
                p=rib(t)
                q=rib(t+.038)
                w=(.238+.471*sin(t*pi)**.66)*m.rand(.91,1.11)
                end=q+v*w*side+u*.398-UP*(.16+.468*t-.074*rise)
                k=p.lerp(end,.56)+UP*.119
                l=q.lerp(end,.49)+UP*.117
                sheet(m,[p,q,k,l,end],[(0,1,3),(0,3,2),(2,3,4)],c,FROND,[(0,0),(1,0),(0,.5),(1,.5),(.5,1)])
    first=next(i for i in range(len(m.rows)-1,-1,-1) if m.rows[i][0,0,10]!=FROND)+1
    for row in m.rows[first:]:
        row[:,:,6]=np.minimum(1.,np.linalg.norm(row[:,:,:3]-np.array(root),axis=2)/3.98)


def oasis(m):
    for x,z,h,lean in [(-12.24,-4.32,7.496,-.721),(-11.15,-7.388,5.979,1.234),
                       (12.773,-3.128,5.74,.914)]:
        palm(m,x,z,h,lean)
    for x,z in [(9.479,-2.164),(-11.583,2.419),(6.933,-2.214),(-3.29,-10.31)]:
        m.lathe(x,-.026,z,[(0,.317),(.15,.392),(.656,.584),(.695,.65),(.914,.638),(.948,.553),(.812,.51)],TEAL,POT,24)
        m.rod((x,.761,z),(x,.843,z),.543,'523120',PAINT,n=18)
        m.feet.append((x,z,.73))
        for i in range(24):
            d=radial(i*2.4)
            w=radial(i*2.4+1.57)*m.rand(.07,.164)
            p=V((x,.832,z))+d*.14
            end=p+d*(.96-i*.036)+UP*(.93+i*.048)*m.rand(.576,1.14)
            k=p.lerp(end,.56)+UP*.192
            sheet(m,[p,k+w,end,k-w,k+d*.063],[(0,1,4),(0,4,3),(4,1,2),(4,2,3)],
                  m.pick(['617433','466035','839347','3a6140']),PAINT)
    for j in range(236):
        x,z=m.rand(-15,15),m.rand(-12,10)
        if abs(x)<11.29 and z<4.17 or abs(x)<9.1 and z>2.6:continue
        if abs(x)>13.1 or z< -10.7:scale=1.82
        else:scale=.73
        r=scale*m.rand(.046,.251)
        m.ball(x,.016,z,r,r*.729,r*.813,m.pick(['b97b44','c08356','9d6841','dca36b']),STONE,7)
        if j%4:continue
        for i in range(14):
            d=radial(i*2.4)
            p=V((x,0,z))+d*r*.5
            a=p+d*.34*scale+UP*m.rand(.18,.49)*scale
            w=radial(i*2.4+1.571)*.032
            mid=p.lerp(a,.46)+UP*.097
            m.quad(p,mid+w,a,mid-w,m.pick(['a77a2b','cfac59','ad9133']),REED,True)


def tumble(m):
    # Branches reflect a dried plant's radial forks and the tangled outer cage.
    # Geometry lives next to the origin and all pieces use the same rolling frame.
    for j in range(38):
        h=(j+.5)/19-1
        d=radial(2.4*j)*sqrt(1-h*h)+UP*h
        u=d.orthogonal().normalized()
        v=d.cross(u)
        dye=m.pick(['7b461f','a37231','b3823e','915525'])
        p=d*.106
        for k in range(5):
            q=d*(.139+.086*k)+u*(.106*sin(k*.829+j))+v*.081*cos(k+j)
            m.rod(p,q,.016-k*.0019,dye,WEED,n=3)
            if k>1:
                tip=q+v*.171+u*.089
                m.rod(q,tip,.009,dye,WEED,.005,3)
                m.rod(tip,tip+u*.143-d*.092,.007,TAN,WEED,.004,3)
            p=q
    m.quad((-1,0,1),(1,0,1),(1,0,-1),(-1,0,-1),INK,SHADE)


def desert_floor(m):
    # The occupied rectangle is level. The dune apron overlaps the outer cells.
    # UV carries soft contact shadows.
    axis=np.r_[np.linspace(-31,-16,29)[:-1],np.linspace(-16,16,193),np.linspace(16,31,29)[1:]]
    x,z=np.meshgrid(axis,axis)
    d=np.maximum(np.abs(x)-15.31,np.abs(z)-12.71)
    w=np.clip(d/12,0,1)
    y=w*w*(3-2*w)*(.45+1.51*np.sin(x*.25+np.sin(z*.31))+.69*np.cos(z*.74+.224*x))
    occlusion=np.ones_like(x)
    for a,b,r in m.feet:
        dist=((x-a)**2+(z-b)**2)/r**2
        occlusion*=1-.498*np.exp(-dist*1.36)-.235*np.exp(-dist*.41)
    vert=np.stack([x,y,z],axis=-1).reshape(-1,3)
    ids=np.arange(x.size).reshape(x.shape)[:-1,:-1].ravel()[:,None]
    n=x.shape[1]
    m.mesh(vert,(ids+[0,n,n+1,0,n+1,1]).reshape(-1,3),SUN,SAND,
           np.stack([occlusion,w],axis=-1).reshape(-1,2))



def compose(m):
    m.feet=[]
    m.body=m.body[:0]
    station(m)
    canopy(m)
    furniture(m)
    basin(m)
    oasis(m)
    tumble(m)
    desert_floor(m)
    m.sheets=np.concatenate([a for a in m.rows if a[0,0,10]==SHADE])
    m.rows=[a for a in m.rows if a[0,0,10]!=SHADE]

