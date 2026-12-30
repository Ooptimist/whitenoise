"""Twenty-four hour coin wash, looking through a glazed shopfront towards the cafe."""
from math import cos, sin, pi, tau
from mathutils import Vector
import numpy as np
from .model import PAINT, WOOD, METAL, LIGHT, CLOTH, STONE, GLASS, LEAF, BARK
from .props import board, printed, move
from .study import houseplant
from .train import disc, path, plaque, rim, upholstered, rounded

WALL, FLOOR, ENAMEL, PAPER, FOLIAGE, BRICK, WINDOW, ROAD, CHROME, LINER, CEILING, RUBBER, SKYLINE = range(80,93)
INK, JADE, SEA, MILK, CHERRY = '15252b','155552','70b5ac','f6e9cf','b63a29'
BRASS, STEEL, OAK, WALNUT = 'd0964b','abb8b6','b17341','68371e'
FABRICS = ['236579','f0d4ac','cb6240','679f99','293c59','dfa039','eee3ce']
CENTRES = (-1.80,1.55,4.90)


def shop(m,x,z,w,h,index):
    finish=['985745','ceb693','717d77','b87e59'][index%4]
    m.box(x,h/2,z-2.4,w,h,4.8,finish,BRICK)
    for y,d in [(h,.29),(h-.32,.093),(3.42,.24)]:
        m.box(x,y,z-2.33,w+.12,d,5.31,'aea08d',STONE)
    m.box(x+.43,h+.49,z-2,w*.4,.83,1.89,'817d72',STONE)
    for j in range(int((h-3.48)/2.3)):
        y=4.74+2.3*j
        for i in range(3):
            a=x+(i-1)*w*.293
            m.box(a,y,z+.038,w*.21,1.62,.1,INK)
            for s in [-1,1]:
                m.box(a+s*w*.049,y,z+.099,w*.088,1.46,.04,'446075',WINDOW)
            m.box(a,y+.31,z+.14,w*.216,.061,.095,'504035')
            m.box(a,y-.837,z+.15,w*.23,.123,.35,'cec2af',STONE)
            if j==0:
                m.box(a,y-.56,z+.37,w*.227,.05,.07,INK)
                for k in range(7):
                    m.box(a+(k-3)*w*.036,y-.716,z+.37,.021,.28,.034,INK)
    c=[JADE,'782d25','1d3845','594738'][index%4]
    m.box(x,1.58,z+.09,w-.21,3.16,.18,c,WOOD)
    for i in range(5):
        a=x+(i-2)*w*.183
        m.box(a,1.36,z+.19,w*.166,1.98,.08,'ffa452',GLASS)
        m.box(a,1.89,z+.26,w*.17,.07,.073,c)
        m.box(a,.77,z+.26,w*.17,.07,.073,c)
        for k in range(4):
            m.box(a+(k-1.5)*.19,.93,z+.27,.128,m.rand(.2,.39),.08,m.pick([INK,WALNUT,BRASS]))
    printed(m,x,2.99,z+.21,3.91,.63,9+index%2)
    for i in range(19):
        a=x+w*((i+.5)/19-.5)
        dye=MILK if i%2 else c
        m.quad((a-w/38,2.21,z+1.1),(a+w/38,2.21,z+1.1),
               (a+w/38,2.68,z+.18),(a-w/38,2.68,z+.18),dye,CLOTH,True)
        m.box(a,2.12,z+1.1,w/19,.19,.052,dye,CLOTH)
    for s in (-1,1):
        m.box(x+s*w*.46,1.34,z+.27,.19,2.66,.2,c)
        m.box(x+s*w*.42,1.79,z+.46,.14,.42,.21,'ffb24a',LIGHT)


def plane_tree(m,x,z,h,r):
    # Different forks along a tapered, irregular leader. All twigs start on wood.
    def spray(tip,spread):
        palette=['38572f','749141','395f32','80943b','4d7137']
        for k in range(4):
            a=k*2.4+m.rand(-.31,.31)
            across=Vector((cos(a),m.rand(-.35,.35),sin(a)))*spread
            up=Vector((m.rand(-.33,.33),spread*.85,m.rand(-.32,.32)))
            centre=tip+across*.47
            m.quad(centre-across-up,centre+across-up,centre+across+up,centre-across+up,m.pick(palette),LEAF,True)
            for j in range(2):
                angle=a+j*1.37
                off=Vector((cos(angle),m.rand(-.64,.61),sin(angle)))
                m.leaf(tip,tip+off*spread*.86,.095,m.pick(palette),FOLIAGE)
    base=Vector((x,0,z))
    for k in range(6):
        foot=base+Vector((.33*cos(k),.057,.33*sin(k)))
        m.rod(foot,base+Vector((0,.59,0)),.037,'574339',BARK,.095,6)
    trunk=base
    for j in range(9):
        fork=Vector((x+.145*sin(j*1.35),h*(.359+j*.056),z+.107*cos(j)))
        m.rod(trunk,fork,.156-j*.013,'49352c',BARK,.145-j*.013,8)
        trunk=fork
        a=j*2.4+.17
        b=Vector((cos(a),0,sin(a)))
        reach=(1-j*.088)*r
        elbow=fork+b*reach*.44+Vector((.18,.45,0))
        tip=fork+b*reach+Vector((-.09,m.rand(.97,1.72),.14))
        m.rod(fork,elbow,.079,'573c2c',BARK,.051,6)
        m.rod(elbow,tip,.053,'49342c',BARK,.028,6)
        for k in range(6):
            angle=a+k*2.4
            start=elbow.lerp(tip,k/5)
            shoot=start+Vector((.621*cos(angle),m.rand(.09,.82),.612*sin(angle)))
            m.rod(start,shoot,.027,'523728',BARK,.01,5)
            spray(shoot,m.rand(.419,.607))


def side_fittings(m):
    for sign,x in [(1,-12.49),(-1,11.474)]:
        for i in range(2):
            first=len(m.rows)
            m.box(0,5.62,0,2.341,2.833,.161,WALNUT,WOOD)
            printed(m,0,5.62,.089,2.173,2.66,14+i)
            for row in m.rows[first:]:
                u=row[:,:,0].copy()
                row[:,:,0]=x+sign*row[:,:,2]
                row[:,:,2]=.638+i*3.51-sign*u
        y,z=6.342,-4.67
        m.box(x,y,z,.175,1.563,2.183,JADE,ENAMEL)
        for j in range(8):
            m.box(x+sign*.117,y+(j-3.5)*.153,z,.07,.079,1.923,STEEL,METAL)



def avenue(m):
    # Same pavement datum all the way out to the far apartment blocks.
    m.box(0,-.39,-19.85,62,.78,22.7,'5e666c',ROAD)
    for z,d in [(-10.49,3.97),(-18.21,3.38)]:
        m.box(0,.043,z,62,.086,d,'999c98',STONE)
        for i in range(-15,16):
            m.box(i*2,.066,-12.48 if z>-12 else -16.5,1.982,.132,.21,'c3b9a6',STONE)
    for i in range(8):
        m.box(-10.55,.009,-12.93-.444*i,2.73,.017,.226,'e0ded0')
    for x in range(-29,30,3):
        if not -13<x<-8:
            m.box(x,.01,-14.47,1.52,.018,.064,MILK)
    for j,x in enumerate(range(-28,30,4)):
        h=m.rand(9,21)
        m.box(x,h*.5,-27.67,3.87,h,5.36,m.pick(['677786','747e89','8b8681']),SKYLINE)
        m.box(x,h+.48,-27.5,2.99,1,3.64,'536465',SKYLINE)
        m.box(x,h-.08,-27.6,4.03,.21,5.54,'374958')
        for k in range(1,int(h/1.42)):
            m.box(x,k*1.42,-24.966,3.904,.081,.132,'78848c',METAL)
        for k in range(-2,3):
            m.box(x+k*.761,h*.5,-24.949,.065,h,.167,'495760',METAL)
        if j%2:
            m.rod((x,h,-26.67),(x,h+2.43,-26.67),.041,INK,n=5)
            m.box(x,h+1.96,-26.67,1.38,.044,.054,INK)
    for i,(x,z,h) in enumerate([(-26,-20,9),(-19.28,-19,10.78),(-8.26,-20.3,8.68),
                                (-1.49,-19.5,12.93),(5.3,-20,8.58),(12.1,-20,10.8),(19,-19,13)]):
        shop(m,x,z,6.62,h,i)
    for x,z,h,r in [(-5.704,-11.61,7.32,1.54),(-15.24,-11.42,7.79,2.03),(-16.4,-17.33,5.73,1.46),
                    (-3.1,-17.6,6.81,2.31),(5.45,-11.64,7.45,2.4)]:
        plane_tree(m,x,z,h,r)
        for j in range(22):
            a=j*2.4
            m.leaf((x,.08,z),(x+.7*cos(a),m.rand(.16,.61),z+.53*sin(a)),.071,'496037')
    for x in [-12.41,-1.02,10.44]:
        m.lathe(x,.07,-12,[(0,.21),(.25,.21),(.31,.144),(.87,.11),(1,.077),(5.8,.055)],INK,METAL)
        path(m,[(x,5.78,-12),(x+.11,6,-12),(x+.32,6.1,-12),(x+.74,6.1,-12),(x+.82,5.92,-12)],.055,INK)
        m.lathe(x+.82,5.92,-12,[(-.26,.39),(-.18,.383),(0,.1)],JADE,METAL)
        m.ball(x+.82,5.66,-12,.295,.16,.295,'ffd18b',LIGHT)
    for y in [6.89,7.08]:
        m.cable((-19.5,y,-17.51),(-2.82,y,-17.51),1.51,.018,INK)
    for x in [-19.5,-2.82]:
        m.rod((x,0,-17.51),(x,7.46,-17.51),.105,WALNUT,WOOD)
        m.box(x,7,-17.51,.1,.3,1.35,INK)


def room(m):
    m.box(-.5,-.57,1.29,25.4,1.11,19.64,WALNUT,WOOD)
    m.box(-.5,-.086,1.24,25.2,.172,19.5,'e8dac0',FLOOR)
    for x,w,y,h in [(-12.82,.64,4.31,8.62),(-8.24,8.52,8.02,1.2),(4.06,16.12,4.31,8.62)]:
        m.box(x,y,-8.44,w,h,.56,'eddcc0',WALL)
    for x in [-12.86,11.84]:
        s=1 if x<0 else -1
        m.box(x,4.31,1.28,.47,8.62,19.42,'eddcc0',WALL)
        m.box(x+s*.27,1.52,1.3,.105,3.04,19.3,JADE,WALL)
        for y,h,c in [(.16,.32,INK),(3.06,.16,JADE),(3.2,.051,BRASS),(7.99,.11,JADE),(8.45,.27,JADE)]:
            m.box(x+s*.34,y,1.32,.23,h,19.38,c)
    for y,h,c in [(8.49,.25,JADE),(8.27,.075,BRASS),(8.06,.085,JADE)]:
        m.box(-.48,y,-8.08,25.31,h,.29,c)
    m.box(3.78,1.59,-8.13,15.48,3.18,.14,JADE,WALL)
    m.box(3.78,3.2,-8.04,15.5,.14,.21,JADE)
    m.quad((-12.8,8.6,-8.44),(11.85,8.6,-8.44),(11.85,8.6,10.93),(-12.8,8.6,10.93),MILK,CEILING)
    for x in [-7.9,.3,8]:
        for s in (-1,1):
            m.rod((x+s*2.14,7.93,-4.4),(x+s*2.14,8.61,-4.4),.028,INK,CEILING)
        board(m,x,7.91,-4.4,5.22,.2,.73,'345854',CEILING,.055)
        for dz in [-.148,.148]:
            m.rod((x-2.45,7.78,-4.4+dz),(x+2.45,7.78,-4.4+dz),.082,'fff7da',CEILING,n=10)
    # Window transom and two tall pull handles.
    for x in [-12.5,-9.54,-6.82,-3.98]:
        m.box(x,3.72,-8.29,.151,7.42,.39,'233d42',METAL)
        m.box(x,3.72,-8.075,.043,7.41,.037,BRASS,METAL)
    for y,h in [(.13,.26),(6.18,.111),(7.4,.19)]:
        m.box(-8.24,y,-8.29,8.58,h,.41,INK,METAL)
    for x in [-9.22,-7.14]:
        for y in [2.35,3.98]:
            m.rod((x,y,-8.29),(x,y,-7.91),.048,BRASS)
        m.rod((x,2.24,-7.91),(x,4.09,-7.91),.053,BRASS)
    for x in [-9.12,-7.32]:
        m.rod((x,6.22,-8.02),(x,5.71,-8.02),.019,INK)
    board(m,-8.22,5.28,-8.02,2.37,.98,.129,INK)
    printed(m,-8.22,5.28,-7.95,2.31,.936,0)
    board(m,-8.24,.037,-6.66,5.1,.072,2.14,'23393a',RUBBER)
    board(m,-8.24,.079,-6.66,4.88,.016,1.95,'9d6439',CLOTH)


def bezel(m,x,y,z,profile,c,kind=CHROME,n=64):
    verts,faces=[],[]
    for j,(r,d) in enumerate(profile):
        for i in range(n):
            a=tau*i/n
            verts.append((x+r*cos(a),y+r*sin(a),z+d))
            if j:
                u,v=j*n+i,j*n+(i+1)%n
                faces.extend([[u-n,v-n,v],[u-n,v,u]])
    m.mesh(verts,faces,c,kind)


def bundle(m,x,y,z,w,h,d,seed,c):
    # Crumpled cloth folded over itself, with a tucked edge and a sewn hem.
    for back in [False,True]:
        v,f=[],[]
        for j in range(8):
            t=j/7
            for i in range(13):
                s=i/12
                u=s*2-1
                wave=sin(8*s+seed+2*t)+.33*sin(9*t-4*s+seed)
                bulge=(1-u*u)*sin(pi*t)
                a=x+w*(u*(.92-.16*cos(t*6+seed))+.13*sin(8*t+seed))
                b=y+h*((2*t-1)*(.84+.16*cos(6*s+seed))+.127*wave+.15*u)
                depth=.429*wave+.18*sin(12*s-5*t+seed)+.12*u
                v.append((a,b,z+d*(depth+(-.95 if back else 1.)*bulge)))
                k=j*13+i
                if i*j:
                    f.extend([[k-14,k-13,k],[k-14,k,k-1]])
        m.mesh(v,[q[::-1] for q in f] if back else f,c,CLOTH)
        if not back:
            path(m,v[13:26],min(.017,h*.057),MILK if seed%2 else c,CLOTH,4)


def washer(m,x,index):
    z=-5.31
    y=1.82
    accent=CHERRY if index==2 else JADE
    # The recessed cavity ends behind the garments. The front has a true opening.
    board(m,x,.156,-6.7,2.99,.288,2.46,INK,RUBBER,.054)
    board(m,x,2.16,-7.018,3.211,3.86,1.94,'dbded3',ENAMEL,.083)
    for s in (-1,1):
        m.box(x+s*1.57,2.16,-5.73,.072,3.79,.89,'dddcd0',ENAMEL)
    board(m,x,4.12,-6.66,3.243,.17,2.89,'cbd3c8',ENAMEL,.055)
    m.box(x,.475,-5.69,3.146,.438,.76,'ced4cd',ENAMEL)
    m.box(x,3.51,-5.69,3.146,1.067,.76,'ced4cd',ENAMEL)
    verts,faces=[],[]
    for i in range(64):
        a=tau*i/64
        u,v=cos(a),sin(a)
        verts.extend([(x+u*1.161,y+v*1.161,z+.007),(x+u*1.572/max(abs(u),abs(v)),y+v*1.196/max(abs(u),abs(v)),z+.007)])
        j,k=i*2,(i*2+2)%128
        faces.extend([[j,j+1,k+1],[j,k+1,k]])
    m.mesh(verts,faces,'e3e5dc',ENAMEL)
    plaque(m,x,.475,z+.014,2.88,.258,.067,'bbc7c0',ENAMEL)
    for i in range(21):
        m.box(x-.99+i*.097,.472,z+.023,.039,.131,.014,INK)
    disc(m,x+1.236,.47,z+.03,.098,.024,STEEL,CHROME)
    # Spun aluminium, rubber seal, perforated stainless steel inner cylinder.
    bezel(m,x,y,z,[(1.186,-.03),(1.195,.047),(1.164,.093),(1.104,.117)],INK,RUBBER)
    bezel(m,x,y,z,[(1.168,.081),(1.152,.142),(1.077,.21),(1.051,.212)],'cad2ce')
    bezel(m,x,y,z,[(1.054,.213),(.987,.215),(.947,.178)],accent,ENAMEL)
    bezel(m,x,y,z,[(.948,.18),(.932,.183),(.903,.155),(.888,.133)],STEEL)
    bezel(m,x,y,z,[(.89,.133),(.864,.08),(.889,.026),(.886,-.041),(.944,-.142)],'223137',RUBBER)
    bezel(m,x,y,z,[(.943,-.14),(.943,-.726),(.68,-.735),(.16,-.69),(.001,-.718)],'8199a0',LINER)
    for s in [-1,1]:
        board(m,x-1.132,y+s*.264,z+.132,.259,.241,.196,STEEL,CHROME)
    board(m,x+1.076,y,z+.204,.172,.744,.152,'edf1e9',ENAMEL,.057)
    board(m,x+1.084,y,z+.292,.093,.531,.036,STEEL,CHROME)
    # Independent timer, drawer, programme selector and coin return.
    rim(m,x,3.573,z,3.089,.784,.1,[(0,0),(.017,.049),(.045,.074)],STEEL,CHROME)
    plaque(m,x,3.573,z+.072,3.012,.708,.055,accent,ENAMEL)
    printed(m,x,3.57,z+.079,2.957,.631,1+index)
    board(m,x-.97,3.457,z+.118,.841,.106,.131,'d9e0d9',ENAMEL)
    for r,d,c in [(.237,.091,INK),(.196,.149,STEEL),(.143,.205,MILK)]:
        disc(m,x+.682,3.564,z+d,r,.067,c,CHROME if c==STEEL else PAINT,n=32)
    m.box(x+.682,3.662,z+.245,.025,.101,.015,INK)
    disc(m,x+1.227,3.426,z+.109,.08,.062,'ffa646' if index==2 else '79f7bd',LIGHT)
    for i in range(7):
        first=len(m.rows)
        bundle(m,x,y,z-.475+i*.05,.389,.269,.086,index*11+i,FABRICS[(i+index*2)%7])
        move(m,first,(x,y,i/7+index*.147),24)


def towel(m,x,y,z,w,d,c,h=.199):
    board(m,x,y+h*.5,z,w,h,d,c,CLOTH,.066,.108)
    for sign in (-1,1):
        for gap in [.101,.16]:
            m.box(x+sign*(w*.5-gap),y+h*.51,z+d*.5,.027,h*.56,.009,MILK,CLOTH)
            m.box(x+sign*(w*.5-gap),y+h+.002,z,.027,.005,d-.116,MILK,CLOTH)
    m.box(x,y+h*.45,z+d*.502,w-.145,.012,.009,'997454',CLOTH)


def detergent(m,x,y,z,c,i):
    m.lathe(x,y,z,[(0,.164),(.052,.217),(.473,.222),(.59,.198),(.692,.118),(.73,.109)],c,ENAMEL,20)
    m.lathe(x,y,z,[(.71,.121),(.738,.141),(.854,.139),(.86,0)],CHERRY if i%2 else JADE,ENAMEL)
    path(m,[(x+.127,y+.651,z),(x+.288,y+.602,z),(x+.311,y+.514,z),(x+.31,y+.35,z),(x+.18,y+.31,z)],.033,c,ENAMEL)
    printed(m,x,y+.312,z+.227,.319,.364,11+i%2)


def fixtures(m):
    # Oak shelving, brass brackets, towel stacks and refill jugs.
    for x,y,w in [(1.55,4.594,10.35),(1.06,5.934,5.26)]:
        board(m,x,y,-7.542,w,.165,1.181,OAK,WOOD,.038)
        m.box(x,y-.023,-6.94,w-.06,.029,.025,BRASS,METAL)
        for s in [-1,1]:
            a=x+s*(w*.5-.58)
            m.box(a,y-.27,-8.081,.105,.511,.108,INK)
            m.rod((a,y-.48,-8.05),(a,y-.089,-7.21),.041,BRASS)
    for i in range(5):
        detergent(m,-3.031+.637*i,4.677,-7.42,[JADE,MILK,'e18b45','689f9b',MILK][i],i)
    for j in range(4):
        for i in range(3 if j!=1 else 4):
            towel(m,.704+j*1.241+m.rand(-.045,.045),4.679+i*.199,-7.433,1.121,.871,FABRICS[(i+j*2)%7])
    for j in range(3):
        for i in range(2+j%2):
            towel(m,-.671+1.648*j,6.017+i*.199,-7.45,1.453,.87,FABRICS[(i*2+j+1)%7])
    houseplant(m,5.922,4.679,-7.43,.909,'ab4b32')
    # Wall clock, care chart, menu and framed advertising.
    for x,y,w,h,i in [(-2.735,6.556,2.16,1.905,4),(9.082,6.411,3.148,2.664,5)]:
        m.box(x,y,-8.027,w+.174,h+.174,.233,WALNUT,WOOD)
        m.frame(x,y,-7.861,w+.085,h+.085,BRASS,.067,METAL)
        printed(m,x,y,-7.893,w,h,i)
    x,y=5.476,6.682
    disc(m,x,y,-7.992,.859,.352,JADE,ENAMEL,56)
    bezel(m,x,y,-7.813,[(.857,-.028),(.846,.05),(.79,.088),(.755,.093)],BRASS)
    printed(m,x,y,-7.756,1.561,1.561,6)
    for j in range(2):
        first=len(m.rows)
        m.box(x,y+.161+.069*j,-7.682+j*.043,.076-.03*j,.547+.217*j,.023,[INK,CHERRY][j])
        move(m,first,(x,y,-7.68),15+j)
    disc(m,x,y,-7.609,.072,.087,BRASS)
    # Strip lights over the machines and the drink cooler.
    for x,w in [(1.18,7.29),(9.03,3.58)]:
        for s in [-1,1]:
            m.box(x+s*w*.41,7.723,-7.615,.114,.137,1.11,INK)
        board(m,x,7.633,-7.112,w,.204,.55,JADE,ENAMEL)
        m.box(x,7.514,-7.067,w-.192,.091,.45,'ffdfac',LIGHT)


def cooler(m):
    x,z=9.02,-5.715
    board(m,x,.169,z-1.124,3.08,.328,2.21,INK,RUBBER)
    board(m,x,2.394,z-1.137,3.312,4.265,2.274,CHERRY,ENAMEL,.087,.16)
    board(m,x,4.526,z-1.12,3.34,.117,2.303,'852820',ENAMEL)
    printed(m,x,4.09,z+.009,2.887,.656,7)
    a=x-.338
    plaque(m,a,2.459,z+.012,2.297,2.497,.134,'324449')
    rim(m,a,2.459,z,2.412,2.58,.139,[(0,.016),(.04,.28),(.099,.315),(.118,.06)],'dadac8')
    for j in range(3):
        y=1.364+j*.748
        board(m,a,y,z+.176,2.176,.092,.346,STEEL,METAL)
        m.box(a,y+.616,z+.067,2.131,.053,.05,'fff0ab',LIGHT)
        for i in range(5):
            u=a+.413*(i-2)
            c=[CHERRY,'cc8c24','286263','303f62',SEA][(i+2*j)%5]
            r=.093 if j==1 else .126
            m.lathe(u,y,z+.176,[(.05,.119),(.081,.139),(.377,.141),(.481,r),(.51,r)],c,ENAMEL,14)
            m.lathe(u,y,z+.176,[(.515,r),(.554,r),(.555,0)],MILK,METAL,14)
            printed(m,u,y+.263,z+.319,.197,.216,11+(i+j)%2)
            disc(m,u,y,z+.351,.041,.032,'a6ffae' if i!=3 else 'ff864d',LIGHT,n=8)
    a=x+1.121
    plaque(m,a,2.421,z+.014,.54,1.987,.06,INK)
    printed(m,a,3.112,z+.02,.447,.377,8)
    for i in range(3):
        for j in range(4):
            disc(m,a+.138*(i-1),2.282+.142*j,z+.044,.045,.046,STEEL,n=8)
    m.box(a,1.951,z+.051,.37,.074,.069,STEEL)
    disc(m,a,1.689,z+.063,.13,.085,BRASS)
    plaque(m,x,.784,z+.015,2.57,.558,.085,INK)
    board(m,x,.586,z+.079,2.46,.089,.147,STEEL,METAL)
    for i in range(16):
        m.box(x+.126*(i-7.5),.929,z+.026,.069,.184,.02,'3a3836')
    houseplant(m,10.09,4.586,-6.732,.729,JADE)


def cart(m,x,z):
    # Wire basket on swivel castors. The rim actually sits on the uprights.
    for s in [-1,1]:
        for t in [-1,1]:
            a,b=x+s*.859,z+t*.594
            disc(m,a,.157,b,.161,.127,INK,RUBBER,16)
            disc(m,a,.157,b+.073,.083,.054,STEEL,METAL,12)
            m.rod((a,.174,b),(a,.661,b),.057,STEEL)
        path(m,[(x+s*.86,.261,z-.58),(x+s*.86,.582,z-.58),(x-s*.86,.582,z+.58)],.042,STEEL)
    board(m,x,.619,z,2.216,.118,1.479,JADE,ENAMEL)
    for j in range(5):
        pts=[(x+u,.685+j*.246,z+v) for u,v in rounded(2.12+.134*j,1.39+.105*j,.182,4)]
        path(m,pts+[pts[0]],.065 if j==4 else .026,JADE if j==4 else STEEL,n=5)
    for u,v in rounded(2.14,1.39,.18,4)+[(i*.18,s*.69) for i in range(-4,5) for s in [-1,1]]:
        m.rod((x+u,.667,z+v),(x+u*1.241,1.667,z+v*1.295),.022,STEEL,n=5)
    for i in range(7):
        bundle(m,x+(.413 if i%2 else -.413),.992+.124*i,z+.32*cos(i*2.4),.687,.373,.368,i,FABRICS[i])
    # A striped towel draped over the near rail.
    for i in range(16):
        def point(j,k):
            y,v=[(1.47,.587),(1.759,.77),(1.803,.932),(1.73,1.034),(1.395,1.014),(1.08,.94)][k]
            return (x+.06+j*.064,y+.038*cos(1.23*j),z+v+.033*sin(1.18*j))
        for k in range(5):
            m.quad(point(i,k),point(i+1,k),point(i+1,k+1),point(i,k+1),
                   MILK if i in (2,4,11,13) else 'c4663c',CLOTH,True)


def seating(m):
    z=3.43
    board(m,.2,.661,z,5.811,.209,1.453,OAK,WOOD,.047)
    board(m,.2,.481,z,5.56,.17,.63,INK,METAL)
    for x in [-2.202,2.602]:
        board(m,x,.084,z,.295,.149,1.477,STEEL,METAL)
        m.box(x,.333,z,.197,.55,.477,INK,METAL)
        path(m,[(x,.487,z),(x,.487,z-.69),(x,1.746,z-.831)],.069,STEEL)
    for x in [-1.694,.2,2.094]:
        upholstered(m,x,.919,z,1.843,1.343,.319,'38817c',CLOTH,seat=True)
        upholstered(m,x,1.513,z-.742,1.837,.917,.241,'397b76',CLOTH,lean=.123)
    for x in [-2.656,3.056]:
        path(m,[(x,.631,z-.58),(x,1.344,z-.58),(x,1.344,z+.489),(x,.648,z+.489)],.048,STEEL)
        board(m,x,1.393,z,.195,.099,1.181,WALNUT,WOOD)
    # Slatted lower shelf and hardwood folding counter.
    x=5.929
    board(m,x,1.413,z,3.731,.211,1.929,OAK,WOOD,.057)
    for j in range(5):
        m.box(x,.384,z+.317*(j-2),3.331,.093,.25,OAK,WOOD)
    for s in [-1,1]:
        for t in [-1,1]:
            a,b=x+s*1.574,z+t*.723
            m.rod((a,.026,b),(a,1.38,b),.081,INK)
            m.rod((a,0,b),(a,.151,b),.09,BRASS)
    for j in range(2):
        for i in range(3+j):
            towel(m,x-.878+1.364*j+.026*sin(i),1.519+i*.194,z,1.189,.96,FABRICS[i+3*j],.194)
    detergent(m,x+1.421,1.521,z-.421,MILK,1)
    cart(m,-6.831,2.633)
    houseplant(m,-11.638,0,-5.63,1.594,'c47749')
    houseplant(m,10.332,0,-3.173,1.658,'497675')
    # Umbrella crock, ferrules, folded canopies and curved handles.
    a=-4.251
    m.lathe(a,0,-6.91,[(0,.359),(.11,.398),(1.013,.415),(1.094,.438),(1.114,.37),(.19,.335)],JADE,ENAMEL)
    for s in [-1,1]:
        b=a+.26*s
        m.rod((a,.29,-6.91),(b,1.643,-6.91),.036,CHERRY if s==1 else 'e5aa35',CLOTH,.178,9)
        path(m,[(b,1.608,-6.91)]+[(b+s*.115*(1-cos(t*pi/8)),1.923+.115*sin(t*pi/8),-6.91) for t in range(9)],.036,WALNUT,WOOD)


def compose(m):
    m.body=m.body[:0]
    room(m)
    avenue(m)
    side_fittings(m)
    for i,x in enumerate(CENTRES):
        washer(m,x,i)
    fixtures(m)
    cooler(m)
    seating(m)
    # Transparent surfaces are composited after all the moving garments.
    first=len(m.rows)
    for x in CENTRES:
        bezel(m,x,1.82,-5.31,[(.892,.119),(.828,.181),(.647,.233),(.34,.258),(.001,.265)],'94c5d7',93)
    m.quad((-12.5,.179,-8.278),(-3.99,.179,-8.278),(-3.99,7.426,-8.278),(-12.5,7.426,-8.278),'bad3cc',94)
    m.quad((7.566,1.307,-5.357),(9.79,1.307,-5.357),(9.79,3.612,-5.357),(7.566,3.612,-5.357),'adccca',95)
    m.sheets=np.concatenate(m.rows[first:])
    del m.rows[first:]

