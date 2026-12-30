"""The reading room. Model the entire set, including its campus, at one scale."""
from math import sin, cos, pi, tau, sqrt
from mathutils import Vector
from .props import board, kumquat, move, pot, printed
from .model import PAINT, WOOD, METAL, LIGHT, CLOTH, STONE, GLASS, BARK, LEAF

# Study-only finishes. A printed face addresses one quarter of the paper atlas.
WALL, FLOOR, ENAMEL, PAPER, FOLIAGE, BRICK, WINDOW, SHADE, FRUIT, PAVING, TURF, BEAM = range(80, 92)
NUT, OAK, HONEY = '673a26', '925638', 'b87a47'
GILT, BRASS, IRON = 'e4b062', 'bd8339', '293638'
JADE, DARK, MILK, INK = '447969', '2b514d', 'f3e4c8', '25242b'
BOOKS = ['882e29','ad5940','a8783c','345756','303e52','594345','59714d','a53f2f','d5ad73']
DESKS = (-2.72, 4.97)
TOP = 1.66


def curve(m, points, r, dye, kind=METAL, n=7):
    for a,b in zip(points,points[1:]):
        m.rod(a,b,r,dye,kind,n=n)


def ring(m,x,y,z,r,w,dye,kind=METAL,n=48):
    curve(m,[(x+r*cos(i*tau/n),y+r*sin(i*tau/n),z) for i in range(n+1)],w,dye,kind,5)


def disk(m,x,y,z,r,d,dye,kind=METAL,n=40):
    m.rod((x,y,z-d*.5),(x,y,z+d*.5),r,dye,kind,n=n)


def campus_tree(m,x,z,h,r):
    # Curved trunk, primary forks and secondary shoots ending in leaf sprays.
    base=Vector((x,0,z))
    fork=base+Vector((m.rand(-.21,.21),h*.39,.085))
    m.rod(base,fork,.14,'574235',BARK,.079,9)
    for i in range(9):
        a=tau*i/9
        m.rod(base+Vector((.32*cos(a),.006,.32*sin(a))),base+Vector((0,.48,0)),.024,'594839',BARK,.088,5)
    for i in range(12):
        a=i*2.4
        lift=m.rand(.18,.48)
        span=(.6-lift)*2.08*r
        end=Vector((x+span*cos(a),h*(.42+lift),z+span*sin(a)))
        elbow=fork.lerp(end,.49)+Vector((.12,.33,0))
        m.rod(fork,elbow,.079,'493826',BARK,.054,6)
        m.rod(elbow,end,.058,'654b30',BARK,.027,6)
        for j in range(4):
            b=j*1.57+a
            tip=end+Vector((cos(b)*.36,m.rand(.04,.53),sin(b)*.39))
            m.rod(end,tip,.029,'513421',BARK,.009,5)
            for k in range(2):
                t=b+1.53*k
                across=Vector((cos(t),m.rand(-.34,.34),sin(t)))*m.rand(.29,.58)
                up=Vector((m.rand(-.35,.35),m.rand(.34,.51),m.rand(-.4,.4)))
                c=tip+up*.19
                m.quad(c-across-up,c+across-up,c+across+up,c-across+up,
                       m.pick(['4b7135','7d963f','405c33','799839','436f39']),LEAF,True)
            if z>-12 or 0<x<16:
                for k in range(6):
                    angle=b+k*2.4
                    leaf=Vector((cos(angle),m.rand(-.61,.83),sin(angle)))*m.rand(.26,.49)
                    m.leaf(tip,tip+leaf,.102,m.pick(['6d8737','87a641','486635','587438']),FOLIAGE)


def campus(m):
    # Continuous soil below every building, tree and curb, from the wall to the horizon.
    m.box(0,-.43,-19.95,62,.86,22.1,'6e893e',TURF)
    m.box(0,.012,-13.46,62,.024,4.02,'495256',PAVING)
    for z in [-11.39,-15.53]:
        m.box(0,.07,z,62,.14,.17,'b7b09e',STONE)
    for x in range(-29,31,3):
        m.box(x,.03,-13.46,1.66,.01,.077,'e7deb9')
    for i in range(9):
        m.box(7.15,.031,-11.88-.39*i,1.92,.01,.212,'e4e1d0')
    for z in [-10.6,-16.36]:
        m.box(0,.063,z,62,.121,1.36,'baa890',PAVING)
    # Secondary skyline with recessed glazed strips, roof parapets, and floor bands.
    for i in range(12):
        x=-27.5+5*i
        h=[8,9,7,10,8,6,4.21,3.82,5.31,4.84,7.75,10][i]
        z=-27+m.rand(-.9,.9)
        m.box(x,h/2,z,4.53,h,4.35,m.pick(['b6c1c1','99a9b6','cdc6b8','b6b4a4']),WALL)
        m.box(x,h+.17,z,4.73,.22,4.51,'9a9992',STONE)
        m.box(x+.65,h+.47,z,1.49,.61,1.98,'8d9496',METAL)
        for j in range(int(h/1.29)):
            y=h-.76-1.29*j
            m.box(x,y,z+2.181,4.54,.82,.035,'506376',WINDOW)
            m.box(x,y-.49,z+2.24,4.67,.093,.29,'b6b7ab',STONE)
        for j in range(7):
            m.box(x-2.1+.7*j,h*.5,z+2.21,.068,h,.09,'b6b7ae',METAL)
    # Red-brick teaching blocks on either side of the entrance.
    for x,w,h in [(-13,12,7.1),(-1,10,4.25),(14.4,12,3.83),(24,6,6.16)]:
        m.box(x,h/2,-21.5,w,h,5.24,'ac6040',BRICK)
        for y in [.27,h-.19,h+.08]:
            m.box(x,y,-21.5,w+.31,.19,5.55,'e0c59e',STONE)
        for j in range(int(w/2)):
            u=x-w/2+1+j*2
            floors=2 if h<5 else 3
            for k in range(floors):
                y=(.5+k)*(h-.42)/floors+.11
                m.box(u,y,-18.85,1.26,1.22,.11,'395366',WINDOW)
                m.box(u,y+.735,-18.746,1.53,.089,.286,'c59f7b',STONE)
                m.box(u,y-.689,-18.722,1.56,.129,.312,'ecd3af',STONE)
                for s in [-1,1]:
                    m.box(u+s*.645,y,-18.755,.084,1.36,.18,MILK,STONE)
                    m.box(u,y+s*.654,-18.75,1.47,.117,.24,'ecd3af',STONE)
                m.box(u,y,-18.783,.047,1.24,.062,'d3c7a8')
                m.box(u,y+.22,-18.78,1.27,.048,.062,'d3c7a8')
        for side in [-1,1]:
            y0=h+.24
            a,b=x-w/2-.25,x+w/2+.25
            z=-21.5+side*2.92
            m.quad((a,y0,z),(b,y0,z),(b,h+1.03,-21.5),(a,h+1.03,-21.5),'6a3830',WOOD,True)
            m.box(x,y0,z,w+.51,.17,.21,'4b3631',METAL)
            for u in [a+.37,b-.37]:
                m.rod((u,0,z-.14*side),(u,y0,z-.14*side),.082,'5b5244')
            u=x+side*w/2
            m.mesh([(u,h,-24.21),(u,h,-18.79),(u,h+1.03,-21.5)],[(0,1,2),(2,1,0)],'ac6040',BRICK)
        m.box(x,h+1.03,-21.5,w+.56,.18,.27,'5f3930',STONE)
        # Raised roof seams, eave brackets and a capped chimney.
        for j in range(int(w*2)+1):
            u=x-w/2+j*.5
            m.rod((u,h+.27,-18.59),(u,h+1.068,-21.5),.024,'925244',WOOD,n=5)
            if j%2==0:
                m.box(u,h-.025,-18.732,.122,.23,.38,'d2b08b',STONE)
        u=x-w*.27
        m.box(u,h+1.012,-21,.691,1.06,.738,'ac6040',BRICK)
        m.box(u,h+1.568,-21,.84,.158,.899,'d3bda1',STONE)
    m.box(6.19,.045,-20.8,3.84,.09,7.66,'b49a7c',PAVING)
    for x in [-15,-9,-4,.28,4.65,12.7,16.55,19.2]:
        campus_tree(m,x,m.rand(-18.03,-17.36),m.rand(4.78,6.43),m.rand(1.8,2.52))
    first=len(m.rows)
    for x,h in [(-8.53,4.75),(1.74,5.87),(10.81,5.33)]:
        # Plant in a tree well on the soil strip, clear of the window reveal.
        campus_tree(m,x,-9.67,h,1.51)
    for a in m.rows[first:]:
        a[:,:,2]=a[:,:,2].clip(max=-9.24)
    for x in [-11,-3.83,5.32,12.89,20]:
        m.lathe(x,.13,-15.98,[(0,.171),(.24,.17),(.31,.1),(.62,.076),(3.14,.047),(3.27,.18),(3.32,.13)],IRON,METAL)
        m.ball(x,3.48,-15.98,.179,.221,.179,'fed680',GLASS)
        m.lathe(x,3.62,-15.98,[(0,.23),(.13,.065),(.22,0)],IRON,METAL)
    for i in range(105):
        x=m.rand(-18,23)
        z=m.pick([-18.31,-9.8])
        m.spray(x,-.079,z,.812,m.rand(.51,1.04),'576838',LEAF)


def shell(m):
    # Section cut at the front. Sill and exterior masonry share the same opening.
    m.box(-.6,-.51,1.04,24.8,1,19.94,NUT,WOOD)
    m.box(-.6,-.055,1.04,24.8,.11,19.94,'a97248',FLOOR)
    for x,w,y,h in [(-5.75,14.5,4.2,8.4),(11,1.6,4.2,8.4),(5.85,8.7,1.51,3.02),(5.85,8.7,7.81,1.18)]:
        m.box(x,y,-8.6,w,h,.6,'e7d6b5',WALL)
        m.box(x,y,-8.921,w,h,.047,'ad6345',BRICK)
    for y in [.28,2.88,7.46,8.26]:
        m.box(-.6,y,-8.98,24.91,.156,.21,'e2c39f',STONE)
    for x in [-12.84,-9.4,-1.77,1.24,10.57,11.63]:
        m.box(x,4.14,-8.991,.31,8.27,.251,'c49472',BRICK)
        for y in [.4,7.91]:
            m.box(x,y,-9.046,.42,.31,.32,'d6b99b',STONE)
    # Break up the blind exterior elevation with paired frames and drip rails.
    for x in [-7.27,-3.95]:
        m.box(x,5.1,-8.97,2.21,4,.11,'354a5b',WINDOW)
        for i in [-1,0,1]:
            m.box(x+i*1.1,5.1,-9.11,.115,4.21,.22,MILK,STONE)
            m.box(x,5.1+i*2,-9.11,2.32,.13,.21,MILK,STONE)
    for x in [-12.97,11.74]:
        m.box(x,4.2,1.35,.39,8.4,19.3,'dfcfae',WALL)
    # Inset lacquered panels and mouldings on the three walls.
    for s in [-1,0,1]:
        def panel(t,y,d,w,h,r,c=JADE,k=WOOD):
            if not s:
                m.box(t,y,-8.297+d,w,h,r,c,k)
            else:
                m.box((-12.76 if s<0 else 11.53)-s*d,y,t,r,h,w,c,k)
        start,end = (-8.28,11) if s else (-12.75,11.53)
        count = 12 if s else 15
        step = (end-start)/count
        panel((start+end)/2,1.13,.02,end-start,2.26,.05,DARK)
        for i in range(count):
            x = start+step*(i+.5)
            panel(x,1.19,.067,step-.27,1.63,.056,JADE)
            for sign in [-1,1]:
                panel(x+sign*(step/2-.132),1.19,.092,.051,1.72,.054,'537264')
                panel(x,1.19+sign*.844,.091,step-.214,.052,.051,'526f61')
        for y,d,h,r,c in [(.14,.086,.28,.177,NUT),(.294,.11,.059,.16,OAK),(2.124,.083,.139,.137,DARK),
                            (2.21,.12,.06,.18,BRASS),(2.28,.125,.105,.222,NUT),(2.36,.15,.053,.23,OAK),
                            (7.91,.1,.087,.154,OAK),(8.078,.145,.24,.283,NUT),(8.28,.23,.16,.46,OAK)]:
            panel((start+end)/2,y,d,end-start,h,r,c)
    m.quad((-13,8.4,-8.6),(11.8,8.4,-8.6),(11.8,8.4,11),(-13,8.4,11),'ded3b8',WALL)
    for z in [-7.84,-3.54,1,5.3,10.78]:
        m.box(-.62,8.29,z,24.46,.21,.39,NUT,BEAM)
        m.box(-.62,8.161,z,24.46,.053,.32,OAK,BEAM)
    # Sash window with two channels, a brass lock and tilted Venetian slats.
    for w,h,z,col,d in [(8.82,4.32,-8.27,NUT,.225),(8.6,4.11,-8.47,OAK,.13),(8.43,3.98,-8.67,HONEY,.087)]:
        m.frame(5.85,5.12,z,w,h,col,d)
    for x in [1.65,5.85,10.05]:
        m.box(x,5.11,-8.46,.11,4.02,.164,OAK,WOOD)
        m.box(x,5.11,-8.37,.055,4.02,.027,HONEY,WOOD)
    m.box(5.85,5.11,-8.45,8.44,.103,.213,OAK,WOOD)
    m.box(5.85,5.12,-8.29,.24,.29,.094,BRASS,METAL)
    m.rod((5.85,5.11,-8.19),(6.09,5.14,-8.19),.032,GILT)
    for y,w,h,d,c in [(2.88,8.94,.21,.82,NUT),(3.043,9.35,.158,1.21,OAK),(7.31,9.27,.213,.97,NUT),(7.471,9.46,.117,1.09,OAK)]:
        board(m,5.85,y,-8.37,w,h,d,c)
    for i in range(6):
        y=7.124-i*.109
        m.quad((1.69,y,-8.31),(10.01,y,-8.31),(10.01,y-.063,-8.023),(1.69,y-.063,-8.023),OAK,WOOD,True)
        m.box(5.85,y-.064,-8,8.32,.021,.051,HONEY,WOOD)
    for x in [2.74,8.96,10.35]:
        m.rod((x,7.27,-7.98),(x,4.63 if x>10 else 6.43,-7.98),.019,'d3bb89',CLOTH)
    m.lathe(10.35,4.42,-7.98,[(0,.054),(.057,.082),(.21,.029)],NUT,WOOD)
    for x in [-6.2,5.55]:
        m.pendant(x,6.87,-3.54,8.3,.627,DARK)
    # Cast-iron heater grille.
    board(m,-9.46,.022,1.04,2.81,.04,1.02,IRON,METAL)
    for j in range(21):
        m.box(-10.71+j*.125,.058,1.04,.043,.044,.876,'957758',METAL)
    for s in [-1,1]:
        m.box(-9.46,.061,1.04+s*.449,2.76,.043,.062,BRASS,METAL)
        m.box(-9.46+s*1.34,.061,1.04,.059,.044,.917,BRASS,METAL)


def book(m,x,y,z,w,h,d,col):
    # recessed page block, cloth spine, foil bands and title panel
    m.box(x,y+h*.5,z,w-.037,h-.053,d-.047,'d9bf94',CLOTH)
    for sign in [-1,1]:
        m.box(x+sign*(w/2-.012),y+h*.5,z,.022,h,d,col,CLOTH)
    m.box(x,y+h*.5,z+d*.5,w,h,.048,col,CLOTH)
    for level in [.078,.148,h-.106]:
        m.box(x,y+level,z+d*.5+.028,w*.96,.021,.014,GILT,METAL)
    m.box(x,y+.642*h,z+d*.5+.029,w*.87,.24, .019,'49332a')
    for i in range(3):
        m.box(x,y+.642*h+(i-1)*.056,z+d*.5+.044,w*m.rand(.36,.73),.017,.008,'f0c98b')


def stack(m,x,y,z,w,colors):
    for i,c in enumerate(colors):
        h=.132+.036*(i%3)
        d=w*.68
        a=.093*sin(i*4.73+x)
        m.box(x,y+h*.5,z,w-.034,h-.032,d-.023,'edd8b3',CLOTH,a)
        for dy in [.011,h-.011]:
            m.box(x,y+dy,z,w,.022,d,c,CLOTH,a)
        m.box(x+sin(a)*d*.5,y+h*.5,z+cos(a)*d*.5,w,h,.042,c,CLOTH,a)
        for s in [-1,1]:
            u=s*w*.39
            m.box(x+sin(a)*(d*.5+.024)+u*cos(a),y+h*.5,z+cos(a)*(d*.5+.024)-u*sin(a),.035,h*.91,.009,GILT,METAL,a)
        y+=h
    return y


def library(m):
    x=-10.43
    m.box(x,3.04,-7.948,2.89,5.84,.1,'40251e',WOOD)
    for s in [-1,1]:
        m.box(x+s*1.409,2.96,-7.416,.181,5.88,1.22,NUT,WOOD)
        for u,col,w in [(0,OAK,.176),(.051,HONEY,.043),(-.051,HONEY,.043)]:
            m.box(x+s*(1.41+u),3.05,-6.787,w,5.61,.07,col,WOOD)
        for z in [-7.88,-6.98]:
            m.lathe(x+1.334*s,0,z,[(0,.119),(.09,.15),(.21,.17)],NUT,WOOD)
    for y,h,w,d,col in [(.254,.181,3.19,1.34,NUT),(.378,.074,3.06,1.27,OAK),(5.89,.107,3.11,1.31,OAK),
                         (6.04,.2,3.23,1.41,NUT),(6.18,.086,3.36,1.51,OAK)]:
        board(m,x,y,-7.4,w,h,d,col)
    for j in range(4):
        base=.51+j*1.337
        m.box(x,base-.057,-7.43,2.72,.114,1.17,NUT,WOOD)
        m.box(x,base-.069,-6.83,2.73,.039,.032,HONEY,WOOD)
        start=x-1.29
        if j in (1,3):
            stack(m,start+.511,base,-7.251,.938,BOOKS[2:6])
            start+=1.043
        end=x+1.274
        if j==2:
            end-=.84
            for i in range(2):
                y=base+.215+.456*i
                m.box(x+.884,y,-7.312,.78,.434,.821,'a97e59',CLOTH)
                m.frame(x+.884,y,-6.889,.44,.19,BRASS,.027,METAL)
                m.box(x+.884,y,-6.873,.394,.156,.018,MILK)
                m.box(x+.884,y,-6.859,.246,.034,.014,INK)
        while end-start>.131:
            w=min(m.rand(.122,.298),end-start)
            book(m,start+w/2,base,-7.366+m.rand(-.05,.05),w-.016,m.rand(.804,1.174),m.rand(.642,.83),m.pick(BOOKS))
            start+=w
    stack(m,x+.611,6.223,-7.439,1.24,BOOKS[3:6])


def houseplant(m,x,y,z,s,col,trail=False):
    pot(m,x,y,z,s,col)
    for j in range(12):
        a=j*2.4
        length=s*m.rand(.59,1.18)
        reach=s*m.rand(.25,.68)
        start=Vector((x,y+.641*s,z))
        for i in range(1,6):
            t=i*.2
            p=Vector((x+cos(a)*reach*t,y+.64*s+length*t*(1.47-t*(2.4 if trail and j%3 else .75)),z+sin(a)*reach*t))
            m.rod(start,p,.015*s,'506731',BARK,n=4)
            for d in [-1,1]:
                l=Vector((cos(a+d*.92),.31-t*.52,sin(a+d*.92)))*s*m.rand(.21,.41)
                m.leaf(p,p+l,.097*s,m.pick(['38603d','517438','8b993c','325745','728d47']))
            start=p


def wall_art(m):
    # Mount each print flush against the side plaster, facing the desks.
    for s,wall,z,index in [(-1,-12.775,-3.67,7),(1,11.545,-4.57,12),(1,11.545,-1.15,14)]:
        first=len(m.rows)
        m.box(0,5.04,.071,2.72,3.01,.127,MILK)
        m.frame(0,5.04,.159,2.8,3.11,OAK,.128)
        m.frame(0,5.04,.157,2.62,2.93,BRASS,.034,METAL)
        printed(m,0,5.04,.141,2.26,2.55,index)
        for mesh in m.rows[first:]:
            mesh[:,:,0],mesh[:,:,2]=wall-s*mesh[:,:,2],z+s*mesh[:,:,0]


def notices_and_clock(m):
    x,y=-4.74,5.113
    m.box(x,y,-8.207,6.09,3.32,.126,'c68b58',STONE)
    for w,h,c,r,z in [(6.12,3.39,NUT,.151,-8.086),(5.93,3.2,HONEY,.078,-8.045),(6.31,3.58,OAK,.087,-8.098)]:
        m.frame(x,y,z,w,h,c,r)
    for j,(dx,dy,w,h) in enumerate([(-1.98,.14,1.45,2.1),(-.19,.551,1.53,1.72),
                                 (1.78,.842,1.67,1.05),(1.77,-.652,1.56,1.47),
                                 (-.19,-.921,1.31,.74),(-1.4,-.955,.817,.675)]):
        z=-8.118+j*.024
        m.box(x+dx,y+dy,z,w,h,.014,'e1d2bc')
        printed(m,x+dx,y+dy,z+.011,w,h,j)
        m.ball(x+dx,y+dy+h*.433,z+.047,.051,.051,.043,['9d301e','315456',BRASS][j%3],METAL,8)
    # Regulator case with an enamel dial, raised bezel and working pendulum.
    x,y=-.126,6.114
    m.box(x,5.132,-8.003,1.537,4.124,.534,NUT,WOOD)
    for y0,w,d in [(3.03,1.67,.18),(3.181,1.81,.119),(5.311,1.69,.107),(7.184,1.79,.161),(7.312,1.92,.083)]:
        board(m,x,y0,-7.992,w,d,.728,OAK if d<.15 else NUT)
    for s in [-1,1]:
        m.lathe(x+s*.692,3.207,-7.719,[(0,.111),(.143,.106),(.276,.072),(3.62,.072),(3.81,.113),(3.92,.112)],OAK,WOOD)
    for r,z,c in [(.716,-7.721,OAK),(.671,-7.64,BRASS),(.612,-7.601,MILK)]:
        disk(m,x,y,z,r,.087,c,METAL,56)
    printed(m,x,y,-7.55,1.216,1.216,6)
    ring(m,x,y,-7.53,.624,.031,GILT)
    for part,h,w,z in [(15,.342,.036,-7.514),(16,.481,.021,-7.479)]:
        first=len(m.rows)
        m.rod((x,y-.097,z),(x,y+h,z),w,INK,METAL,.009,7)
        disk(m,x,y+h*.74,z,w*1.42,.03,INK,METAL,12)
        move(m,first,(x,y,z),part)
    disk(m,x,y,-7.421,.066,.066,BRASS)
    m.box(x,4.242,-7.721,1.041,1.772,.106,'141c22')
    m.frame(x,4.242,-7.628,1.115,1.889,BRASS,.044,METAL)
    first=len(m.rows)
    m.rod((x,5.21,-7.596),(x,3.879,-7.596),.028,BRASS)
    disk(m,x,3.889,-7.579,.238,.06,GILT)
    disk(m,x,3.889,-7.534,.203,.041,BRASS)
    m.ball(x,3.889,-7.494,.158,.158,.052,'ecc074',METAL,16)
    move(m,first,(x,5.21,-7.59),8)


def desk(m,x):
    z=-.311
    board(m,x,1.579,z,7.08,.162,3.11,'ac7147',b=.033,radius=.121)
    board(m,x,1.458,z,6.979,.088,3.01,NUT)
    for s in [-1,1]:
        m.box(x+s*3.122,1.249,z,.157,.386,2.579,OAK,WOOD)
        m.box(x,1.238,z+s*1.287,6.36,.41,.126,NUT,WOOD)
        for t in [-1,1]:
            u,v=x+s*3.12,z+1.255*t
            m.lathe(u,0,v,[(0,.099),(.09,.111),(.16,.094),(.89,.131),(.96,.154),
                            (1.02,.153),(1.05,.123),(1.12,.173),(1.419,.173)],NUT,WOOD,16)
            for y,r in [(.063,.112),(.95,.158),(1.118,.175)]:
                m.lathe(u,y,v,[(0,r),(.036,r)],BRASS,METAL)
        u=x+s*1.478
        board(m,u,1.239,1.097,2.899,.344,.145,OAK,b=.023)
        m.frame(u,1.239,1.178,2.733,.252,NUT,.026)
        m.box(u,1.239,1.196,.396,.148,.038,BRASS,METAL)
        disk(m,u,1.235,1.223,.038,.02,INK,n=8)
        for a in [-1,1]:
            disk(m,u+a*.313,1.241,1.215,.078,.078,BRASS,n=12)
        curve(m,[(u-.316,1.234,1.239),(u-.22,1.16,1.336),(u+.22,1.16,1.336),(u+.316,1.234,1.239)],.026,GILT)
    # Steam-bent back and slats, saddle seat in dark green leather.
    z=-2.507
    board(m,x,.938,z,1.962,.161,1.658,OAK,radius=.251)
    board(m,x,1.058,z,1.824,.126,1.51,'3e5e50',CLOTH,b=.047,radius=.24)
    for s in [-1,1]:
        for t in [-1,1]:
            m.rod((x+.82*s,0,z+.663*t),(x+.711*s,.929,z+.561*t),.065,NUT,WOOD,.094)
        m.rod((x+.711*s,.871,z-.61),(x+.846*s,2.986,z-.856),.082,OAK,WOOD)
        m.ball(x+.846*s,2.988,z-.856,.086,.089,.086,OAK,WOOD)
        m.rod((x+s*.784,.37,z-.632),(x+s*.784,.37,z+.612),.044,NUT,WOOD)
    for j in range(-3,4):
        u=j*.203
        m.rod((x+u,1,z-.71),(x+u,2.888,z-.98+u*u*.17),.041,OAK,WOOD,.054,8)
    for y,h in [(1.89,.083),(2.723,.239),(2.917,.084)]:
        for i in range(14):
            u=(i-6.5)*.122
            m.box(x+u,y-u*u*.058,z-.98+u*u*.173,.131,h,.162,OAK if h>.13 else NUT,WOOD,-u*.343)


def open_volume(m,x,z,w,index):
    board(m,x,1.691,z,2*w+.073,.059,w*1.274,'672720' if index==8 else DARK,CLOTH,b=.013)
    for sign in [-1,1]:
        def page(k,t,depth):
            u=k/12
            lift=.067+.111*sin(u*pi*.86)+.049*u
            return (x+sign*u*w,1.726+lift*depth,z+(t-.5)*w*1.207)
        for i in range(12):
            for j in range(4):
                for t in [0,1]:
                    m.quad(page(i,t,j/4),page(i+1,t,j/4),page(i+1,t,(j+1)/4),page(i,t,(j+1)/4),
                           ['caad80','f7e3b5','e2c59a','f1dbb6'][j],PAINT,True)
            def uv(k,t):
                return (((index+(sign>0))%4+(.5+sign*(k/12-.5)))*.25, (index//4+t)*.25)
            f=[(i,0),(i+1,0),(i+1,1),(i,1)]
            m.mesh([page(k,t,1.) for k,t in f],[[0,2,1],[0,3,2]] if sign>0 else [[0,1,2],[0,2,3]],
                   MILK,PAPER,[uv(k,t) for k,t in f])
        m.quad(page(12,0,0),page(12,1,0),page(12,1,1),page(12,0,1),'e3cda1',CLOTH,True)
    m.box(x,1.798,z+.047*w,.034,.017,w*1.301,'a92018',CLOTH)
    m.rod((x,1.798,z+w*.697),(x+.046,1.69,z+w*.82),.023,'9f2020',CLOTH,n=5)


def banker(m):
    x,z=-.928,-.712
    m.lathe(x,TOP,z,[(0,.411),(.032,.444),(.073,.433),(.108,.322),(.138,.314),(.191,.164),
                     (.249,.095),(.296,.078),(.611,.065),(.66,.119),(.717,.085)],BRASS,METAL,40)
    for s in [-1,1]:
        curve(m,[(x,2.225,z),(x+s*.763,2.225,z),(x+s*.918,2.276,z),
                 (x+s*.976,2.36,z),(x+s*.976,2.884,z)],.046,BRASS,n=12)
        m.rod((x+s*.787,2.9,z),(x+s*1.056,2.9,z),.082,GILT,n=16)
    for i in range(28):
        def at(j,t):
            a=j*pi/28
            return (x+t*.878,2.683+.563*sin(a),z+.456*cos(a))
        a,b,c,d=at(i,-1),at(i,1),at(i+1,1),at(i+1,-1)
        m.quad(a,b,c,d,'137048',SHADE,True)
        for s in [-1,1]:
            m.mesh([at(i,s),at(i+1,s),(x+s*.878,2.683,z)],[(0,1,2),(2,1,0)],'135d3c',SHADE)
    for s in [-1,1]:
        m.rod(at(0,s),at(28,s),.027,GILT)
        m.rod((x-.88,2.68,z+s*.456),(x+.88,2.68,z+s*.456),.024,'baf0aa',ENAMEL)
    m.ball(x,2.681,z,.59,.102,.17,'ffda7f',LIGHT,16)
    for j in range(14):
        m.ball(x+.611,2.685-.038*j,z+.219,.019,.024,.019,GILT,METAL,6)
    m.ball(x+.611,2.13,z+.219,.047,.092,.047,BRASS,METAL)


def accessories(m):
    open_volume(m,-4.175,.189,1.027,8)
    open_volume(m,6.89,.167,1.061,10)
    banker(m)
    stack(m,3.081,TOP,-.513,1.578,BOOKS[:4])
    for x,z in [(-5.679,-1.137),(1.968,-1.23)]:
        m.lathe(x,TOP,z,[(0,.172),(.042,.188),(.43,.184),(.464,.202),(.487,.199),(.48,.165),(.36,.15)],OAK,WOOD)
        for y in [1.72,2.079]:
            m.lathe(x,y,z,[(0,.194),(.028,.194)],GILT,METAL)
        for i in range(10):
            a=i*2.4
            tip=(x+.224*cos(a),m.rand(2.314,2.63),z+.224*sin(a))
            m.rod((x+.037*cos(a),1.921,z+.037*sin(a)),tip,.025,m.pick([INK,'a43429','fbaf32',JADE]),PAINT,n=6)
            m.rod(tip,(tip[0],tip[1]+.096,tip[2]),.026,'ecc68d',PAINT,.003,6)
    for x,z,c in [(-2.543,-.526,'eee1c0'),(4.418,-.13,'207370')]:
        m.lathe(x,TOP,z,[(0,.136),(.038,.186),(.353,.22),(.394,.218),(.399,.195),(.302,.19)],c,ENAMEL,28)
        m.rod((x,1.978,z),(x,1.99,z),.198,'482818',ENAMEL,n=26)
        curve(m,[(x+.155+.181*sin(j*pi/16),1.873+.131*cos(j*pi/16),z) for j in range(17)],.033,c,ENAMEL)
    x,z=5.177,-1.018
    m.lathe(x,TOP,z,[(0,.219),(.09,.25),(.84,.25),(.928,.204),(1,.168)],'913531',ENAMEL,28)
    m.lathe(x,2.544,z,[(0,.233),(.054,.226),(.063,.19),(.131,.194)],GILT,METAL,28)
    m.lathe(x,2.649,z,[(0,.206),(.239,.212),(.266,.19),(.266,0)],IRON,METAL,24)
    # Fountain pen with a nib and a brass cap band.
    m.rod((5.78,1.695,.74),(5.342,1.696,-.014),.032,INK,n=10)
    m.rod((5.78,1.695,.74),(5.659,1.696,.532),.037,BRASS,n=10)
    m.rod((5.342,1.696,-.014),(5.287,1.692,-.109),.028,GILT,METAL,.004,8)
    # Wire wastebasket and saddle leather satchel.
    x,z=-.626,.254
    m.lathe(x,.025,z,[(0,.27),(.071,.28),(.089,0)],IRON,METAL)
    for y in [.168,.361,.59,.754]:
        r=.276+y*.139
        m.lathe(x,y,z,[(0,r),(.032,r+.01)],IRON,METAL)
    for i in range(24):
        a=tau*i/24
        m.rod((x+.269*cos(a),.071,z+.269*sin(a)),(x+.38*cos(a+.19),.78,z+.38*sin(a+.19)),.013,IRON,n=4)
    for i in range(11):
        m.ball(x+m.rand(-.16,.16),m.rand(.18,.729),z+m.rand(-.16,.16),.16,.161,.14,'e8dbba',CLOTH,6)
    x,z=5.463,.161
    board(m,x,.422,z,1.234,.828,.548,'723923',CLOTH,b=.063,radius=.115)
    curve(m,[(x-.25,.788,z),(x-.22,.964,z),(x+.22,.964,z),(x+.25,.788,z)],.038,NUT,WOOD)
    board(m,x,.633,z+.259,1.247,.449,.102,'9f4f28',CLOTH,b=.031)
    for s in [-1,1]:
        u=x+s*.377
        m.box(u,.471,z+.327,.107,.702,.036,NUT,CLOTH)
        m.frame(u,.36,z+.352,.137,.14,GILT,.022,METAL)
        for j in range(3):
            disk(m,u,.441+.071*j,z+.351,.013,.016,IRON,n=6)


def fan(m):
    x,z=9.92,1.39
    y=2.953
    paint='326663'
    m.lathe(x,0,z,[(0,.619),(.045,.752),(.1,.752),(.168,.603),(.21,.284),(.27,.201),
                    (.35,.138),(1.379,.114),(1.47,.156),(1.973,.14),(2,.089)],paint,ENAMEL,36)
    m.lathe(x,.061,z,[(0,.759),(.021,.757)],BRASS,METAL,36)
    m.rod((x,1.79,z),(x,y,z),.066,'c5c7ac')
    for j in range(3):
        disk(m,x,1.517+.127*j,z+.153,.039,.062,[BRASS,MILK,'9b4023'][j],n=10)
    pivot=(x,y,z)
    first=len(m.rows)
    disk(m,x,y,z-.416,.321,.64,paint,ENAMEL,32)
    m.ball(x,y,z-.691,.313,.313,.247,paint,ENAMEL,16)
    m.rod((x,y+.294,z-.6),(x,y+.402,z-.6),.051,IRON)
    for i in range(4):
        ring(m,x,y,z-.676+i*.061,.322,.014,IRON,n=20)
    for r,d,w in [(1.064,.042,.031),(1.054,-.036,.022),(.878,.206,.013),(.557,.31,.013),(.235,.379,.017)]:
        ring(m,x,y,z+d,r,w,'7c9181' if w<.02 else BRASS,n=44)
    for i in range(28):
        a=tau*i/28
        def pt(r,d):
            return (x+r*cos(a),y+r*sin(a),z+d)
        curve(m,[pt(.171,.383),pt(.561,.313),pt(.877,.21),pt(1.06,.043)],.011,'869481',METAL,4)
        if i%2==0:
            curve(m,[pt(1.06,.042),pt(1.053,-.062),pt(.28,-.358)],.014,IRON,METAL,4)
    disk(m,x,y,z+.391,.189,.071,paint,ENAMEL,28)
    disk(m,x,y,z+.438,.129,.036,GILT,n=20)
    move(m,first,pivot,17)
    first=len(m.rows)
    for i in range(4):
        def pt(t,s):
            a=i*pi/2+.68*t+s*(.251+.22*(1-t))
            r=.165+t*.783-.139*s*s*t*t
            return (x+r*cos(a),y+r*sin(a),z+.111*s*t)
        for j in range(8):
            for k in range(5):
                a,b=j/8,k*.4-1
                m.quad(pt(a,b),pt(a+.125,b),pt(a+.125,b+.4),pt(a,b+.4),'53847a',ENAMEL,True)
    disk(m,x,y,z+.049,.209,.189,BRASS,n=24)
    move(m,first,pivot,18)


def compose(m):
    # Detailed modes use a self-contained room. Never slice old boxes across a
    # wall plane: that used to leave stray window faces and stump fragments.
    m.body=m.body[:0]
    shell(m)
    campus(m)
    library(m)
    notices_and_clock(m)
    wall_art(m)
    for x in DESKS:
        desk(m,x)
    accessories(m)
    fan(m)
    houseplant(m,-11.056,6.223,-7.38,.618,'537571',True)
    houseplant(m,-8.286,0,-6.37,1.437,'ab593b')
    houseplant(m,9.78,0,-5.741,1.56,'4a7768')
    for x,s,c in [(2.26,.59,'af5b36'),(3.04,.46,MILK),(9.346,.653,'277672')]:
        houseplant(m,x,3.122,-8.02,s,c,True)
    kumquat(m,-8.18,0,-1.2)
